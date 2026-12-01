package github

import "strings"

// AccountKind returns "User" or "Organization" for a login, as gh reports it.
// The distinction matters: GitHub search has separate `user:` and `org:`
// qualifiers, and `org:<a person>` matches nothing instead of failing, which
// looks like an empty year rather than an error.
func AccountKind(name string) (string, error) {
	s, err := retryAPI(func() (string, error) {
		return GH("api", "users/"+name, "--jq", ".type")
	})
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(s), nil
}

// qualifier is the search scope for an account: "user:me" or "org:acme".
func qualifier(kind, name string) string {
	if strings.EqualFold(kind, "User") {
		return "user:" + name
	}
	return "org:" + name
}

// reposPath is the REST path that lists an account's repositories.
func reposPath(kind, name string) string {
	if strings.EqualFold(kind, "User") {
		return "users/" + name + "/repos"
	}
	return "orgs/" + name + "/repos"
}
