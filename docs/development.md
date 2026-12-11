# Desarrollo local

Guía para levantar Ghamusinos en local. Stack: Go (binario único) + React/Vite embebido + PostgreSQL.

## Requisitos

Las versiones exactas viven en `go.mod` y `web/package.json` (y se resuelven con `pnpm-lock.yaml`). Este doc no las duplica: cada bump de dependencia se sincroniza en su sitio canónico.

| Herramienta | Notas |
|---|---|
| Go | La fija el toolchain en `go.mod`. Usa `GOTOOLCHAIN=local` para evitar descargas automáticas |
| Node | La fija `web/package.json` (`engines.node`). Vite gira sobre ella |
| pnpm | Versión gestionada por `packageManager` en `web/package.json` |
| Docker | PostgreSQL local vía `docker-compose` |
| sqlc | Se ejecuta vía Docker (`make generate`), no requiere instalación |

## Quick path

```bash
cp .env.example .env           # edita POSTGRES_PASSWORD (obligatorio) y DATABASE_URL
make db-up                     # PostgreSQL + TimescaleDB en Docker
make migrate                   # aplica migraciones
make web-build                 # compila el frontend a internal/frontend/dist
make build                     # compila el binario (embebe el frontend)
./bin/ghamusinos               # arranca: API + SPA en http://localhost:8080
```

> **POSTGRES_PASSWORD es obligatorio.** Sin él `docker compose up` falla con error explícito.
> Elige cualquier contraseña para desarrollo local; en staging/prod usa `openssl rand -base64 32`.

Healthcheck: `curl http://localhost:8080/healthz` → `{"status":"ok"}`.

> Si el puerto 8080 está ocupado, arranca con `PORT=8099 ./bin/ghamusinos`.

## Comandos (Makefile)

