#!/usr/bin/env sh
# Installs the latest year-in-review release into ~/.local/bin.
#
#   sh install.sh                                # latest
#   VERSION=v0.1.0 sh install.sh                 # pin a release
#   BIN_DIR=/usr/local/bin sh install.sh          # other target dir
#
# Piped install (repo is private, so the download needs a token). Quote the URL:
# in zsh an unquoted ? is a glob and gives "no matches found".
#
#   curl -fsSL -H "Authorization: Bearer $(gh auth token)" \
#     -H "Accept: application/vnd.github.raw" \
#     "https://api.github.com/repos/sthbryan/year-in-review/contents/install.sh" | sh
#
# Token resolution: $GITHUB_TOKEN / $GH_TOKEN, else `gh auth token`. It is only
# needed while the repo is private; without one the anonymous API is used (works
# once the repo is public). The tool itself needs gh at runtime (`gh auth login`).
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

TOKEN="${GITHUB_TOKEN:-${GH_TOKEN:-}}"
if [ -z "$TOKEN" ] && command -v gh >/dev/null 2>&1; then
  TOKEN="$(gh auth token 2>/dev/null || true)"
fi
# Optional: a public repo needs no token. It must stay an empty string when
# absent — an empty "Authorization: Bearer " header makes GitHub answer 401,
# while `curl -H ""` is a no-op.
AUTH=""
[ -n "$TOKEN" ] && AUTH="Authorization: Bearer $TOKEN"

API="https://api.github.com/repos/$REPO"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

fetch() { # fetch <url> <dest>
  try=1
  until curl -fsSL -H "$AUTH" -H "Accept: application/vnd.github+json" \
    -o "$2" "$1"; do
    if [ "$try" -ge 3 ]; then
      echo "Failed to fetch $1" >&2
      [ -n "$TOKEN" ] || echo "$REPO is private: set GITHUB_TOKEN or run 'gh auth login'." >&2
      exit 1
    fi
    try=$((try + 1))
    echo "Retrying ($try/3)..." >&2
    sleep 3
  done
}

TAG="${VERSION:-}"
if [ -z "$TAG" ]; then
  fetch "$API/releases/latest" "$TMP/latest.json"
  TAG="$(sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' "$TMP/latest.json" | head -1)"
  [ -n "$TAG" ] || { echo "No release found for $REPO" >&2; exit 1; }
fi

# Release JSON holds one asset per object: a "url" (the API download endpoint,
# the only one that works on a private repo) followed by its "name".
fetch "$API/releases/tags/$TAG" "$TMP/release.json"
asset_url() {
  awk -v want="$1" '
    /"url": "https:\/\/api\.github\.com\/.*\/releases\/assets\// {
      u = $0; sub(/.*"url": "/, "", u); sub(/",?$/, "", u)
    }
    /"name": "/ {
      n = $0; sub(/.*"name": "/, "", n); sub(/",?$/, "", n)
      if (n == want) { print u; exit }
    }
  ' "$TMP/release.json"
}

ASSET="year-in-review-$OS-$ARCH"
URL="$(asset_url "$ASSET")"
SUM_URL="$(asset_url checksums.txt)"
[ -n "$URL" ] || { echo "Asset $ASSET not found in $TAG" >&2; exit 1; }
[ -n "$SUM_URL" ] || { echo "checksums.txt not found in $TAG" >&2; exit 1; }

echo "Downloading $ASSET ($TAG)..."
curl -fsSL -H "$AUTH" -H "Accept: application/octet-stream" -o "$TMP/$ASSET" "$URL"
curl -fsSL -H "$AUTH" -H "Accept: application/octet-stream" -o "$TMP/checksums.txt" "$SUM_URL"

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
