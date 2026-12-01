#!/usr/bin/env sh
# Installs the latest year-in-review release for macOS/Linux.
# Usage: curl -fsSL https://raw.githubusercontent.com/sthbryan/year-in-review/main/install.sh | sh
set -eu

REPO="sthbryan/year-in-review"
API="https://api.github.com/repos/$REPO/releases/latest"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"
case "$ARCH" in
  arm64|aarch64) ARCH="arm64" ;;
  x86_64|amd64) ARCH="amd64" ;;
  *) echo "Unsupported architecture: $ARCH" >&2; exit 1 ;;
esac
case "$OS" in
  darwin|linux) ;;
  *) echo "Unsupported OS: $OS (use the .exe from Releases on Windows)" >&2; exit 1 ;;
esac

TAG="$(curl -fsSL "$API" | grep '"tag_name"' | head -1 | sed 's/.*: *"//;s/".*//')"
[ -n "$TAG" ] || { echo "No release found for $REPO" >&2; exit 1; }

ASSET="year-in-review-$OS-$ARCH"
BASE="https://github.com/$REPO/releases/download/$TAG"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Downloading $ASSET ($TAG)..."
curl -fsSL "$BASE/$ASSET" -o "$TMP/$ASSET"
curl -fsSL "$BASE/checksums.txt" -o "$TMP/checksums.txt"

if command -v sha256sum >/dev/null 2>&1; then
  SHA="sha256sum -c -"
else
  SHA="shasum -a 256 -c -"
fi
(cd "$TMP" && grep " $ASSET\$" checksums.txt | $SHA >/dev/null) \
  && echo "Checksum OK" \
  || { echo "Checksum FAILED, aborting" >&2; exit 1; }

chmod +x "$TMP/$ASSET"
mkdir -p "$HOME/.local/bin"
mv "$TMP/$ASSET" "$HOME/.local/bin/year-in-review"

echo "Installed to $HOME/.local/bin/year-in-review"
case ":$PATH:" in
  *":$HOME/.local/bin:"*) echo "Run it with: year-in-review" ;;
  *) echo "Add ~/.local/bin to your PATH, then run: year-in-review" ;;
esac
