#!/usr/bin/env sh
# Installs the latest year-in-review release for macOS/Linux.
#
#   sh install.sh                    # via your gh session (repo is private)
#   GITHUB_TOKEN=... sh install.sh   # via a token, without gh
#   VERSION=v0.1.0 sh install.sh     # pin a release
#
# The tool itself needs the gh CLI at runtime (`gh auth login`), so gh is the
# default path here too.
set -eu

REPO="${REPO:-sthbryan/year-in-review}"
BIN_DIR="${BIN_DIR:-$HOME/.local/bin}"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"
case "$ARCH" in
  arm64|aarch64) ARCH="arm64" ;;
  x86_64|amd64) ARCH="amd64" ;;
  *) echo "Unsupported architecture: $ARCH" >&2; exit 1 ;;
esac
case "$OS" in
  darwin|linux) ;;
  *) echo "Unsupported OS: $OS (download the .exe by hand on Windows)" >&2; exit 1 ;;
esac

ASSET="year-in-review-$OS-$ARCH"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

TAG="${VERSION:-}"
if [ -z "$TAG" ] && command -v gh >/dev/null 2>&1; then
  TAG="$(gh release view --repo "$REPO" --json tagName -q .tagName 2>/dev/null || true)"
fi

if [ -n "$TAG" ] && command -v gh >/dev/null 2>&1; then
  echo "Downloading $ASSET ($TAG) with gh..."
  # GitHub occasionally answers 500 for an asset; retry a couple of times.
  try=1
  until gh release download "$TAG" --repo "$REPO" --dir "$TMP" \
    --pattern "$ASSET" --pattern checksums.txt --clobber; do
    [ "$try" -ge 3 ] && { echo "Download failed after $try attempts" >&2; exit 1; }
    try=$((try + 1))
    echo "Retrying ($try/3)..."
    sleep 3
  done
else
  # No gh (or no tag yet): fall back to the API, which needs a token on a
  # private repo.
  if [ -z "${GITHUB_TOKEN:-}" ]; then
    echo "Set GITHUB_TOKEN or install/auth the gh CLI to download $REPO releases." >&2
    exit 1
  fi
  AUTH="Authorization: Bearer $GITHUB_TOKEN"
  if [ -z "$TAG" ]; then
    TAG="$(curl -fsSL -H "$AUTH" "https://api.github.com/repos/$REPO/releases/latest" \
      | grep '"tag_name"' | head -1 | sed 's/.*: *"//;s/".*//')"
    [ -n "$TAG" ] || { echo "No release found for $REPO" >&2; exit 1; }
  fi
  BASE="https://api.github.com/repos/$REPO/releases/tags/$TAG"
  echo "Downloading $ASSET ($TAG) with a token..."
  for f in "$ASSET" checksums.txt; do
    url="$(curl -fsSL -H "$AUTH" "$BASE" \
      | grep -o "https://[^\"]*/$f\"" | head -1 | tr -d '"')"
    [ -n "$url" ] || { echo "Asset $f not found in $TAG" >&2; exit 1; }
    curl -fsSL -H "$AUTH" -H "Accept: application/octet-stream" -o "$TMP/$f" "$url"
  done
fi

if command -v sha256sum >/dev/null 2>&1; then
  CHECK="sha256sum -c -"
else
  CHECK="shasum -a 256 -c -"
fi
(cd "$TMP" && grep " $ASSET\$" checksums.txt | $CHECK >/dev/null) \
  && echo "Checksum OK" \
  || { echo "Checksum FAILED, aborting" >&2; exit 1; }

chmod +x "$TMP/$ASSET"
mkdir -p "$BIN_DIR"
mv "$TMP/$ASSET" "$BIN_DIR/year-in-review"

echo "Installed $TAG to $BIN_DIR/year-in-review"
case ":$PATH:" in
  *":$BIN_DIR:"*) "$BIN_DIR/year-in-review" --version ;;
  *) echo "Add $BIN_DIR to your PATH, then run: year-in-review" ;;
esac
