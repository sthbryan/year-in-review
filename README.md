# yir

Your year on GitHub — PRs, commits and reviews by month and project — in a single
Go binary with the front embedded. Data comes from the `gh` CLI, so it uses your
session (`gh auth login`) and manages no tokens.

Nothing is hardcoded: the user comes from `gh api user` and the organization is
picked on the first screen from the orgs your session can see. The choice is
remembered locally.

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/sthbryan/year-in-review/main/install.sh | sh
```

Installs `yir` into `~/.local/bin`, verifying `checksums.txt`. Options:

```sh
VERSION=v0.2.0 sh install.sh           # pin a version
BIN_DIR=/usr/local/bin sh install.sh    # other target dir
```

Or `make build` from source, or download a binary from Releases.

## Usage

```sh
yir                       # opens http://127.0.0.1:8765 and asks for an org
yir --org Zovaris          # preselect an org (the UI still lets you change it)
yir --port 9000 --no-open --version
yir update                # replace itself with the latest release
```

If an instance is already running on that port, it opens its URL and exits.

The terminal stays a log while it runs: one line per API request
(`GET /api/review 202 <1ms`) and one per finished read
(`acme/2025 · 7,756 contributions · from cache`, or `read in 13.6s`). Both go to
stderr, so a redirected stdout keeps only the banner.

## Architecture

```
main.go                  binary: flags, listener and embed of web/dist
internal/
  cache/                 on-disk cache: current year 24 hours, past years 30 days
  github/                types, gh/GraphQL client, orgs, PRs, commits, year assembly
  server/                /api/meta, /api/review handlers and statics with SPA fallback
  update/                `yir update`: latest release, checksum, self-replace
web/                     Preact + Vite + TypeScript front
  src/api.ts             HTTP client with progress polling (202)
  src/i18n.ts            EN/ES dictionary
  src/lib/               pure, tested format, aggregate and picker helpers
  src/components/        Chrome, OrgPicker, Loader, Charts, Heatmap, Stats, Projects, views
DESIGN.md                the visual direction and its tokens
```

No file should grow unchecked: if a `.go` file passes ~250 lines or a `.tsx`
passes ~200, split the component or package.

## API

- `GET /api/meta` → `{login, orgs, years}` (`orgsError` / `yearsError` when a
  lookup failed). Years are the account's own contribution years from GitHub
  (`viewer.contributionsCollection.contributionYears`) plus the year in progress;
  there is no assumed range.
- `GET /api/review?org=<org>&year=<year>` → 200 with the year, or 202 with
  progress while it reads. `org` is required; there is no server default.
  `&refresh=1` forces a re-read from GitHub.

## Cache

One JSON file per login/org/year in the OS cache dir. The current year refreshes
every **24 hours** and previous years every **30 days** (PRs can close or be
reviewed late). `Refresh from GitHub` in the sidebar forces a re-read.

## Development

```sh
make web     # front only
make test    # go test ./... + vitest
make lint    # golangci-lint + tsc + oxlint
make dev     # hot Vite front (proxies /api -> :8765, needs a running binary)
```

## CI and releases

- `.github/workflows/ci.yml` runs on every PR and push to `main`:
  `golangci-lint` (`.golangci.yml`), `go vet`, `go test`, and for `web/`
  `bun run typecheck`, `oxlint`, `vitest` and `bun run build`.
- `.github/workflows/release.yml` only fires for `v*` tags, and only for tags
  that point at `main` (it fails early otherwise). It builds the front, then five
  binaries (darwin/linux/windows × amd64/arm64) with the version stamped via
  `-ldflags`, and publishes `yir-<os>-<arch>` plus `checksums.txt`.
- `install.sh` resolves the tag through the GitHub API (`/releases/latest` or
  `VERSION`) and downloads through the asset API.
- `yir update` does the same in the binary: compares `-ldflags` version against
  `/releases/latest`, verifies `checksums.txt`, then writes a temp file next to
  the current binary and renames it into place, so a failed download never
  leaves a truncated `yir`. A `dev` build counts as older than any release.

```sh
git tag -a v0.3.0 -m "v0.3.0: ..." && git push origin v0.3.0
```

## Commits (Conventional Commits)

```
<type>(<scope>): <imperative description, lowercase>

<what and why, in one or two lines>
```

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `style`,
`ci`, `build`, `revert`. Scopes: `server`, `github`, `cache`, `web`, `repo`.
One commit = one atomic change that builds and passes tests. See `AGENTS.md`.
