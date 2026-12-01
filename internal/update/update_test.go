package update

import "testing"

func TestAssetName(t *testing.T) {
	cases := []struct{ goos, goarch, want string }{
		{"darwin", "arm64", "yir-darwin-arm64"},
		{"linux", "amd64", "yir-linux-amd64"},
		{"windows", "amd64", "yir-windows-amd64.exe"},
	}
	for _, c := range cases {
		if got := AssetName(c.goos, c.goarch); got != c.want {
			t.Errorf("AssetName(%q, %q) = %q, want %q", c.goos, c.goarch, got, c.want)
		}
	}
}

func TestNewer(t *testing.T) {
	cases := []struct {
		current, latest string
		want            bool
	}{
		{"v0.2.0", "v0.3.0", true},
		{"v0.2.0", "v0.2.0", false},
		{"v0.3.0", "v0.2.0", false},
		{"v0.9.9", "v0.10.0", true},
		{"0.2.0", "v0.2.1", true},
		{"dev", "v0.2.0", true},
		{"", "v0.2.0", true},
		{"v0.2.0", "dev", false},
		{"v1", "v1.0.1", true}, // unparsable current cannot be ordered: take the release
	}
	for _, c := range cases {
		if got := newer(c.current, c.latest); got != c.want {
			t.Errorf("newer(%q, %q) = %v, want %v", c.current, c.latest, got, c.want)
		}
	}
}

func TestParseRelease(t *testing.T) {
	body := []byte(`{"tag_name":"v9.9.9","assets":[
		{"name":"yir-darwin-arm64","url":"https://api.github.com/x/assets/1"},
		{"name":"checksums.txt","url":"https://api.github.com/x/assets/2"}]}`)
	tag, assets, err := parseRelease(body)
	if err != nil {
		t.Fatal(err)
	}
	if tag != "v9.9.9" {
		t.Fatalf("tag = %q", tag)
	}
	if assets["yir-darwin-arm64"] != "https://api.github.com/x/assets/1" {
		t.Fatalf("assets = %v", assets)
	}
	if _, ok := assets["checksums.txt"]; !ok {
		t.Fatal("missing checksums.txt")
	}
}

func TestParseReleaseRejectsGarbage(t *testing.T) {
	if _, _, err := parseRelease([]byte(`{`)); err == nil {
		t.Fatal("want an error for invalid JSON")
	}
	if _, _, err := parseRelease([]byte(`{"assets":[]}`)); err == nil {
		t.Fatal("want an error when the tag is missing")
	}
}

func TestChecksumFor(t *testing.T) {
	file := "abc123  yir-darwin-arm64\nDEF456 *yir-linux-amd64\n"
	got, err := checksumFor(file, "yir-darwin-arm64")
	if err != nil || got != "abc123" {
		t.Fatalf("got %q, %v", got, err)
	}
	// Binary-mode marker and upper case are normalised.
	got, err = checksumFor(file, "yir-linux-amd64")
	if err != nil || got != "def456" {
		t.Fatalf("got %q, %v", got, err)
	}
	if _, err := checksumFor(file, "yir-windows-amd64.exe"); err == nil {
		t.Fatal("want an error for a missing asset")
	}
}

func TestSum(t *testing.T) {
	// sha256 of the empty string.
	if got := sum(nil); got != "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" {
		t.Fatalf("sum(nil) = %s", got)
	}
}
