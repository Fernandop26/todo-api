# Todo API

A REST API for managing tasks, built with **Node.js, TypeScript, Express 5 and SQLite**.
It is developed test-first and fully covered by integration tests.

## Features

- Full CRUD for tasks: create, list, get, partially update, delete
- Task priorities (`low` / `medium` / `high`)
- Input validation with [zod](https://zod.dev): trimmed titles, length limits, unknown fields rejected
- Consistent JSON error responses (`400`, `404`, `500`) that never leak internals
- SQLite persistence with schema constraints (`CHECK`) as a second line of defense
- Integration tests for every endpoint and error case, each running against its own in-memory database

## Tech stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 22 (see `.nvmrc`) |
| Language | TypeScript (strict mode) |
| HTTP framework | Express 5 |
| Database | SQLite via `better-sqlite3` |
| Validation | zod |
| Testing | Vitest + Supertest |

## Getting started

**Prerequisites:** Node.js 22. With [nvm](https://github.com/nvm-sh/nvm): `nvm use`.

```bash
npm ci          # install exact dependency versions from package-lock.json
npm run dev     # start in watch mode on http://localhost:3000
```

### Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `DB_PATH` | `todo.db` | SQLite database file (created automatically) |

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Run the server with auto-reload (tsx) |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | Type-check without emitting files |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled server |

## API

### Task object

```json
{
  "id": 1,
  "title": "Prepare interview",
  "description": null,
  "completed": false,
  "priority": "high",
  "createdAt": "2026-11-30T22:50:40.400Z",
  "updatedAt": "2026-11-30T22:50:40.400Z"
}
```

### Endpoints

| Method | Path | Description | Success |
|---|---|---|---|
| `GET` | `/health` | Health check | `200` |
| `POST` | `/tasks` | Create a task | `201` |
| `GET` | `/tasks` | List tasks, newest first, with optional [filters](#filters-for-get-tasks) | `200` |
| `GET` | `/tasks/:id` | Get a task | `200` |
| `PATCH` | `/tasks/:id` | Partially update a task | `200` |
| `DELETE` | `/tasks/:id` | Delete a task | `204` |

### Validation rules

| Field | Rules | `POST` | `PATCH` |
|---|---|---|---|
| `title` | string, trimmed, 1–200 chars | required | optional |
| `description` | string up to 2000 chars, or `null` | optional | optional (`null` clears it) |
| `priority` | `"low"`, `"medium"` or `"high"` | optional, defaults to `"medium"` | optional |
| `completed` | boolean | not allowed | optional |

Unknown fields are rejected, and a `PATCH` body must contain at least one field.

### Filters for `GET /tasks`

| Query parameter | Values | Example |
|---|---|---|
| `completed` | `true` or `false` (exactly, lowercase) | `?completed=false` |
| `priority` | `low`, `medium` or `high` | `?priority=high` |

Filters can be combined (`?completed=false&priority=high`) and results stay newest first. Unknown parameters, repeated parameters and invalid values (including empty ones such as `?completed=`) return `400`.

### Examples

```bash
# Create
curl -X POST localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"title": "Prepare interview", "priority": "high"}'

# List
curl localhost:3000/tasks

# List pending high-priority tasks
curl "localhost:3000/tasks?completed=false&priority=high"

# Mark as completed
curl -X PATCH localhost:3000/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{"completed": true}'

# Delete
curl -X DELETE localhost:3000/tasks/1
```

### Errors

All errors share the same shape:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "path": "title", "message": "Too small: expected string to have >=1 characters" }]
  }
}
```

Each unknown field or query parameter gets its own detail, with `path` set to its name and `message` set to `"Unrecognized key"`.

| Status | When |
|---|---|
| `400` | Invalid body, invalid id, invalid query parameter, or malformed JSON |
| `404` | Unknown route or task not found |
| `500` | Unexpected error (details are logged server-side only) |

## Project structure

```
src/
├── app.ts                  # builds the Express app (no listen → testable)
├── server.ts               # reads config and starts the HTTP server
├── db.ts                   # SQLite connection and schema
├── errors.ts               # domain errors (NotFoundError)
├── middleware/
│   └── errorHandler.ts     # maps errors to JSON responses
└── tasks/
    ├── task.schema.ts      # zod schemas and the Task type
    ├── task.repository.ts  # SQL access, row ↔ Task mapping
    └── task.routes.ts      # HTTP layer
tests/                      # integration tests (Vitest + Supertest)
```

## Design decisions

- **App/server split.** `createApp()` builds the app without opening a port, so tests call it in-process with Supertest. This makes them fast and avoids port conflicts.
- **Dependency injection.** The database is passed into `createApp({ db })`. Production uses a file and each test gets a fresh `:memory:` database, so tests are isolated from each other.
- **Layered architecture.** Validation (schema), persistence (repository) and HTTP (routes) are separate. Routes stay a few lines long and SQL lives in one place.
- **Centralized error handling.** Routes throw, and a single middleware decides the status code and response shape.
- **Test-driven development.** Every endpoint was written test-first: write a failing test, implement, then go green.

## Roadmap

- Sorting (by `createdAt`, `priority`)
- Pagination for `GET /tasks`
- Database migrations
- Authentication (users own their tasks)
- Docker image and CI with GitHub Actions
- OpenAPI / Swagger documentation
