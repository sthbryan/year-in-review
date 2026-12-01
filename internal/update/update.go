// Package update replaces the running binary with the latest GitHub release.
// The network and file work lives in Run; the parsing and version rules are pure
// functions so they can be tested without touching GitHub or the filesystem.
package update

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

const (
	repo = "sthbryan/year-in-review"
	api  = "https://api.github.com/repos/" + repo
)

// AssetName is the release asset for a platform, e.g. yir-darwin-arm64.
func AssetName(goos, goarch string) string {
	name := "yir-" + goos + "-" + goarch
	if goos == "windows" {
		name += ".exe"
	}
	return name
}

type release struct {
	TagName string `json:"tag_name"`
	Assets  []struct {
		Name string `json:"name"`
		URL  string `json:"url"`
	} `json:"assets"`
}

// parseRelease returns the tag and a name -> asset API URL map. The API URL is
// used instead of browser_download_url so this keeps working on a private repo.
func parseRelease(body []byte) (string, map[string]string, error) {
	var r release
	if err := json.Unmarshal(body, &r); err != nil {
		return "", nil, fmt.Errorf("reading release: %w", err)
	}
	if r.TagName == "" {
		return "", nil, errors.New("release has no tag")
	}
	m := make(map[string]string, len(r.Assets))
	for _, a := range r.Assets {
		m[a.Name] = a.URL
	}
	return r.TagName, m, nil
}

// parseVersion reads vMAJOR.MINOR[.PATCH]; ok is false for "dev" or anything
// without a version, which is treated as older than every release.
func parseVersion(v string) ([3]int, bool) {
	var out [3]int
	v = strings.TrimPrefix(strings.TrimSpace(v), "v")
	if v == "" || v == "dev" {
		return out, false
	}
	parts := strings.SplitN(v, ".", 3)
	if len(parts) < 2 {
		return out, false
	}
	for i := 0; i < 3 && i < len(parts); i++ {
		n, err := strconv.Atoi(strings.TrimSpace(parts[i]))
		if err != nil {
			return out, false
		}
		out[i] = n
	}
	return out, true
}

// newer reports whether latest should replace current.
func newer(current, latest string) bool {
	c, okc := parseVersion(current)
	l, okl := parseVersion(latest)
	if !okl {
		return false
	}
	if !okc {
		return true
	}
	for i := 0; i < 3; i++ {
		if l[i] != c[i] {
			return l[i] > c[i]
		}
	}
	return false
}

// checksumFor finds the sha256 for name in a `sha256sum` style file.
func checksumFor(file, name string) (string, error) {
	for _, line := range strings.Split(file, "\n") {
		f := strings.Fields(line)
		if len(f) != 2 {
			continue
		}
		if strings.TrimPrefix(f[1], "*") == name {
			return strings.ToLower(f[0]), nil
		}
	}
	return "", fmt.Errorf("no checksum for %s", name)
}

func sum(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

// token is optional: a public repo needs none, and a token only lifts the
// anonymous API limit.
func token() string {
	for _, k := range []string{"GITHUB_TOKEN", "GH_TOKEN"} {
		if v := os.Getenv(k); v != "" {
			return v
		}
	}
	return ""
}

func get(client *http.Client, url, accept string) ([]byte, error) {
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", accept)
	if t := token(); t != "" {
		req.Header.Set("Authorization", "Bearer "+t)
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s: %s", url, resp.Status)
	}
	return io.ReadAll(resp.Body)
}

// Run updates the running binary to the latest release.
func Run(current string, out io.Writer) error {
	client := &http.Client{Timeout: 90 * time.Second}

	body, err := get(client, api+"/releases/latest", "application/vnd.github+json")
	if err != nil {
		return fmt.Errorf("checking the latest release: %w", err)
	}
	tag, assets, err := parseRelease(body)
	if err != nil {
		return err
	}

	if !newer(current, tag) {
		fmt.Fprintf(out, "yir %s is up to date (latest is %s).\n", current, tag)
		return nil
	}
	if current == "dev" || current == "" {
		fmt.Fprintf(out, "Dev build, installing %s.\n", tag)
	} else {
		fmt.Fprintf(out, "Updating yir %s → %s\n", current, tag)
	}

	asset := AssetName(runtime.GOOS, runtime.GOARCH)
	url, ok := assets[asset]
	if !ok {
		return fmt.Errorf("release %s has no %s for %s/%s", tag, asset, runtime.GOOS, runtime.GOARCH)
	}
	sumURL, ok := assets["checksums.txt"]
	if !ok {
		return fmt.Errorf("release %s has no checksums.txt", tag)
	}

	bin, err := get(client, url, "application/octet-stream")
	if err != nil {
		return fmt.Errorf("downloading %s: %w", asset, err)
	}
	sums, err := get(client, sumURL, "application/octet-stream")
	if err != nil {
		return fmt.Errorf("downloading checksums: %w", err)
	}
	want, err := checksumFor(string(sums), asset)
	if err != nil {
		return err
	}
	if got := sum(bin); got != want {
		return fmt.Errorf("checksum mismatch for %s (got %s, want %s)", asset, got, want)
	}
	fmt.Fprintln(out, "Checksum OK")

	if err := replace(bin); err != nil {
		return err
	}
	fmt.Fprintf(out, "Installed %s.\n", tag)
	return nil
}

// replace writes the new binary beside the current one and renames it into
// place, so a failed download never leaves a truncated yir.
func replace(bin []byte) error {
	self, err := os.Executable()
	if err != nil {
		return err
	}
	if resolved, err := filepath.EvalSymlinks(self); err == nil {
		self = resolved
	}
	dir := filepath.Dir(self)

	tmp, err := os.CreateTemp(dir, ".yir-update-")
	if err != nil {
		return fmt.Errorf("writing next to %s: %w (try install.sh instead, or a BIN_DIR you own)", self, err)
	}
	name := tmp.Name()
	defer func() { _ = os.Remove(name) }()

	if _, err := tmp.Write(bin); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := os.Chmod(name, 0o755); err != nil {
		return err
	}
	if err := os.Rename(name, self); err == nil {
		return nil
	}
	// Windows cannot rename over a running executable: move it aside first.
	old := self + ".old"
	if err := os.Rename(self, old); err != nil {
		return fmt.Errorf("replacing %s: %w", self, err)
	}
	if err := os.Rename(name, self); err != nil {
		_ = os.Rename(old, self)
		return fmt.Errorf("replacing %s: %w", self, err)
	}
	_ = os.Remove(old)
	return nil
}
