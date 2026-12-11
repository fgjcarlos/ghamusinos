BINARY := bin/ghamusinos

.PHONY: help build run test tidy fmt vet check lint \
        web-install web-build web-dev web-lint web-e2e \
        db-up db-down migrate migrate-down migrate-status generate dev

help: ## Muestra esta ayuda
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

# ─── Frontend ────────────────────────────────────────────────────────────────

web-install: ## Instala dependencias del frontend (pnpm)
	pnpm -C web install

web-build: ## Compila el frontend y deposita assets en internal/frontend/dist
	pnpm -C web build

web-dev: ## Servidor de desarrollo de Vite con HMR (puerto 5173)
	pnpm -C web dev

web-lint: ## Linter y typecheck del frontend (requiere web-install)
	pnpm -C web lint
	pnpm -C web typecheck

web-e2e: ## Tests e2e del frontend con Playwright (API simulada, sin backend)
	pnpm -C web e2e

# ─── Build ───────────────────────────────────────────────────────────────────

build: web-build ## Compila el binario en bin/ghamusinos (incluye build del frontend)
	GOTOOLCHAIN=local go build -o $(BINARY) ./cmd/ghamusinos

# ─── Dev ─────────────────────────────────────────────────────────────────────

run: ## Ejecuta la aplicación (un solo proceso, sin recarga)
	GOTOOLCHAIN=local go run ./cmd/ghamusinos

dev: ## Backend con hot reload (requiere air: go install github.com/air-verse/air@latest)
	GOTOOLCHAIN=local air

# ─── Tests y calidad ─────────────────────────────────────────────────────────

test: ## Ejecuta los tests con -race
	GOTOOLCHAIN=local go test -race ./...

coverage: ## Genera coverage.out (lo usa la CI como artifact)
	GOTOOLCHAIN=local go test -race -coverprofile=coverage.out -covermode=atomic ./...
	@go tool cover -func=coverage.out | tail -1

tidy: ## Ordena y limpia go.mod
	GOTOOLCHAIN=local go mod tidy

fmt: ## Formatea el código
	GOTOOLCHAIN=local go fmt ./...

vet: ## Análisis estático
	GOTOOLCHAIN=local go vet ./...

lint: ## Ejecuta golangci-lint con la config del repo (.golangci.yml)
	GOTOOLCHAIN=local golangci-lint run ./...

check: fmt vet test ## fmt + vet + test

# ─── Base de datos ───────────────────────────────────────────────────────────

db-up: ## Levanta el contenedor de PostgreSQL/TimescaleDB
	docker compose up -d db

db-down: ## Para y elimina los contenedores (los volúmenes se conservan)
	docker compose down

migrate: ## Ejecuta las migraciones pendientes (up)
	GOTOOLCHAIN=local go run ./cmd/migrate up

migrate-down: ## Revierte la última migración aplicada (requiere --allow-destructive)
	GOTOOLCHAIN=local go run ./cmd/migrate --allow-destructive down

migrate-status: ## Muestra el estado de las migraciones
	GOTOOLCHAIN=local go run ./cmd/migrate status

# ─── Generación de código ────────────────────────────────────────────────────

generate: ## Genera código Go con SQLC (requiere Docker)
	docker run --rm -v "$(PWD):/src" -w /src sqlc/sqlc:1.31.1 generate