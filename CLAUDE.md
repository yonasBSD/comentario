# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Comentario is an open-source web comment engine: a Go backend serving a REST API, an embeddable comment widget (`embed`), an Angular admin UI (`frontend`), and a Hugo documentation site (`docs`). The three JS/TS parts are Yarn 4 workspaces; all build output lands in `build/`.

## Commands

### Backend (Go 1.26)

```bash
go generate            # Regenerate go-swagger server code (deletes & recreates internal/api/models and internal/api/restapi/operations)
go build -o build/comentario
go test ./...          # All unit tests
go test ./internal/svc -run TestSomeName   # Single test
go vet ./...
test -z "$(go fmt ./...)"   # CI fails on formatting issues
```

### Frontend workspaces (Yarn 4, run from repo root)

```bash
yarn install --immutable
yarn generate          # Regenerate the Angular API client (frontend/generated-api) from swagger.yml
yarn build             # Build all workspaces (dev config); build:prod for production
yarn lint              # ESLint across all workspaces
yarn test              # All workspace unit tests (frontend: vitest via `ng test`; embed: jest via gulp)
yarn start             # Frontend watch build (ng build --watch) — output is served by the Go backend, there is no ng dev server
yarn workspace comentario-embed run test        # Embed tests only
yarn workspace comentario-frontend run test     # Frontend tests only
```

The `docs` workspace requires Hugo.

### End-to-end tests (Cypress)

```bash
./scripts/e2e-backend  # Builds backend + e2e plugin + relay, (re)starts PostgreSQL and the test site via docker compose, runs the server on :8080 in e2e mode
yarn cy                # Open Cypress interactively (Chrome)
yarn cy:ci             # Headless run
```

Useful `e2e-backend` flags: `-B` skip build, `-D` skip DB restart, `-G` skip OpenAPI generation, `-E` run without e2e mode. E2e mode loads the `comentario-e2e.so` Go plugin (`e2e/plugin/`), which stubs the mailer and reseeds the DB from `db-seed.sql`; the relay proxies :8000 to the dockerized test site that hosts pages embedding the widget. Specs live in `cypress/e2e/{api,embed,frontend}`; run a single spec with `npx cypress run --spec <path>`.

## API-first code generation

The single source of truth for the API is `resources/swagger/swagger.yml`. Two generators consume it:

1. `go generate` → go-swagger server: models in `internal/api/models`, operations in `internal/api/restapi/operations`. Handwritten handler implementations live in `internal/api/restapi/handlers` and are wired up in `internal/api/restapi/configure_comentario.go`.
2. `yarn generate` → `typescript-angular` client in `frontend/generated-api`.

After any change to `swagger.yml`, run both. Never hand-edit generated directories.

## Backend architecture

- `comentario_server.go` is the entry point; it embeds `resources/i18n` (translations), `resources/db` (SQL migrations for both `postgres` and `sqlite3` — a schema change needs both variants), and `resources/templates`.
- `internal/svc` is the service layer, accessed via the `svc.Services` singleton manager (`internal/svc/manager.go`). Services cover comments, domains, users, auth, mail, stats, import/export, websockets ("live update"), etc.
- `internal/persistence` handles DB access/migrations; PostgreSQL and SQLite are both supported.
- `internal/config` holds static (CLI/env) config and secrets (YAML file, see `resources/k8s/secrets.*.yaml`); `internal/data/dyn_config.go` holds dynamic (DB-stored, UI-editable) config.
- `extend/` is the public plugin API: Comentario supports Go plugins (`-buildmode=plugin`) that hook into events and can serve their own UI; `e2e/plugin` is an in-repo example.

## Frontend architecture

- `frontend/app/_modules/manage` is the admin UI ("Administration UI"); other modules: `auth`, `plugin` (hosts plugin-provided UI), `tools`. `_services`, `_utils`, `_models` at the app root are shared.
- The generated API client (`frontend/generated-api`) provides all backend communication.
- The codebase is being migrated from reactive forms to Angular signal forms (see recent `fe: refactor ... to signal forms` commits); reusable signal-form validation schemas live in `frontend/app/_utils/schemas.ts`.
- The frontend is built with `@angular/localize` i18n (one build per language under `build/frontend/<lang>/`) and served statically by the Go backend — hence no dev server; use the watch build plus a running backend.

## Embed widget architecture

`embed/src` is the embeddable `comentario.js` widget: plain TypeScript custom elements (no framework), built by gulp+webpack, tested with jest. `comentario-comments.ts` is the main web component; dialogs, comment cards, and the editor are hand-rolled on top of `element-wrap.ts`/`ui-toolkit.ts`. It talks to the backend via `api.ts` (HTTP) and `ws-client.ts` (live updates).
