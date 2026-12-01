# year-in-review — instrucciones para agentes

Stack: binario Go (solo stdlib) + front Preact + Vite + TypeScript en `web/`.
El front se embebe desde `web/dist`; `make build` lo compila antes que Go.

## Reglas de git

- Commits **Conventional Commits**, atómicos y en imperativo:
  `feat(web): ...`, `fix(cache): ...`, `refactor(server): ...`, `test: ...`,
  `docs: ...`, `chore(repo): ...`. Ámbitos: `server`, `github`, `cache`, `web`, `repo`.
- Un commit compila (`go build ./...`, `npm run build` en `web/`) y pasa tests.
- Autor del repo: `Bryan Villafuerte <Bryamu.u@gmail.com>` (config local fijada).
- No hacer force-push ni reescribir historial sin que el usuario lo pida.

## Arquitectura y límites de tamaño

- `internal/cache`: única dueña de la política de frescura (7d año actual, 30d pasados).
- `internal/github`: tipos, cliente `gh`, PRs, commits y `assemble` (función pura).
- `internal/server`: HTTP + jobs por año; no conoce GraphQL ni disco directamente.
- `web/src/lib`: lógica pura sin DOM (formato, agregaciones) — ahí van los tests.
- `web/src/components`: un componente por archivo, < ~200 líneas; vistas en `YearView`/`MonthView`.
- Si un archivo supera esos límites, parte el paquete/componente en vez de
  seguir creciendo. Sin archivos gigantescos.

## Tests

- Go: `go test ./...` (caché, assemble, handlers). Nada de red ni de `gh` real.
- Web: `cd web && npm test` (Vitest sobre `src/lib`). Sin DOM ni fetch real.
- Antes de cerrar: `make test` y `npm run build` en `web/` deben pasar.

## Diseño web

- Guías: skill local `modern-web-guidance` (landmarks, skip-link, focus-visible,
  tabla con `<caption>`/`scope` y headers sticky, `prefers-reduced-motion`) y
  `web-design-guidelines` para auditar. Gráficos SVG con `role="img"` + `aria-label`.
- No agregar dependencias de UI: los gráficos son SVG propio, sin librerías de charts.

## Navegador

- Soporte: features Baseline Widely Available sin fallbacks.
- El binario escucha solo en `127.0.0.1`.
