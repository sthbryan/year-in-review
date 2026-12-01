package github

import (
	"reflect"
	"testing"
)

func TestParseYears(t *testing.T) {
	out := "2023\n2026\n2021\n2026\n\nnot-a-year\n1999\n2021\n"
	got := ParseYears(out)
	want := []int{2026, 2023, 2021}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("ParseYears = %v, want %v", got, want)
	}
}

// An empty calendar means no years, not a made-up range.
func TestParseYearsEmpty(t *testing.T) {
	if got := ParseYears("\n"); len(got) != 0 {
		t.Fatalf("ParseYears = %v, want none", got)
	}
}
