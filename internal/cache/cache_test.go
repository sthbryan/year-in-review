package cache

import (
	"testing"
	"time"
)

func TestTTL(t *testing.T) {
	now := time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)
	if got := TTL(2026, now); got != 7*24*time.Hour {
		t.Fatalf("current year: TTL = %v, want 7d", got)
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
		{"current, 6 days old", 2026, 6 * 24 * time.Hour, true},
		{"current, 8 days old", 2026, 8 * 24 * time.Hour, false},
		{"past, 29 days old", 2025, 29 * 24 * time.Hour, true},
		{"past, 31 days old", 2025, 31 * 24 * time.Hour, false},
	}
	for _, tc := range cases {
		if got := Fresh(tc.year, now.Add(-tc.age), now); got != tc.want {
			t.Errorf("%s: Fresh = %v, quiero %v", tc.name, got, tc.want)
		}
	}
}
