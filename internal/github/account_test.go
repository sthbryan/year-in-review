package github

import "testing"

func TestQualifier(t *testing.T) {
	cases := []struct{ kind, name, want string }{
		{"User", "sthbryan", "user:sthbryan"},
		{"Organization", "acme", "org:acme"},
		{"user", "lowercase", "user:lowercase"},
		{"", "acme", "org:acme"},
	}
	for _, c := range cases {
		if got := qualifier(c.kind, c.name); got != c.want {
			t.Errorf("qualifier(%q, %q) = %q, want %q", c.kind, c.name, got, c.want)
		}
	}
}

func TestReposPath(t *testing.T) {
	if got := reposPath("User", "sthbryan"); got != "users/sthbryan/repos" {
		t.Errorf("user path = %q", got)
	}
	if got := reposPath("Organization", "acme"); got != "orgs/acme/repos" {
		t.Errorf("org path = %q", got)
	}
}
