# Roadmap — Ghamusinos

Plan de construcción por fases del producto consolidado. Cada fase es entregable de forma independiente y deja una base ejecutable para la siguiente. El alcance de cada fase deriva de `docs/architecture/feature-inventory.md`.

## Orientación rápida

| Versión | Objetivo | Fases |
|---|---|---|
| **V1** | Analizar: rutas GPX, actividades Strava y estado de forma | 1.1 → 1.6 |
| **V2** | Planificar: entrenos, calendario, carreras y reportes | 2.1 → 2.4 |
| **V3** | Conectar y entrenar: MCP, agente entrenador, móvil, clubs, otras fuentes | 3.1 → 3.7 |

Principio rector: **V1 analiza, V2 planifica, V3 conecta y entrena**. La IA es opcional en todo el producto y se activa por usuario.

## Estado (2026-12-11)

| Fases | Estado |
|---|---|
| 1.1 → 1.6, 2.1 → 2.4 | Hechas (salvo #306, login con Clerk en el frontend, que pasa a la 3.2). La 2.4 se entregó en #355 |
| 2.5 | Absorbida por la 3.4 (#305 → #380) |
| 3.1 | Hecha (#390, #391, e2e del mapa en #393) |
| 3.2 → 3.7 | Pendientes (epics #370, #375, #380, #384, #387, #388) |

## V1 — Análisis

### Fase 1.1 — Base, arquitectura y autenticación

**Objetivo:** una app fullstack ejecutable con acceso controlado.

Entregables: estructura Go + Chi, frontend React/Vite embebido (`embed.FS`), config por entorno, PostgreSQL + Goose + SQLC, auth Clerk con usuario interno, modelo de invitaciones y bloqueo de acceso, healthcheck, CI y Makefile.

Criterio de cierre: un usuario invitado entra por Clerk, se mapea a usuario interno y accede a un área privada servida desde el binario.

> Plan detallado: `docs/roadmap/v1-phase-1-plan.md`.

### Fase 1.2 — Ingesta Strava

**Objetivo:** importar y normalizar actividades reales.

Entregables: OAuth Strava, tokens cifrados (AES-256-GCM), refresh automático, webhooks con inbox idempotente (`activity_events`), backfill acotado y deduplicación, normalización canónica, ingesta de streams, zonas de FC, jobs River con reintentos, lista/carrusel de actividades y modal de progreso.

Criterio de cierre: el histórico reciente del usuario aparece deduplicado y los nuevos eventos llegan por webhook sin duplicar.

### Fase 1.3 — Laboratorio GPX (base)

**Objetivo:** convertir tracks GPX en análisis trail útil. Diferenciador central.

Entregables: parsing y análisis GPX en el **backend Go** (`internal/gpx`; el cliente sube el fichero y solo renderiza), métricas de ruta (distancia, D+/D−, pendiente, Effort Index, VAM, ITRA, Leg-Breaker, Runnability, dificultad), detección de subidas, **Km Vertical (tramo de subida sostenida)**, King Climb/muros/recovery/risk zones, mapa 3D MapLibre con heatmap de pendientes y perfil de elevación, comparador de rutas, persistencia y hash de fichero.

Criterio de cierre: subir un GPX produce un análisis completo, visualizado en mapa 3D y persistido.

### Fase 1.4 — Dashboard de rendimiento y salud/fatiga

**Objetivo:** mostrar estado y evolución del corredor.

Entregables: métricas portadas a Go (TSS, IF, GAP, EF, cardiac drift, CTL/ATL/TSB con EMA y relleno de días vacíos), series temporales en TimescaleDB, recálculo desde la primera actividad, dashboard con volumen/desnivel/nº actividades y tendencias, gráficas ECharts (carga/fatiga, zonas FC), health detallado.

Criterio de cierre: con actividades importadas, el dashboard muestra tendencias y carga/fatiga coherentes.

### Fase 1.5 — IA opcional (multi-proveedor)

**Objetivo:** enriquecer la interpretación sin hacerla obligatoria.

Entregables: interfaz IA multi-proveedor (OpenAI → Claude → OpenRouter) con feature flag global y opt-in por usuario, análisis por actividad / semanal / de carga, payload builder controlado, schema de salida validado e idéntico entre proveedores, reintentos con backoff, ejecución en jobs (no bloquea el core) y persistencia (`ai_analysis`).

Criterio de cierre: con IA activada, el usuario obtiene resúmenes; con IA desactivada o caída, el producto funciona igual.

### Fase 1.6 — Laboratorio GPX avanzado

**Objetivo:** planificación de carrera y contexto ambiental (client-side, ya prototipado en `old_ghamusinos`).

Entregables: Race Day (tiempo, ritmo, nutrición, hitos KM), Cutoff Calculator, Strategic Splits, Terrain Info (OSM/Overpass), Weather (Open-Meteo), Solar Exposure (SunCalc), Gear Checklist y Post-Activity (plan vs. real).

Criterio de cierre: el laboratorio ofrece preparación de carrera completa sobre un track.

## V2 — Planificación

### Fase 2.1 — Creación de entrenos
CRUD de sesiones, tipo de entrenamiento, objetivos de duración/distancia/desnivel/intensidad, asociación a objetivo.

### Fase 2.2 — Calendario
Vista semana/mes, mover sesiones, marcar completada/omitida/modificada, vincular actividad real a sesión planificada (drag & drop).

### Fase 2.3 — Objetivos de carrera
Carrera objetivo con fecha/distancia/desnivel/prioridad (A/B/C), asociación de rutas GPX y progreso hacia el objetivo.

### Fase 2.4 — Reportes avanzados
Reportes semanales y mensuales, evolución de carga/fatiga/desnivel/rendimiento, resúmenes por bloque, cron de reporte y snapshots unificados.

### Fase 2.5 — IA aplicada a planificación (absorbida por la 3.4)
Lectura del bloque de entrenamiento, explicación de riesgos de fatiga, sugerencias orientativas (opt-in) y resúmenes antes/después de una carrera objetivo. **Se implementa dentro del agente entrenador (Fase 3.4).** Sus issues (#321, #322, #323) quedan cubiertas por #378 y #379.

## V3 — Conectar y entrenar

### Fase 3.1 — Subidas clave en entrenos (#367)
**Objetivo:** en cada actividad, las 3 subidas con más D+.

Entregables: adaptador streams → `gpx.Track` reutilizando `ClimbService`, `GET /api/v1/activities/{id}/climbs` (#365), tarjeta de subidas clave sincronizada con perfil y mapa (#366), test e2e del mapa con Playwright (#393).

Criterio de cierre: abrir una actividad con altitud muestra sus 3 subidas principales.

### Fase 3.2 — Acceso móvil: Clerk + PWA (#370)
**Objetivo:** usar la app desde el móvil y el escritorio como app instalada.

Entregables: login real con Clerk en el frontend (#306), PWA instalable con service worker y shell offline (#368), layout responsive con navegación inferior (#369).

Criterio de cierre: un usuario invitado inicia sesión desde el móvil, instala la app y la usa con navegación móvil.

### Fase 3.3 — Servidor MCP (#375)
**Objetivo:** cualquier cliente MCP consulta y planifica con los datos del corredor.

Entregables: ADR 0005 (#371), servidor `/mcp` (Streamable HTTP, SDK oficial de Go) con tokens personales y scopes (#372), herramientas de lectura: actividades, subidas, carga, carreras, calendario, GPX (#373), herramientas de escritura: sesiones y carreras, con validación de dominio e idempotencia (#374).

Criterio de cierre: desde Claude Desktop/Code se consultan carga, carreras y subidas, y se crean o mueven entrenos.

### Fase 3.4 — Agente entrenador (#380)
**Objetivo:** un supervisor que actúa como entrenador: revisa, avisa de riesgos y recomienda estrategia, estructura y entrenos.

Entregables: ADR 0006 (#376), runtime con tool-use sobre el registro de herramientas del MCP y memoria del atleta (#377), revisión semanal, estrategia de carrera y estructura de bloque (#378), pantalla del entrenador con propuestas aceptables y chat (#379).

Reglas: nunca escribe en el calendario sin aceptación explícita; las métricas salen de `internal/metrics`; opt-in por usuario.

Criterio de cierre: con IA activada hay revisión semanal y propuestas aceptables; con IA desactivada todo lo demás funciona igual.

### Fase 3.5 — Clubs y calendario general de carreras (#384)
**Objetivo:** servir a un club: calendario común de carreras y quién va a cada una.

Entregables: clubs, membresía y roles (#381), catálogo compartido de carreras e inscripciones separado de las carreras objetivo (#382), calendario general con filtros Mis carreras / Club / Todas y exportación iCal (#383).

Criterio de cierre: varios corredores ven un calendario común, se apuntan y conservan sus datos privados.

### Fase 3.6 — Importación FIT y COROS (#387)
**Objetivo:** no depender solo de Strava.

Entregables: importación FIT/GPX con deduplicación contra Strava (#385), investigación y, si se concede acceso de partner, integración directa con la API de COROS (#386).

Criterio de cierre: los entrenos del reloj COROS se cargan sin duplicados.

### Fase 3.7 (opcional) — App de escritorio con Tauri (#388)
Shell Tauri sobre el servidor, solo si aporta más que la PWA (importación por USB, notificaciones nativas). Se decide en un ADR.

## Dependencias entre fases

```text
1.1 ─┬─> 1.2 ─┬─> 1.4 ──> 1.5 ──> 2.x
     │        └─> (dashboard usa métricas + actividades)
     └─> 1.3 ──> 1.6
```

- 1.2 y 1.3 pueden avanzar en paralelo tras 1.1 (ingesta vs. laboratorio).
- 1.4 depende de 1.2 (necesita actividades) y de las métricas.
- 1.5 depende de 1.4 (consume métricas calculadas).
- V2 depende de toda la V1.

```text
3.1 (independiente) ──────────────┐
3.2 (Clerk + PWA) ────────────────┤
3.3 (MCP) ──> 3.4 (entrenador) <──┘  (2.4 reportes → entrada del entrenador)
3.5 (clubs) depende de 3.2
3.6 (FIT/COROS) independiente; 3.7 depende de 3.2 y 3.6
```

Orden recomendado: 3.1 → 3.2 → 3.3 → 3.4 → 3.5 → 3.6 → 3.7.

## Estado de partida (reutilización)

| Fase | Qué se reutiliza del código previo |
|---|---|
| 1.1 | Patrones de auth/config/seguridad de `ghamusinos_/__` (como spec) |
| 1.2 | Flujo Strava completo de `ghamusinos_/__` (como spec a portar) |
| 1.3 | Frontend del laboratorio de `old_ghamusinos` (reuso directo) + `utils.ts` (portar a Go) |
| 1.4 | Fórmulas de métricas de `ghamusinos_/__` (portar a Go) |
| 1.5 | Servicio de IA de `ghamusinos_/__` (reimplementar en Go) |
| 1.6 | Modos avanzados de `old_ghamusinos` (reuso client-side) |
| 2.x | Módulos workouts/races/reports de `ghamusinos_/__` (portar a Go) |
