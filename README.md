# Ghamusinos

Plataforma personal de **análisis y planificación para trail running**. No solo guarda actividades: convierte rutas GPX, actividades de Strava y métricas de rendimiento en información accionable para decidir mejor cómo está el corredor, cuánta fatiga acumula, cómo progresa y cómo preparar próximas rutas y carreras.

> **Estado:** Fase 1.1 en curso (base, datos y, próximamente, autenticación). Para levantarlo en local, ver [`docs/development.md`](docs/development.md).

## Qué hace

| Bloque | Valor |
|---|---|
| **Laboratorio GPX** | Analiza rutas de trail: dificultad, D+/D−, VAM, subidas clave, mapa 3D, race-day, meteo y exposición solar |
| **Ingesta Strava** | Importa el histórico deportivo vía OAuth, webhooks y backfill, sin duplicar el registro |
| **Rendimiento y fatiga** | Calcula carga y forma (TSS, CTL, ATL, TSB, GAP, VAM) con fórmulas conocidas y transparentes |
| **IA opcional** | Interpreta métricas y actividades con IA (OpenAI / Claude / OpenRouter) — opt-in, nunca obligatoria |

## Stack

Aplicación **Go-first de binario único** con frontend React embebido.

| Capa | Tecnología |
|---|---|
| Backend | Go + Chi |
| Frontend | React + Vite (embebido con `embed.FS`) |
| Base de datos | PostgreSQL + TimescaleDB |
| Queries / Migraciones | SQLC / Goose |
| Jobs | River (sobre PostgreSQL) |
| Auth | Clerk |
| Mapas / Gráficas | MapLibre / ECharts |
| IA | Opcional, multi-proveedor (OpenAI → Claude → OpenRouter) |

El razonamiento detrás de cada decisión está en [`docs/architecture/technology-stack.md`](docs/architecture/technology-stack.md).

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/product/ghamusinos-prd.md`](docs/product/ghamusinos-prd.md) | PRD: visión, alcance V1/V2, métricas y riesgos |
| [`docs/architecture/technology-stack.md`](docs/architecture/technology-stack.md) | Stack, tradeoffs y alternativas descartadas |
| [`docs/architecture/feature-inventory.md`](docs/architecture/feature-inventory.md) | Inventario consolidado de funcionalidades → módulos |
| [`docs/roadmap/roadmap.md`](docs/roadmap/roadmap.md) | Plan por fases (V1 1.1→1.6, V2 2.1→2.4, V3 3.1→3.7) |
| [`docs/roadmap/v1-phase-1-plan.md`](docs/roadmap/v1-phase-1-plan.md) | Plan detallado de la fase 1.1 |
| [`docs/decisions/`](docs/decisions/) | ADRs (decisiones de arquitectura) |
| [`docs/development.md`](docs/development.md) | Guía de desarrollo local (setup, comandos, CI) |

## Principios de producto

- **V1 analiza; V2 planifica; V3 conecta y entrena** (MCP, agente entrenador, móvil, clubs).
- **Strava alimenta el sistema, pero no define el producto.**
- **Las métricas se calculan con fórmulas conocidas y transparentes.**
- **La IA interpreta datos; no inventa métricas. El producto funciona sin IA.**
- **Las métricas derivadas son estimaciones orientativas, no diagnósticos.**

## Estructura del repositorio

### Estructura actual

```text
ghamusinos/
├── cmd/ghamusinos/        # entrypoint del binario
├── internal/              # backend Go
│   ├── app/               # configuración e inicialización
│   ├── auth/              # autenticación y autorización
│   ├── config/            # variables de entorno y configuración
│   ├── crypto/            # utilidades de cifrado
│   ├── db/                # conexión y migraciones (Goose)
│   ├── frontend/          # assets React embebidos (embed.FS)
│   ├── http/              # router Chi y handlers
│   ├── jobs/              # workers River (background jobs)
│   ├── logging/           # observabilidad y logs
│   └── strava/            # integración Strava OAuth + webhooks + sync
├── web/                   # frontend React + Vite
├── docs/                  # documentación del producto y la arquitectura
├── sqlc.yaml · go.mod · Makefile
```

### Estructura prevista (fase 1.3+)

A medida que avance el roadmap se añadirán en `internal/`:

- `gpx/` — parser y análisis de rutas GPX
- `metrics/` — cálculos de fatiga, rendimiento y salud
- `ai/` — integración multi-proveedor con Claude / OpenAI / OpenRouter

Detalle completo en [`docs/architecture/technology-stack.md`](docs/architecture/technology-stack.md#5-estructura-de-repositorio-propuesta).

## Roadmap inmediato

1. **Fase 1.1** — Base, autenticación (Clerk) e invitaciones.
2. **Fase 1.2** — Ingesta Strava (OAuth, webhooks, backfill, dedup).
3. **Fase 1.3** — Laboratorio GPX base (parsing, métricas trail, mapa 3D).

## Licencia

Pendiente de definir.
