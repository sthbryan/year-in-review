package cache

import (
	"testing"
	"time"
)

func TestTTL(t *testing.T) {
	now := time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)
	if got := TTL(2026, now); got != 7*24*time.Hour {
		t.Fatalf("año actual: TTL = %v, quiero 7d", got)
	}
	if got := TTL(2025, now); got != 30*24*time.Hour {
		t.Fatalf("año pasado: TTL = %v, quiero 30d", got)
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
		{"actual hace 6 días", 2026, 6 * 24 * time.Hour, true},
		{"actual hace 8 días", 2026, 8 * 24 * time.Hour, false},
		{"pasado hace 29 días", 2025, 29 * 24 * time.Hour, true},
		{"pasado hace 31 días", 2025, 31 * 24 * time.Hour, false},
	}
	for _, tc := range cases {
		if got := Fresh(tc.year, now.Add(-tc.age), now); got != tc.want {
			t.Errorf("%s: Fresh = %v, quiero %v", tc.name, got, tc.want)
		}
	}
}
