# Year in Review

Your year on GitHub — PRs, commits and reviews by month and project — in a single
Go binary with the front embedded. Data comes from the `gh` CLI, so it uses your
session (`gh auth login`) and manages no tokens.

## Usage

```sh
make run        # builds front + binary and opens http://127.0.0.1:8765
# or, once built:
./year-in-review --org Abaco-Tech --port 8765
```

Flags: `--org` (organization to review, default `Abaco-Tech`), `--port`,
`--no-open`. If an instance is already running, it opens its URL and exits.

## Architecture

```
main.go                  binary: flags, listener and embed of web/dist
internal/
  cache/                 on-disk cache: current year 7 days, past years 30 days
  github/                types, gh/GraphQL client, PRs, commits and year assembly
  server/                /api/meta, /api/review handlers and statics with SPA fallback
web/                     Preact + Vite + TypeScript front
  src/api.ts             HTTP client with progress polling (202)
  src/i18n.ts            EN/ES dictionary
  src/lib/               pure, tested format and aggregate helpers
  src/components/        Chrome, Loader, Charts, Heatmap, Stats, Projects, Year/MonthView
```

No file should grow unchecked: if a `.go` file passes ~250 lines or a `.tsx`
passes ~200, split the component or package.

## Cache

One JSON file per login/org/year in the OS cache dir. The current year refreshes
every **7 days** and previous years every **30 days** (PRs can close or be
reviewed late). `?refresh=1` forces a re-read from GitHub.

## Development

```sh
make web     # front only
make test    # go test ./... + vitest
make dev     # hot Vite front (proxies /api -> :8765, needs a running binary)
```

## Commits (Conventional Commits)

```
<type>(<scope>): <imperative description, lowercase>

<what and why, in one or two lines>
```

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `style`,
`ci`, `build`, `revert`. Scopes: `server`, `github`, `cache`, `web`, `repo`.
One commit = one atomic change that builds and passes tests. No `WIP`, no
generic `update`/`fix bug`. See `AGENTS.md`.
