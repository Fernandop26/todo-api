# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Todo REST API: Node 22, TypeScript (strict, ESM), Express 5, SQLite via better-sqlite3, zod validation, Vitest + Supertest. See README.md for the API contract (endpoints, validation rules, error format).

## Commands

```bash
npm test                                    # all tests (vitest run)
npx vitest run tests/tasks.test.ts          # one file
npx vitest run -t "PATCH /tasks/:id"        # tests whose name matches
npm run typecheck                           # tsc --noEmit (src/ only; tests are checked by vitest)
npm run build && npm start                  # compile to dist/ and run
npm run dev                                 # tsx watch on :3000, DB at ./todo.db (PORT, DB_PATH env vars)
```

Before calling a change done: `npm test` and `npm run typecheck` must both pass.

## Architecture

Request flow: `server.ts` → `createApp({ db })` in `app.ts` → `/tasks` router → repository → SQLite. Errors are thrown, never handled in routes.

- **Dependency injection:** `createApp` receives the db; it never opens one itself. Tests build a fresh app per test with `createDb(":memory:")` in `beforeEach`, so tests share no state. Keep it this way: never import a db singleton.
- **Layers in `src/tasks/`:**
  - `task.schema.ts`: zod schemas, the single source of truth for input rules. Types are inferred from them with `z.infer`.
  - `task.repository.ts`: the only place with SQL. Maps `TaskRow` (snake_case, `completed` 0/1) ↔ `Task` (camelCase, boolean).
  - `task.routes.ts`: parse input with `schema.parse(...)` (a ZodError becomes 400 automatically), call the repo, `throw new NotFoundError(...)` for missing tasks.
- **Error handling** lives only in `src/middleware/errorHandler.ts`: ZodError → 400 with `details`, malformed JSON → 400, `NotFoundError` → 404, anything else → 500 with a generic message. Express 5 forwards thrown and async errors, so no try/catch is needed in routes. `notFoundHandler` and `errorHandler` must stay the last `app.use` calls.

## Adding or changing a task field

It touches every layer, so update all of these:
1. `SCHEMA` in `src/db.ts`, plus the expected column list in `tests/db.test.ts`.
2. The zod schemas in `task.schema.ts` (create and/or update).
3. `TaskRow`, `toTask`, and the INSERT/UPDATE statements in `task.repository.ts`.
4. The `Task` object example and validation table in README.md.

There are **no migrations**: the schema is `CREATE TABLE IF NOT EXISTS`, so an existing `todo.db` won't get new columns. Delete it locally after schema changes.

## Conventions

- **TDD:** write the failing test first and see it fail for the right reason (e.g. a 404 test must also assert the message, since unknown routes also return 404). Then implement.
- **ESM imports** use the `.js` extension even for `.ts` files (`import { createApp } from "./app.js"`), as required by `module: nodenext`.
- **Commits** follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`), one logical step per commit.
- Code, commits and docs are in English.

## Environment gotchas

- better-sqlite3 is a native module. Installing it needs `make`/`g++` (`build-essential` on Ubuntu), or `npm ci`/`npm install` fail with `gyp ERR! not found: make`.
- `npm ci` deletes `node_modules` before installing. If it fails, the project is left without dependencies.
