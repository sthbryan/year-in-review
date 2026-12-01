package cache

import (
	"os"
	"path/filepath"
	"sort"
	"testing"
	"time"
)

func TestTTL(t *testing.T) {
	now := time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)
	if got := TTL(2026, now); got != 24*time.Hour {
		t.Fatalf("current year: TTL = %v, want 24h", got)
	}
	if got := TTL(2025, now); got != 30*24*time.Hour {
		t.Fatalf("past year: TTL = %v, want 30d", got)
	}
}

func TestFresh(t *testing.T) {
	now := time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)
	cases := []struct {
		name string
		year int
		age  time.Duration
		want bool
	}{
		{"current, 23 hours old", 2026, 23 * time.Hour, true},
		{"current, 25 hours old", 2026, 25 * time.Hour, false},
		{"past, 29 days old", 2025, 29 * 24 * time.Hour, true},
		{"past, 31 days old", 2025, 31 * 24 * time.Hour, false},
	}
	for _, tc := range cases {
		if got := Fresh(tc.year, now.Add(-tc.age), now); got != tc.want {
			t.Errorf("%s: Fresh = %v, quiero %v", tc.name, got, tc.want)
		}
	}
}

func TestPrune(t *testing.T) {
	dir := t.TempDir()
	files := []string{
		// Older formats, written by binaries this one replaced.
		"v3-sthbryan-acme-2024.json",
		"v4-sthbryan-Zovaris-2025.json",
		"v4-sthbryan--2025.json", // the personal scope has no org
		// Current, newer, and not ours at all: all of these stay.
		"v5-sthbryan-acme-2026.json",
		"v10-sthbryan-acme-2030.json",
		"notes.json",
		"v5-not-a-cache.json",
		"v2-nothing-here.txt",
	}
	for _, f := range files {
		if err := os.WriteFile(filepath.Join(dir, f), []byte("{}"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	removed := Prune(dir, "v5")
	sort.Strings(removed)
	want := []string{"v3-sthbryan-acme-2024.json", "v4-sthbryan--2025.json", "v4-sthbryan-Zovaris-2025.json"}
	if len(removed) != len(want) {
		t.Fatalf("Prune removed %v, want %v", removed, want)
	}
	for i := range want {
		if removed[i] != want[i] {
			t.Fatalf("Prune removed %v, want %v", removed, want)
		}
	}

	left, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, e := range left {
		names = append(names, e.Name())
	}
	if len(names) != len(files)-len(want) {
		t.Fatalf("files left = %v, want the %d that are not stale", names, len(files)-len(want))
	}
}

func TestPruneMissingDir(t *testing.T) {
	if got := Prune(filepath.Join(t.TempDir(), "never-created"), "v5"); got != nil {
		t.Fatalf("Prune on a missing directory = %v, want nothing", got)
	}
}
