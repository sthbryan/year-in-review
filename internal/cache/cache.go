// Package cache stores a year's reads on disk and decides whether they are
// still fresh. Policy: current year 7 days, previous years 30 days.
package cache

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"yearinreview/internal/github"
)

// Version bumps when the on-disk data format changes.
const Version = "v3"

const (
	TTLCcurrent = 7 * 24 * time.Hour
	TTLPast     = 30 * 24 * time.Hour
)

// TTL returns how long a read of year lasts given the current date.
func TTL(year int, now time.Time) time.Duration {
	if year >= now.Year() {
		return TTLCcurrent
	}
	return TTLPast
}

// Fresh reports whether a file modified at modTime is still valid for year.
func Fresh(year int, modTime, now time.Time) bool {
	return now.Sub(modTime) <= TTL(year, now)
}

// Path is the cache file path for a login/org/year.
func Path(login, org string, year int) string {
	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	return filepath.Join(dir, "year-in-review", fmt.Sprintf("%s-%s-%s-%d.json", Version, login, org, year))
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
