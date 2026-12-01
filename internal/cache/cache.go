// Package cache stores a year's reads on disk and decides whether they are
// still fresh. Policy: the year in progress 24 hours, past years 30 days.
package cache

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"yearinreview/internal/github"
)

// Version bumps when the on-disk data format changes.
const Version = "v5"

const (
	TTLCurrent = 24 * time.Hour
	TTLPast    = 30 * 24 * time.Hour
)

// TTL returns how long a read of year lasts given the current date.
func TTL(year int, now time.Time) time.Duration {
	if year >= now.Year() {
		return TTLCurrent
	}
	return TTLPast
}

// Fresh reports whether a file modified at modTime is still valid for year.
func Fresh(year int, modTime, now time.Time) bool {
	return now.Sub(modTime) <= TTL(year, now)
}

// Dir is the directory that holds every cache file.
func Dir() string {
	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	return filepath.Join(dir, "year-in-review")
}

// Path is the cache file path for a login/org/year.
func Path(login, org string, year int) string {
	return filepath.Join(Dir(), fmt.Sprintf("%s-%s-%s-%d.json", Version, login, org, year))
}

// fileVersion reads the format version out of a cache file name, and says
// whether the name is one at all: v<digits>-<login>-<org>-<year>.json. Anything
// else in the directory belongs to someone else and is left alone.
func fileVersion(name string) (int, bool) {
	if !strings.HasPrefix(name, "v") || !strings.HasSuffix(name, ".json") {
		return 0, false
	}
	body := strings.TrimSuffix(strings.TrimPrefix(name, "v"), ".json")
	parts := strings.Split(body, "-")
	if len(parts) < 3 || len(parts[len(parts)-1]) != 4 {
		return 0, false
	}
	if _, err := strconv.Atoi(parts[len(parts)-1]); err != nil {
		return 0, false
	}
	n, err := strconv.Atoi(parts[0])
	if err != nil || n < 1 {
		return 0, false
	}
	return n, true
}

// Prune deletes the cache files left by older format versions — a v5 binary has
// no use for a v3 or v4 payload, and they would sit there forever. Newer ones
// stay: an older binary may still be the one that wrote them.
func Prune(dir, version string) []string {
	cur, err := strconv.Atoi(strings.TrimPrefix(version, "v"))
	if err != nil || cur < 1 {
		return nil
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil
	}
	var removed []string
	for _, e := range entries {
		if e.IsDir() {
			continue
		}
		n, ok := fileVersion(e.Name())
		if !ok || n >= cur {
			continue
		}
		if os.Remove(filepath.Join(dir, e.Name())) == nil {
			removed = append(removed, e.Name())
		}
	}
	return removed
}

// Read returns the cached Review if it exists and is fresh.
func Read(path string, year int, now time.Time) (*github.Review, bool) {
	info, err := os.Stat(path)
	if err != nil || !Fresh(year, info.ModTime(), now) {
		return nil, false
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, false
	}
	var rv github.Review
	if json.Unmarshal(b, &rv) != nil {
		return nil, false
	}
	rv.LoadedAt = info.ModTime()
	return &rv, true
}

// Write persists the Review; disk errors are non-fatal.
func Write(path string, rv *github.Review) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return
	}
	if b, err := json.Marshal(rv); err == nil {
		_ = os.WriteFile(path, b, 0o644)
	}
}