| Comando | Qué hace |
|---|---|
| `make help` | Lista los targets disponibles |
| `make dev` | Backend con hot reload (requiere `air`: `go install github.com/air-verse/air@latest`) |
| `make run` | Ejecuta la app (`go run`) |
| `make build` | Compila el binario (depende de `web-build`) |
| `make test` | Tests Go (`go test -race`) |
| `make check` | `fmt` + `vet` + `test` |
| `make lint` | `golangci-lint run` con la config del repo (`.golangci.yml`) |
| `make coverage` | Genera `coverage.out` (artefacto de CI) |
| `make fmt` / `make vet` / `make tidy` | Formato / análisis estático / `go mod tidy` |
| `make web-install` | Instala dependencias del frontend (pnpm) |
| `make web-build` | Compila el frontend a `internal/frontend/dist` |
| `make web-dev` | Servidor de desarrollo de Vite con HMR (puerto 5173) |
| `make web-lint` | Linter y typecheck del frontend |
| `make web-e2e` | Tests e2e del frontend con Playwright (ver [Tests e2e](#tests-e2e-del-frontend)) |
| `make db-up` / `make db-down` | Levanta / apaga PostgreSQL |
| `make migrate` | Aplica migraciones pendientes (`up`) |
| `make migrate-down` | Revierte la última migración (requiere `--allow-destructive`, ver #27) |
| `make migrate-status` | Muestra el estado de las migraciones |
| `make generate` | Regenera código SQLC (vía Docker) |

## Notas de toolchain

- **Go**: usa siempre `GOTOOLCHAIN=local`. Las versiones exactas de las dependencias están en `go.mod`; este doc no las duplica porque se desactualizan solas.
- **sqlc** se ejecuta como contenedor Docker (`sqlc/sqlc:1.31.1`), no por `go install`. La versión está fijada para que el código generado sea reproducible.
- **goose** se usa como librería dentro de `cmd/migrate` (no el CLI); las migraciones se embeben con `embed.FS`.
- El frontend se compila a `internal/frontend/dist` (no a `web/dist`) porque `go:embed` no admite rutas con `..`.

## TimescaleDB

La imagen base (`timescale/timescaledb:2.27.2-pg16`) trae la extensión pre-instalada pero **no la activa por defecto**. La migración `00007_timescaledb_extension.sql` la activa con `CREATE EXTENSION IF NOT EXISTS timescaledb` en el primer arranque. Esto es requisito para futuras hypertables (fase 1.4+ — `training_load_daily`). **Issue #28.**

Paridad CI ↔ local: tanto `docker-compose.yml` como el servicio Postgres de CI usan la misma imagen y tag fijo (no `latest`). Si actualizás la versión de TimescaleDB, mantené ambos en sincronía.

## Variables de entorno

Ver `.env.example`. Las principales:

| Variable | Descripción |
|---|---|
| `ENV` | `development` / `production` |
| `PORT` | Puerto HTTP (default 8080) |
| `DATABASE_URL` | Cadena de conexión PostgreSQL (obligatoria) |
| `POSTGRES_USER` | Usuario de la DB (default: `ghamusinos`) |
| `POSTGRES_PASSWORD` | Contraseña de la DB — **sin valor por defecto, obligatoria** |
| `POSTGRES_DB` | Nombre de la DB (default: `ghamusinos`) |
| `CLERK_JWKS_URL` / `CLERK_ISSUER` | Validación de los JWT de Clerk en `/api/*` (obligatorias) |
| `CLERK_PUBLISHABLE_KEY` | Clave pública (`pk_test_…` / `pk_live_…`) con la que la SPA inicia sesión. Se lee en tiempo de ejecución desde `GET /api/config` (ruta pública) y el backend autoriza su Frontend API en la CSP. Si es inválida, el servidor no arranca |
| `AUTH_DISABLED` | Solo desarrollo local: `/api/*` usa el usuario sintético `dev@local` y la SPA no pide login |
| `REPORTS_SCHEDULE_ENABLED` | Registra el cron de reportes (fan-out semanal en River). `true` por defecto; cualquier otro valor lo apaga |
| `REPORTS_SCHEDULE_INTERVAL` | Intervalo entre fan-outs de reportes, en formato Go (`1h`, `30m`). Default `1h`, debe ser > 0 con el cron activo |

> En staging/prod genera contraseñas aleatorias: `openssl rand -base64 32`.
> El puerto 5432 está vinculado a `127.0.0.1` para evitar exposición en redes externas.

## CI

`backend` job corre, en este orden: `gofmt`, `golangci-lint`, `govulncheck`, `go test -race -coverprofile`, `go build`, smoke de migraciones contra un servicio Postgres. `frontend` job corre `typecheck`, `lint`, los tests de Vitest, `format:check` y `build`. `e2e` job corre los tests de Playwright (ver abajo). Todas las acciones externas (`actions/checkout`, `actions/setup-go`, `actions/setup-node`, `pnpm/action-setup`, `actions/upload-artifact`) están pineadas por SHA con comentario de versión. Dependabot cubre `gomod`, `npm` y `github-actions` semanalmente.

`govulncheck` (issue #23) corre con la base de datos oficial de vulnerabilidades de Go (`vuln.go.dev`); rompe la CI si alguna dep transitiva tiene un CVE conocido con fix disponible.

### Binario descargable (job `release`)

Existe un tercer job, `release`, que depende de `backend` y `frontend`. En un mismo runner:

1. Compila el frontend (`pnpm --dir web build`) — si alguien se salta este paso, la build del binario sigue pero el smoke falla porque `/` devolvería el 503 de "frontend no construido".
2. Compila el binario (`go build -o bin/ghamusinos ./cmd/ghamusinos`) con la SPA ya dentro vía `embed.FS`.
3. Arranca el binario contra un Postgres real y ejecuta `scripts/smoke.sh`, que verifica que `/healthz` responde, que `/` y una ruta cliente (`/actividades`) sirven el `index.html` real, y que la cabecera `Content-Security-Policy` está presente.
4. Sube `bin/ghamusinos` como artefacto `ghamusinos-linux-amd64` (retención 14 días).

Para probarlo sin clonar el repo: abrir la página de la run del job `release` en GitHub Actions y bajar el artefacto. Es el mismo binario que la SPA embebida y, por tanto, el que se desplegaría. Sin firma ni SBOM todavía — eso entra cuando haya releases que publicar.

## Inicio de sesión (Clerk)

La SPA inicia sesión con Clerk (issue #306). Al arrancar pide `GET /api/config`, una ruta pública, y según la respuesta:

- **`mode: "clerk"`**: monta `ClerkProvider` con la `CLERK_PUBLISHABLE_KEY` del servidor. Las rutas privadas redirigen a `/entrar` (y `/registro` para crear cuenta), y tras entrar se vuelve a la página de origen (`/entrar?desde=…`). Si Clerk autentica a alguien sin invitación, el backend responde 403 y la SPA muestra una pantalla de «sin acceso» con un botón para cerrar sesión.
- **`mode: "disabled"`** (servidor con `AUTH_DISABLED=true`): no hay login ni cabecera `Authorization`. Es el modo más rápido para desarrollar en local sin cuenta de Clerk.

Todas las peticiones a `/api` pasan por `apiFetch` (`web/src/lib/api/http.ts`), que añade `Authorization: Bearer <token>` con el `getToken()` de Clerk. Clerk renueva el token de sesión, que caduca en un minuto, así que ningún componente maneja tokens. La clave se lee en tiempo de ejecución: el mismo binario sirve para cualquier entorno, y no hace falta recompilar el frontend para cambiarla.

**Para probar el login real en local**, crea una instancia de desarrollo en el dashboard de Clerk y pon en `.env` `CLERK_JWKS_URL`, `CLERK_ISSUER` y `CLERK_PUBLISHABLE_KEY` (`pk_test_…`), sin `AUTH_DISABLED`. Las instancias de desarrollo admiten `localhost`, y con `make web-dev` el servidor de Vite reenvía `/api/config` al backend como el resto de `/api`. Para entrar, tu email necesita una invitación activa en la base de datos.

**Claims del token de sesión (obligatorio).** El backend lee `email` y `name` del token de sesión de Clerk para buscar la invitación y crear el usuario, y Clerk no los incluye por defecto. En el dashboard de Clerk → **Configure → Sessions → Customize session token** (no «JWT templates»), pon en *Claims*:

```json
{
  "email": "{{user.primary_email_address}}",
  "name": "{{user.full_name}}"
}
```

Sin ellos cualquier usuario ve la pantalla de «sin acceso» aunque tenga invitación. Tras guardarlos, quien ya tuviera sesión debe cerrarla y volver a entrar.

**Invitaciones.** `DATABASE_URL=... go run ./cmd/invites create --email persona@ejemplo.com --expires-in 30d` crea la invitación; el usuario no necesita el token que imprime: al entrar con ese email se activa sola. Si además quieres cerrar el registro en Clerk, usa *Configure → Restrictions → Sign-up mode → Restricted* e invita también desde Clerk (*Users → Invite*) con la redirect URL `https://<tu-dominio>/registro`.



Los tests unitarios (Vitest + jsdom) sustituyen MapLibre por un doble porque jsdom no tiene WebGL. Lo que solo se ve con un mapa real (resaltado y encuadre de subidas, clic en el tramo, orden de la tarjeta y el mapa en móvil) se prueba con Playwright en `web/e2e/` (issue #393). El proyecto `pwa` (#368) compila la app en `web/e2e/.pwa-dist`, la sirve con `vite preview` y comprueba el manifiesto, el service worker y el modo sin conexión (`pnpm e2e --project=pwa`).

`web/e2e/mobile.e2e.ts` (#369) abre cada ruta a 375 px (el móvil más estrecho habitual) con la API simulada de `web/e2e/support/mockApi.ts` y falla si hay scroll horizontal o algún control con un área táctil menor de 44×44 px (los enlaces dentro de una frase quedan exentos, como en WCAG 2.5.8). También cubre la barra inferior, la hoja «Más» y la vista semana del calendario. Con `MOBILE_SHOTS=<carpeta>` guarda una captura de cada ruta.

```bash
cd web
pnpm install
pnpm exec playwright install chromium   # una vez; en Linux sin dependencias del sistema: --with-deps
pnpm e2e                                # o `make web-e2e` desde la raíz
pnpm e2e --ui                           # modo interactivo para depurar
```

- **Sin backend ni base de datos.** `playwright.config.ts` arranca el servidor de Vite en el puerto 5180 y cada test responde a `/api/v1/**` con `page.route`. Las teselas de OpenStreetMap se sirven como un PNG en blanco, así que no salen peticiones a la red.
- **Acceso al mapa.** El servidor e2e define `VITE_E2E=1`, y con esa variable `MapView` guarda la instancia de MapLibre en su contenedor (`el.__map`). Los tests la leen con `locator.evaluate` (`getFilter`, `getBounds`, `project`). En los builds de producción esa rama desaparece.
- **Ficheros.** Los tests son `web/e2e/*.e2e.ts`, que Vitest no recoge. Su typecheck va en `tsconfig.e2e.json` dentro de `pnpm typecheck`.
- **Si falla en CI**, el job `e2e` sube el informe y las trazas como artefacto `playwright-report`. Se abren con `pnpm exec playwright show-trace <trace.zip>`.

## Servidor MCP

El binario sirve un servidor MCP en `/mcp`, autenticado con tokens personales que cada usuario crea en Perfil. Cómo conectar Claude Code, Claude Desktop o claude.ai, y qué devuelve cada herramienta: [docs/api/mcp.md](api/mcp.md). Diseño: [ADR 0005](decisions/0005-mcp-server.md).

## Sistema de diseño (frontend)

El frontend mantiene una única capa de design tokens en `web/src/styles/tokens.css`. Cubre fondos, bordes, texto, acento verde, señales, tipografía, radios y espaciado. El prefijo `--gh-` evita colisiones con tokens que inyectan MapLibre o ECharts.

**Regla: un color nuevo se añade a `tokens.css`, no en el componente.** Los tokens son la única fuente de verdad del color; los componentes los consumen como `var(--gh-*)` desde CSS, CSS Modules o `style={{}}`. Los grises llevan sesgo verde (h ≈ 160 en oklch) a propósito para que el fondo no compita con el acento.

El dark-first verde se redefine en este único bloque cuando se decida añadir un modo claro: ningún componente cambia.

## Flujo de trabajo con ramas y PRs

El repo sigue una disciplina estricta para evitar acumulación de ramas muertas:

1. **Toda cambio mergeable va por PR.** No se pushea directo a `main`.
2. **Cada rama tiene un propósito y un nombre descriptivo** (`feat/...`, `fix/...`, `chore/...`, `docs/...`). Para más detalle sobre la convención de títulos y fases, ver `docs/roadmap/issue-backlog.md`.
3. **El cuerpo del commit sigue conventional commits** (`feat:`, `fix:`, `chore:`, etc.) y referencia la issue que cierra (`Closes #N`).
4. **Auto-delete de ramas está activado** en la configuración del repo (Settings → General → Pull Requests → "Automatically delete head branches"). Cuando una PR se mergea, su rama se borra automáticamente del remoto.
5. **Ramas abandonadas** (trabajo que nunca llegó a PR) se archivan en local con el prefijo `archive/<nombre-rama>` antes de borrar la remota. Si querés resurrectir trabajo viejo, las tags `archive/stale-*` mantienen los SHAs disponibles mientras el reflog no los recolecte.

> Si abrís una rama nueva y la dejás sin abrir PR durante más de 2 semanas, es razonable cerrarla y archivar el trabajo. Mantener el remoto limpio es responsabilidad de quien abrió la rama.
