# ADR 0005 — Servidor MCP

- **Estado:** aceptado
- **Fecha:** 2026-12-11
- **Contexto:** V3, fase 3.3 (#375). Issue #371. Prepara #372 (servidor y
  tokens), #373 (herramientas de lectura) y #374 (herramientas de escritura), y
  deja la base que reutilizará el agente entrenador de la fase 3.4 (#380).

## Decisión

Ghamusinos expone un **servidor MCP en el mismo binario**, en `POST /mcp`, con
transporte **Streamable HTTP sin estado** y el SDK oficial
`github.com/modelcontextprotocol/go-sdk` (v1.9.x). Los clientes se autentican
con **tokens personales de acceso** (PAT) con scopes `read` y `write`, que el
usuario crea y revoca desde su perfil. Las herramientas son funciones de un
**catálogo propio, independiente del SDK**, que llaman a la misma capa de
dominio que la API HTTP; el SDK es solo un adaptador por encima.

En resumen:

| Pregunta | Decisión |
|---|---|
| Dónde vive | Mismo binario, ruta `/mcp` fuera de `/api` |
| Transporte | Streamable HTTP, `Stateless: true`, respuestas JSON |
| SDK | `github.com/modelcontextprotocol/go-sdk` ≥ v1.9.1 (estable, v1) |
| Autenticación | PAT propios: hash en BD, scopes `read`/`write`, caducidad, revocables |
| OAuth | Aplazado: los clientes de Claude aceptan cabecera estática |
| Qué llaman las herramientas | Servicios de dominio, nunca SQL ni handlers HTTP |
| Escritura | Sesiones planificadas y carreras; sin borrados; clave de idempotencia |
| Agente entrenador (3.4) | Reutiliza el catálogo en proceso, sin pasar por HTTP |

## Contexto

El objetivo de la fase 3.3 es que cualquier cliente MCP (Claude Code, Claude
Desktop, claude.ai, la app móvil de Claude…) consulte y planifique con los
datos del corredor: «¿cómo voy de carga?», «¿qué subidas tuvo la tirada del
domingo?», «muéveme las series al jueves».

Lo que ya existe y condiciona la decisión:

- **Autenticación de la API.** `/api/*` valida JWT de Clerk
  (`auth.AuthMiddleware`), resuelve el usuario interno (`ResolveMiddleware`) y
  aplica el invite gate (`InviteGateMiddleware`). El token de sesión de Clerk
  dura un minuto y lo renueva el SDK del navegador: no sirve para un cliente
  MCP que corre fuera del navegador.
- **Dominio repartido.** Sesiones (`internal/workouts`) y carreras
  (`internal/races`) tienen *stores* con validación y aislamiento por usuario.
  En cambio, el resumen del dashboard, la carga CTL/ATL/TSB, las zonas de FC,
  las actividades y sus subidas se calculan **dentro de los handlers HTTP**
  (`internal/http/handlers/dashboard.go`, `activity_climbs.go`,
  `activities.go`), mezclando consultas SQLC y llamadas a `internal/metrics` /
  `internal/gpx`.
- **Despliegue.** Un binario detrás de `tailscale serve`, que hace de proxy
  hacia `127.0.0.1:8780`. Hoy solo es accesible desde el tailnet; el dominio
  `ghamusinos.es` está disponible para el acceso público.
- **Privacidad.** El consentimiento de IA (`docs/architecture/ai-consent.md`)
  excluye coordenadas GPS y *streams* crudos de lo que se envía a un
  proveedor de IA.

## Opciones consideradas

### Transporte y ubicación

| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| **A. Streamable HTTP en el mismo binario** | Reutiliza *stores*, config y despliegue; sirve a clientes remotos (claude.ai, móvil) | Comparte proceso con la web | **Elegida** |
| B. Binario aparte (stdio) que llama a la API | Aislado | Hay que instalarlo en cada máquina; no sirve para claude.ai ni para el móvil; duplica la auth | Descartada |
| C. Servicio HTTP aparte | Escala por separado | Segundo despliegue y segunda conexión a BD, sin necesidad con el volumen previsto | Descartada |
| D. HTTP+SSE (transporte antiguo) | — | Obsoleto en la especificación | Descartada |

**Sin estado** (`StreamableHTTPOptions.Stateless = true`, `JSONResponse =
true`): cada `POST` lleva su propia autenticación, no hay `Mcp-Session-Id` que
guardar y un reinicio del servicio no rompe a los clientes. Lo que se pierde
(notificaciones del servidor al cliente, *sampling*, suscripciones a recursos)
no lo necesita ninguna herramienta prevista, y los clientes de Claude tampoco
soportan aún *sampling* ni suscripciones. Se registra un único `*mcp.Server` al
arrancar y el usuario se resuelve en cada petición.

### Autenticación

| Opción | Pros | Contras | Veredicto |
|---|---|---|---|
| A. JWT de Clerk | Ya validado | Caduca en 1 minuto; ningún cliente MCP sabe renovarlo | Descartada |
| **B. Tokens personales (PAT)** | Simple; funciona hoy en Claude Code (`--header`), Desktop y claude.ai (`static_headers`) | El usuario copia un secreto; hay que gestionar caducidad y revocación | **Elegida** |
| C. OAuth 2.1 (servidor de autorización + RFC 9728 + DCR) | Sin secretos copiados; es lo que la especificación recomienda para HTTP | Mucho más trabajo; Clerk no lo resuelve de serie para un backend Go | Aplazada |

La especificación vigente (2026-07-28) declara la autorización **opcional** y
dice que las implementaciones HTTP *deberían* seguir su perfil OAuth. Los PAT
quedan fuera de ese perfil, pero no lo contradicen: no se reutilizan tokens de
terceros, siempre van en la cabecera `Authorization` (nunca en la URL) y se
validan en cada petición. OAuth se reabre si aparece un cliente que solo
admita OAuth o cuando lleguen los clubes (fase 3.5) y haya usuarios menos
técnicos que no deban manejar tokens.

## Diseño

### Paquetes

```text
internal/
├── activities/        // NUEVO: lista, detalle y subidas (sale de handlers/activities*.go)
├── dashboard/         // NUEVO: resumen, carga CTL/ATL/TSB, zonas FC (sale de handlers/dashboard.go)
├── tools/             // catálogo de herramientas, sin dependencia del SDK MCP
│   ├── tools.go       //   type Tool, Registry, Scope (read|write)
│   ├── read_*.go      //   herramientas de lectura (#373)
│   └── write_*.go     //   herramientas de escritura (#374)
├── mcp/               // adaptador: catálogo → mcp.Server, montaje HTTP, PAT, rate limit
└── pat/               // tokens personales: emisión, verificación, revocación
```

- **Una sola implementación por consulta.** Antes de exponer una lectura por
  MCP se extrae del handler a su paquete de dominio (`internal/dashboard`,
  `internal/activities`), y el handler HTTP pasa a llamarlo. Las herramientas
  nunca consultan SQL ni llaman a handlers. Así la web, el MCP y el agente
  entrenador devuelven exactamente lo mismo.
- **El catálogo no conoce MCP.** Cada herramienta es `func(ctx, userID
  uuid.UUID, in In) (Out, error)` con tipos Go anotados (`json`, `jsonschema`)
  y metadatos (nombre, descripción, scope, anotaciones). `internal/mcp`
  la registra con `mcp.AddTool`, que infiere los JSON Schema de entrada y
  salida. El agente de la fase 3.4 usa el mismo catálogo directamente; el ADR
  0006 decidirá qué subconjunto recibe (las reglas de 3.4 ya impiden que
  escriba sin aceptación explícita).

### Tokens personales

- **Formato:** `ghm_` + 32 bytes aleatorios en base62. El prefijo permite que
  los escáneres de secretos lo reconozcan y que el usuario identifique el
  token por sus primeros caracteres.
- **Almacenamiento:** tabla `personal_access_tokens` con `id`, `user_id`,
  `name`, `token_prefix`, `token_hash` (SHA-256; el token tiene 256 bits de
  entropía y no necesita un hash lento), `scopes`, `expires_at` (nullable),
  `last_used_at`, `revoked_at` y `created_at`. El token en claro se muestra una
  sola vez al crearlo.
- **Gestión:** endpoints bajo `/api/v1/me/tokens` (crear, listar, revocar),
  protegidos por la sesión de Clerk, y una sección en Perfil. La caducidad por
  defecto es de 90 días; se puede elegir 30 días, 1 año o «sin caducidad».
- **Verificación:** `auth.RequireBearerToken` del SDK, con un `TokenVerifier`
  que busca el hash, rechaza tokens revocados o caducados y **comprueba en cada
  petición que el usuario sigue `active`**: un usuario bloqueado pierde el
  acceso MCP sin revocar nada. Devuelve `TokenInfo{UserID, Scopes,
  Expiration}` (con `AllowMissingExpiration` para los tokens sin caducidad).
  `last_used_at` se actualiza como mucho una vez por minuto.
- **Separación:** `/mcp` no acepta JWT de Clerk y `/api` no acepta PAT. Un token
  filtrado no da acceso a la web, y la API de la web no crece en superficie.
- **Scopes:** `read` permite las herramientas de lectura y `write` las de
  escritura (un token `write` incluye `read`). Se comprueban **por
  herramienta**, no solo al conectar: un token `read` ve las herramientas de
  escritura en la lista, pero al invocarlas recibe un error claro. Así el
  cliente no tiene que adivinar por qué falta una herramienta.

### Montaje HTTP

- `r.Handle("/mcp", …)` fuera del grupo `/api`, con su propia cadena:
  `RequireBearerToken` → rate limit por token → handler del SDK. Hereda los
  middlewares globales (request ID, log, recover, `BodyLimit`).
- **Protección de localhost:** el SDK rechaza con 403 las peticiones que llegan
  a localhost con un `Host` que no es localhost, como defensa contra
  DNS rebinding en servidores locales sin autenticación. Detrás de `tailscale
  serve` todas las peticiones llegan así, de modo que se activa
  `DisableLocalhostProtection`. Es seguro porque `/mcp` exige token en cada
  petición, que es justo lo que esa defensa suple.
- **Rate limit:** cubo de tokens en memoria por PAT (orientativo: 60
  llamadas/minuto y ráfaga de 20). Basta con una instancia; si algún día hay
  varias, se mueve a la base de datos.
- **Registro:** una línea por invocación con `token_prefix`, `user_id`,
  herramienta, duración y resultado. **Nunca los argumentos ni la salida**,
  que pueden contener notas personales o datos de salud.

### Herramientas

Orientativas; #373 y #374 fijan la lista final.

- **Lectura (#373):** `list_activities`, `get_activity`, `get_activity_climbs`,
  `get_training_load`, `get_dashboard_summary`, `get_hr_zones`,
  `list_races`, `get_race_progress`, `get_calendar`, `list_gpx_tracks`,
  `get_gpx_analysis`, `compare_gpx_tracks`, `get_profile`.
- **Escritura (#374):** `create_planned_session`, `update_planned_session`,
  `move_planned_session`, `set_session_status`, `link_activity_to_session`,
  `create_race`, `update_race`.

Reglas comunes:

- **Salidas acotadas.** Paginación con `limit` (20 por defecto, 100 como
  máximo) y rangos de fechas obligatorios con un máximo de un año. Claude Code
  corta a unos 25 000 tokens por resultado y claude.ai a unos 150 000
  caracteres: ninguna salida debe acercarse a esos límites.
- **Formato pensado para un modelo:** fechas ISO 8601 en la zona del usuario,
  unidades en el nombre del campo (`distance_m`, `moving_time_s`, `hr_bpm`),
  identificadores que encadenen herramientas (`list_activities` devuelve los
  `id` que acepta `get_activity`) y descripciones que digan cuándo usar cada
  herramienta.
- **Sin coordenadas ni *streams* crudos.** Igual que con el consentimiento de
  IA: las herramientas devuelven métricas y resúmenes (subidas con sus km de
  inicio y fin, perfil agregado), nunca trazas GPS ni series punto a punto.
- **Sin borrados.** Borrar sesiones o carreras sigue siendo cosa de la web, con
  su confirmación. Para descartar una sesión, `set_session_status` con
  `skipped`.
- **Anotaciones honestas:** las lecturas llevan `readOnlyHint: true`.
  `create_*` lleva `idempotentHint: false`. `update_*`, `move_*` y `set_*`
  llevan `idempotentHint: true` y `destructiveHint: true`, porque sobrescriben
  datos existentes. Todas llevan `openWorldHint: false`.
- **Errores:** una validación de dominio fallida (fecha fuera de rango, tipo
  desconocido, carrera inexistente) se devuelve como **error de herramienta**
  (`IsError: true`) con el mismo mensaje en español que da la API, para que el
  modelo pueda corregirse y reintentar. Los errores de protocolo (herramienta
  inexistente, JSON inválido) los gestiona el SDK. Un recurso de otro usuario
  responde igual que uno inexistente.

### Idempotencia de escrituras

Las herramientas `create_*` aceptan un `idempotency_key` opcional. Se guarda
en `mcp_idempotency_keys` (`user_id`, `tool`, `key`, hash de los argumentos,
resultado y `created_at`), con un índice único por (`user_id`, `tool`, `key`)
y una caducidad de 24 horas:

- Misma clave y mismos argumentos → devuelve el resultado guardado sin crear
  nada.
- Misma clave con otros argumentos → error de herramienta.
- Sin clave → se crea siempre, como en la web.

Las actualizaciones no la necesitan: repetir `move_planned_session` al mismo
día deja el mismo estado.

### Recursos

Dos recursos de solo lectura para clientes que los usan como contexto:
`ghamusinos://athlete/profile` (umbrales, zonas y preferencias) y
`ghamusinos://races/next` (la próxima carrera de prioridad A). Duplican
`get_profile` y `list_races` a propósito, porque no todos los clientes
exponen los recursos al modelo. No hay *prompts* en esta fase.

### Punto de entrada público

Los conectores remotos de claude.ai, Claude Desktop y la app móvil de Claude
los invoca la infraestructura de Anthropic, no el dispositivo, así que
necesitan un `/mcp` accesible desde Internet. El punto de entrada es el dominio
del proyecto:

```text
https://ghamusinos.es/mcp
```

- **Caddy** en el VPS termina TLS (certificado automático de Let's Encrypt) y
  hace de proxy hacia el binario en `127.0.0.1`. El binario no cambia: sigue
  escuchando en local y no sabe si la petición vino por el dominio o por el
  tailnet.
- Caddy escucha en la IP pública del VPS, no en todas las interfaces, porque
  `tailscale serve` ya ocupa el 443 del tailnet.
- **Qué más se publica** se decide al desplegar #372: solo `/mcp`, o también
  la web y `/api`, que ya exigen sesión de Clerk e invitación. Publicar la web
  permitiría además pasar Clerk a una instancia de producción con el dominio
  propio. En cualquier caso, `/mcp` está pensado para ser público: PAT en cada
  petición, rate limit por token, revocación inmediata y ninguna herramienta
  de borrado.
- Claude Code puede usar el dominio o el tailnet indistintamente:

```sh
claude mcp add --transport http ghamusinos https://ghamusinos.es/mcp \
  --header "Authorization: Bearer ghm_…"
```

## Consecuencias

- **Refactor previo en #373:** extraer `internal/dashboard` e
  `internal/activities` de los handlers, con los tests HTTP actuales como red.
  Es trabajo que no se ve, pero evita dos implementaciones de las mismas
  métricas que acaben dando números distintos.
- **Nuevas tablas:** `personal_access_tokens` (#372) y `mcp_idempotency_keys`
  (#374). La segunda necesita una limpieza periódica (un job de River o un
  `DELETE` oportunista al insertar).
- **Nueva dependencia:** `github.com/modelcontextprotocol/go-sdk`, fijada a
  ≥ v1.9.1. Las vulnerabilidades conocidas (GO-2026-4773 y GO-2026-5771) se
  corrigieron en v1.4.x; `govulncheck` ya corre en CI.
- **Tests:**
  - El catálogo se prueba sin HTTP.
  - El adaptador, con el transporte en memoria del SDK y un cliente MCP real.
  - La autenticación, con `httptest`: sin token, token revocado, caducado,
    usuario bloqueado y scope insuficiente.
  - Cada herramienta tiene un test de aislamiento: con los datos de otro
    usuario responde como si no existieran.
- **Documentación:** una guía en `docs/` para conectar Claude Code, Desktop y
  claude.ai, que se escribe con #372.
- **El consentimiento de IA no cambia.** `ai_enabled` gobierna los análisis que
  el servidor pide a un proveedor de IA. El MCP es distinto: es el usuario
  quien conecta su propio cliente. Crear un token es ese consentimiento, y la
  pantalla de creación avisa de que el cliente, y el proveedor de IA que use,
  verá los datos que permita el scope.

## Lo que NO se hace aquí

- No se implementa OAuth ni el endpoint de metadatos RFC 9728. Se reabre con
  un cliente que solo admita OAuth o con los clubes (fase 3.5).
- No se exponen borrados, coordenadas GPS ni *streams* crudos.
- No se usa el estado de sesión MCP, ni *sampling*, ni suscripciones a
  recursos.
- No se decide qué herramientas recibe el agente entrenador: eso es del ADR
  0006 (#376).

Refs #371, #375.
