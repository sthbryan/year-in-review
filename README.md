<div align="center">

# yir

**Your year on GitHub, as a report: pull requests, commits and reviews by month
and project.**

[![check](https://github.com/sthbryan/year-in-review/actions/workflows/ci.yml/badge.svg)](https://github.com/sthbryan/year-in-review/actions/workflows/ci.yml)
[![release](https://img.shields.io/github/v/release/sthbryan/year-in-review?sort=semver&label=release)](https://github.com/sthbryan/year-in-review/releases/latest)
[![Go](https://img.shields.io/github/go-mod/go-version/sthbryan/year-in-review?logo=go&logoColor=white&label=Go)](go.mod)
[![Preact](https://img.shields.io/badge/Preact-10-673ab8?logo=preact&logoColor=white)](web/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](web/package.json)

[Install](#install) · [Quick start](#quick-start) · [The report](#the-report) ·
[Where the numbers come from](#where-the-numbers-come-from) ·
[Architecture](#architecture) · [Development](#development)

</div>

`yir` reads your year with the GitHub CLI and paints it as one page you can scan
in a minute, then take with you as a PNG card or a Markdown file. It is a single
Go binary with the front embedded: nothing to deploy, no account to create, no
token to paste.

Data comes from the `gh` session you already have (`gh auth login`). The user is
`gh api user`; the organizations are the ones your session can see, picked on the
first screen. Both are read, never assumed: there is no default org anywhere.

## Why

- **Nothing is stored but the data.** One JSON file per login/org/year in the OS
  cache directory: 24 hours for the current year, 30 days for a past one. There is
  no database and no account.
- **The page keeps your choices.** Theme, palette, language, privacy and the last
  org live in the browser's `localStorage`.
- **The report is the point.** One accent per palette, hairline rules, mono
  labels, and charts drawn as SVG, so the numbers are the only loud thing on the
  page.

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/sthbryan/year-in-review/main/install.sh | sh
```

Installs `yir` into `~/.local/bin`, verifying `checksums.txt`. The script works
anonymously on a public repo and takes `GITHUB_TOKEN` or `gh auth token` if you
pin a private fork. Options:

```sh
VERSION=v0.5.0 sh install.sh          # pin a release
BIN_DIR=/usr/local/bin sh install.sh   # another target directory
```

On Windows, download `yir-windows-amd64.exe` from Releases. From source,
`make build` builds the front first and then the binary.

## Quick start

```sh
gh auth login
yir
```

It serves `http://127.0.0.1:8765/`, asks for the organization, and reads the
year. If an instance is already running on that port, `yir` opens its URL and
exits.

## Usage

```sh
yir                      # open the report and ask for an org
yir --org acme           # preselect an org (the UI still lets you change it)
yir --port 9000 --no-open
yir --version
yir update               # replace itself with the latest release
```

The terminal stays a log while it runs: one line per API request
(`GET /api/review 202 <1ms`) and one per finished read
(`acme/2025 · 7,756 contributions · from cache`, or `read in 13.6s`). Both go to
stderr, so a redirected stdout keeps only the banner.

## The report

| Screen | What it shows |
|---|---|
| **Year** | headline numbers, the year as a heatmap, the twelve months as small multiples with their weekly PRs, lines added and removed, what stood out (busiest month, main project, biggest PR), the project ranking, and the rhythm: longest streak, active days, busiest weekday, longest break, weekday distribution and pace |
| **Month** | pull requests per day, the month's weeks as small multiples by status, the project ranking as filters, the month's pull requests with status and repo filters, and a brief for the picked project |

Every chart is hand-drawn SVG with no chart library, and each one is labelled: the
charts carry `role="img"` and a name, and every month tile says its own numbers
in its label. Months and days are read in UTC everywhere, so a reader in another
zone sees the same Monday.

## Make it yours

Settings holds the choices; none of them touch the data.

- **Theme:** system, light or dark.
- **Palette:** Graphite (the default), Clay, Petrol or Ochre, each a full set of
  tokens for light and dark. Graphite takes the hue out of the page; the other
  three are the same page in another ink.
- **Language:** English or Español, for the page, the share card and the Markdown
  file.
- **Hide private names:** a private repository appears as `a private project` and
  is never named in the share card or the Markdown file.
- **Refresh from GitHub:** ignores the cache once and reads the year again.

Keyboard: the year index moves with the arrows, Home and End; dialogs keep Tab
inside and close with Esc; a skip link goes straight to the report; charts and the
heatmap are reachable and labelled. Motion stops for `prefers-reduced-motion`.

## Take it with you

- **Share card:** a PNG at 1200×630, drawn at 2×, in the current palette and in
  light or dark. The dialog shows the actual image before you save it.
- **Markdown:** the same numbers as the page (months, what stood out, projects,
  rhythm), ready for a README or a post. A private repository is never named in
  it.

Both are built from the same aggregations as the page, so the file cannot say less
than the screen.

## Where the numbers come from

- **Contributions:** GitHub's contribution calendar for the org, by month:
  commits, pull requests, reviews and issues.
- **A pull request** counts in the month and the day it was created; its lines are
  its additions and deletions.
- **The heat of a day** is the commits plus the PRs opened that day; its level is
  graded against the busiest day of the year.
- **An active day** has at least one commit or one PR. The longest streak, the
  active days and the longest break count active days; the busiest weekday and the
  pace chart count commits.
- **The project ranking** adds the PRs created in the year and the commits pushed
  to the org's repositories.

## Architecture

```text
main.go                  flags, listener, and the embed of web/dist
internal/
  cache/                 one JSON per login/org/year; 24h current year, 30d past
  github/                types, the gh/GraphQL client, orgs, PRs, commits, year assembly
  server/                /api/meta, /api/review, /api/stream and the SPA fallback
  update/                `yir update`: latest release, checksum, self-replace
web/                     Preact + Vite + TypeScript front
  src/api.ts             HTTP client and the SSE read
  src/i18n.ts            EN/ES dictionary
  src/lib/               pure, tested: format, aggregate, rhythm, card, brief, accent, theme
  src/app/               App, useReview, useTheme, useAccent
  src/components/        picker, views, charts, chrome, feedback, art
DESIGN.md                the visual direction and its tokens
AGENTS.md                how the project is built and kept
```

A file that passes roughly 250 lines of Go or 200 lines of TSX is split, not
grown. Colours live only in `web/src/styles/tokens.css`; anything else that
carries a hex is a bug.

## API

- `GET /api/meta`: `{login, orgs, years}` (`orgsError` and `yearsError` when a
  lookup failed). The years are the account's own contribution years plus the year
  in progress; there is no assumed range.
- `GET /api/review?org=<org>&year=<year>`: 200 with the year, or 202 with
  progress while it reads. `org` is required; there is no server default.
  `&refresh=1` reads GitHub again and writes the cache.
- `GET /api/stream?org=<org>&year=<year>`: the same read over one SSE
  connection. It sends `progress` while it works, `partial` with the aggregate as
  soon as it has one, then `review`, or `failed` with a message. The page falls
  back to polling when `EventSource` is not available.

## Cache

One JSON file per login/org/year under the OS cache directory. The current year
is fresh for 24 hours and a past year for 30 days (a PR can close or be reviewed
late). `Refresh from GitHub` in Settings and `&refresh=1` on the API skip the
cache. A payload from an older format is dropped once at startup.

## Update

`yir update` reads `/releases/latest`, compares it with the version stamped at
build time (`-ldflags`), downloads the asset for this OS and architecture,
verifies `checksums.txt`, and renames the new file over the current binary, so a
failed download never leaves a truncated `yir`. A `dev` build counts as older
than any release. `install.sh` follows the same rules.

## Development

```sh
make web      # front only, into web/dist
make build    # front and binary
make test     # go test ./... and vitest
make lint     # golangci-lint, tsc and oxlint
make dev      # hot Vite front, proxying /api to a running binary
```

Go tests cover the cache, the year assembly and the handlers; web tests cover
everything under `web/src/lib`. Neither needs the network or a real `gh`. Before
closing a change, `make test` and `bun run build` in `web/` must pass.

## CI and releases

`.github/workflows/ci.yml` runs on every pull request and push to `main`:
`golangci-lint`, `go vet`, `go test`, and for `web/` typecheck, oxlint, vitest and
the build. `.github/workflows/release.yml` fires only for `v*` tags that point at
`main` (it fails early otherwise), builds the five binaries with the version
stamped, and publishes `yir-<os>-<arch>` plus `checksums.txt`.

```sh
git tag -a v0.5.0 -m "v0.5.0: ..." && git push origin v0.5.0
```

## Privacy

The binary reads GitHub through your `gh` session and manages no tokens of its own.
The cache is a local JSON file; the page talks only to `127.0.0.1`; fonts are
served from the binary; there is no analytics, telemetry or third-party request.
Private repository names stay off the page, the share card and the Markdown file.

## Commits

Conventional Commits, one atomic change per commit that builds and passes tests:
`<type>(<scope>): <imperative description>`, with the what and why in one or two
lines. Types, scopes and the rest of the rules are in [AGENTS.md](AGENTS.md).
