# Year in Review

Tu año en GitHub — PRs, commits y revisiones por mes y proyecto — en un solo
binario Go con el front embebido. Los datos salen de la CLI `gh`, así que usa
tu sesión (`gh auth login`) y no maneja tokens.

## Uso

```sh
make run        # compila front + binario y lo abre en http://127.0.0.1:8765
# o, ya compilado:
./year-in-review --org Abaco-Tech --port 8765
```

Flags: `--org` (organización a revisar, por defecto `Abaco-Tech`), `--port`,
`--no-open`. Si ya hay una instancia corriendo, abre su URL y sale.

## Arquitectura

```
main.go                  binario: flags, escucha y embed de web/dist
internal/
  cache/                 caché en disco: año actual 7 días, pasados 30 días
  github/                tipos, cliente gh/GraphQL, PRs, commits y assemble del año
  server/                handlers /api/meta, /api/review y estáticos con fallback SPA
web/                     front Preact + Vite + TypeScript
  src/api.ts             cliente HTTP con polling de progreso (202)
  src/i18n.ts            diccionario EN/ES
  src/lib/               format y aggregate puros y testeados
  src/components/        Chrome, Loader, Charts, Heatmap, Stats, Projects, Year/MonthView
```

Ningún archivo debería crecer sin control: si un `.go` pasa de ~250 líneas o
un `.tsx` de ~200, parte el componente o el paquete.

## Caché

Un archivo JSON por login/org/año en el caché del SO. El año en curso se
refresca cada **7 días** y los anteriores cada **30 días** (los PRs pueden
cerrarse o revisarse tarde). `?refresh=1` fuerza la relectura desde GitHub.

## Desarrollo

```sh
make web     # solo el front
make test    # go test ./... + vitest
make dev     # Vite en caliente (proxy /api -> :8765, requiere binario corriendo)
```

## Commits (Conventional Commits)

```
<tipo>(<ámbito>): <descripción en imperativo, minúsculas>

<qué y por qué, en una o dos líneas>
```

Tipos: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `style`,
`ci`, `build`, `revert`. Ámbitos: `server`, `github`, `cache`, `web`, `repo`.
Un commit = un cambio atómico que compila y pasa tests. Sin `WIP`, sin
`update`/`fix bug` genéricos. Ver `AGENTS.md`.
