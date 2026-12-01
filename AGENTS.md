# yir — instructions for agents

Stack: Go binary (stdlib only) + Preact + Vite + TypeScript front in `web/`.
The front is embedded from `web/dist`; `make build` builds it before Go.
The binary is `yir`.

## No defaults

- Never hardcode an organization, a user, a repo or an owner anywhere — not in
  flags, not in the front, not in tests, not in the README examples' behaviour.
  The user comes from `gh api user` and the org from `gh api user/orgs`.
- The org travels in the request: `/api/review?org=…&year=…`. The server has no
  fallback org; `--org` only preselects in the UI.
- The picker is the first screen when no org is stored, and a full-screen view
  (never a modal over an empty dashboard) when the user changes org.

## Git rules

- **Conventional Commits**, atomic and imperative:
  `feat(web): ...`, `fix(cache): ...`, `refactor(server): ...`, `test: ...`,
  `docs: ...`, `chore(repo): ...`. Scopes: `server`, `github`, `cache`, `web`, `repo`.
- One commit builds (`go build ./...`, `npm run build` in `web/`) and passes tests.
- Repo author: `Bryan Villafuerte <Bryamu.u@gmail.com>` (local config pinned).
- No force-push or history rewrites unless the user asks for them.

## Architecture and size limits

- `internal/cache`: sole owner of the freshness policy (24h current year, 30d past).
- `internal/github`: types, `gh` client, `Orgs`, PRs, commits and `assemble` (pure function).
- `internal/server`: HTTP + one job per org+year; knows nothing about GraphQL or disk directly.
- `internal/update`: `yir update`. Parsing and version rules are pure and tested;
  only `Run`/`replace` touch the network and the filesystem.
- `web/src/lib`: pure DOM-free logic (formatting, aggregations, routing, theme
  rules) — tests live here.
- `web/src/app`: the shell (`App`), the read (`useReview`) and the theme
  (`useTheme`); nothing else.
- `web/src/components`: one component per file, < ~200 lines. `charts/` (Bars,
  Diverging, Legend, marks), `chrome/` (Sidebar, Crumbs, ThemeToggle),
  `feedback/` (Loader, ReadingBar, ErrorView), `views/` (YearView, MonthView,
  Heatmap, ProjectRows, Stats), `picker/`, `art/` (the dither veil).
- `web/src/styles`: `tokens` (both palettes), `base`, `chrome`, `views`,
  `charts`, `picker`, pulled together by `index.css`.
- Visual values come from `DESIGN.md` and its CSS tokens; read it before
  changing colour, type, spacing or motion.
- If a file exceeds those limits, split the package/component instead of
  growing it. No giant files.

## CI and releases

- `.github/workflows/ci.yml`: `golangci-lint` + `go vet` + `go test`, then
  `bun run typecheck`, `oxlint`, `vitest` and `bun run build` in `web/`.
  Reproduce with `make lint` / `make test` before pushing.
- `.github/workflows/release.yml`: only `v*` tags **on main**. Builds the front,
  then 5 `yir-<os>-<arch>` binaries with `-X main.version` and publishes a
  release with `checksums.txt`. `install.sh` installs into `~/.local/bin` by default and
  verifies those checksums — keep both in sync with the asset names.
- The repo is public, so `install.sh` works anonymously via
  `curl -fsSL .../main/install.sh | sh`. It resolves assets through
  `/releases/assets/<id>` with `Accept: application/octet-stream` (that also works
  on a private repo, unlike `browser_download_url`). Token is optional and comes
  from `GITHUB_TOKEN` / `GH_TOKEN` / `gh auth token`; when absent, the auth header
  must be omitted entirely — an empty `Authorization: Bearer ` gets a 401.
- Never tag from a side branch: the release job checks the tag is on `main`.
- Asset names live in three places — `release.yml`, `install.sh` and
  `update.AssetName` — and must stay `yir-<os>-<arch>[.exe]`. `yir update`
  verifies `checksums.txt` before replacing the binary.

## Tests

- Go: `go test ./...` (cache, assemble, handlers). No network, no real `gh`.
- Web: `cd web && npm test` (Vitest over `src/lib`). No DOM, no real fetch.
- Before closing: `make test` and `npm run build` in `web/` must pass.

## Web design

- Guides: local `modern-web-guidance` skill (landmarks, skip-link, focus-visible,
  table with `<caption>`/`scope` and sticky headers, `prefers-reduced-motion`) and
  `web-design-guidelines` for audits. SVG charts with `role="img"` + `aria-label`.
- No UI dependencies: charts are hand-rolled SVG, no chart libraries. `wouter`
  is the one routing dependency; Vite aliases React to `preact/compat` for it.
- Every colour is a token in `styles/tokens.css`, with a dark counterpart. A hex
  outside that file, or a fill that is not `var(--…)`, is a bug.

## Browser

- Support: Baseline Widely Available features without fallbacks.
- The binary listens on `127.0.0.1` only.
