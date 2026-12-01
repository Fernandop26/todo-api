import request from "supertest";
import type { Express } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";

let app: Express;

beforeEach(() => {
  app = createApp({ db: createDb(":memory:") });
});

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe("POST /tasks", () => {
  it("creates a task with defaults and returns 201", async () => {
    const res = await request(app).post("/tasks").send({ title: "Buy milk" });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: 1,
      title: "Buy milk",
      description: null,
      completed: false,
      priority: "medium",
      createdAt: expect.stringMatching(ISO_DATE),
      updatedAt: expect.stringMatching(ISO_DATE),
    });
  });

  it("accepts an explicit description and priority", async () => {
    const res = await request(app)
      .post("/tasks")
      .send({ title: "Deploy", description: "Friday!", priority: "high" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ description: "Friday!", priority: "high" });
  });

  it("trims surrounding whitespace from the title", async () => {
    const res = await request(app).post("/tasks").send({ title: "  Walk dog  " });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Walk dog");
  });

  it.each([
    ["missing title", {}],
    ["blank title", { title: "   " }],
    ["title longer than 200 chars", { title: "a".repeat(201) }],
    ["unknown field", { title: "ok", owner: "me" }],
    ["invalid priority", { title: "ok", priority: "urgent" }],
    ["completed on create", { title: "ok", completed: true }],
  ])("rejects %s with 400", async (_case, body) => {
    const res = await request(app).post("/tasks").send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("Validation failed");
  });
});

const createTask = async (body: Record<string, unknown> = { title: "Task" }) =>
  (await request(app).post("/tasks").send(body)).body;

describe("GET /tasks", () => {
  it("returns an empty list when there are no tasks", async () => {
    const res = await request(app).get("/tasks");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns tasks newest first", async () => {
    await createTask({ title: "first" });
    await createTask({ title: "second" });

    const res = await request(app).get("/tasks");

    expect(res.status).toBe(200);
    expect(res.body.map((t: { title: string }) => t.title)).toEqual([
      "second",
      "first",
    ]);
  });

  describe("filters", () => {
    const titles = (res: request.Response) =>
      res.body.map((t: { title: string }) => t.title);

    // Created oldest → newest; "high done" is marked completed.
    beforeEach(async () => {
      await createTask({ title: "low pending", priority: "low" });
      const done = await createTask({ title: "high done", priority: "high" });
      await createTask({ title: "high pending", priority: "high" });
      await request(app).patch(`/tasks/${done.id}`).send({ completed: true });
    });

    it("filters by completed=true", async () => {
      const res = await request(app).get("/tasks?completed=true");

      expect(res.status).toBe(200);
      expect(titles(res)).toEqual(["high done"]);
    });

    it("filters by completed=false", async () => {
      const res = await request(app).get("/tasks?completed=false");

      expect(res.status).toBe(200);
      expect(titles(res)).toEqual(["high pending", "low pending"]);
    });

    it("filters by priority", async () => {
      const res = await request(app).get("/tasks?priority=high");

      expect(res.status).toBe(200);
      expect(titles(res)).toEqual(["high pending", "high done"]);
    });

    it("combines filters", async () => {
      const res = await request(app).get("/tasks?completed=false&priority=high");

      expect(res.status).toBe(200);
      expect(titles(res)).toEqual(["high pending"]);
    });

    it("returns an empty list when nothing matches", async () => {
      const res = await request(app).get("/tasks?completed=true&priority=low");

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });

  describe("invalid filters", () => {
    const validationError = (path: string, message: string) => ({
      error: { message: "Validation failed", details: [{ path, message }] },
    });
    const COMPLETED_MSG = 'completed must be "true" or "false"';
    const PRIORITY_MSG = 'Invalid option: expected one of "low"|"medium"|"high"';

    it.each([
      ["completed=yes", "completed", COMPLETED_MSG],
      ["completed=1", "completed", COMPLETED_MSG],
      ["completed=TRUE", "completed", COMPLETED_MSG],
      ["completed=", "completed", COMPLETED_MSG], // empty is not "no filter"
      ["priority=urgent", "priority", PRIORITY_MSG],
      ["priority=", "priority", PRIORITY_MSG],
      // Repeated params arrive as an array; say so even when the values are valid.
      ["completed=true&completed=true", "completed", "completed must be given only once"],
      ["priority=high&priority=low", "priority", "priority must be given only once"],
      ["prioridad=high", "prioridad", "Unrecognized key"], // typo is not ignored
    ])("responds 400 for ?%s", async (query, path, message) => {
      const res = await request(app).get(`/tasks?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toEqual(validationError(path, message));
    });
  });
});

describe("GET /tasks/:id", () => {
  it("returns the task", async () => {
    const created = await createTask({ title: "Read" });

    const res = await request(app).get(`/tasks/${created.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(created);
  });

  it("responds 404 when the task does not exist", async () => {
    const res = await request(app).get("/tasks/999");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: "Task 999 not found" } });
  });
});

describe("PATCH /tasks/:id", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("updates only the given fields", async () => {
    const created = await createTask({ title: "Old", description: "keep me" });

    const res = await request(app)
      .patch(`/tasks/${created.id}`)
      .send({ title: "  New  " });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: created.id,
      title: "New",
      description: "keep me",
      completed: false,
      priority: "medium",
    });
  });

  it("marks a task as completed and changes its priority", async () => {
    const created = await createTask();

    const res = await request(app)
      .patch(`/tasks/${created.id}`)
      .send({ completed: true, priority: "low" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ completed: true, priority: "low" });
  });

  it("clears the description when set to null", async () => {
    const created = await createTask({ title: "T", description: "temp" });

    const res = await request(app)
      .patch(`/tasks/${created.id}`)
      .send({ description: null });

    expect(res.body.description).toBeNull();
  });

  it("bumps updatedAt but keeps createdAt", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T10:00:00.000Z"));
    const created = await createTask();

    vi.setSystemTime(new Date("2026-01-02T10:00:00.000Z"));
    const res = await request(app)
      .patch(`/tasks/${created.id}`)
      .send({ completed: true });

    expect(res.body.createdAt).toBe("2026-01-01T10:00:00.000Z");
    expect(res.body.updatedAt).toBe("2026-01-02T10:00:00.000Z");
  });

  it("persists the changes", async () => {
    const created = await createTask();
    await request(app).patch(`/tasks/${created.id}`).send({ completed: true });

    const res = await request(app).get(`/tasks/${created.id}`);

    expect(res.body.completed).toBe(true);
  });

  it.each([
    ["empty body", {}],
    ["blank title", { title: " " }],
    ["non-boolean completed", { completed: "yes" }],
    ["invalid priority", { priority: "urgent" }],
    ["unknown field", { owner: "me" }],
  ])("rejects %s with 400", async (_case, body) => {
    const created = await createTask();

    const res = await request(app).patch(`/tasks/${created.id}`).send(body);

    expect(res.status).toBe(400);
  });

  it("responds 404 when the task does not exist", async () => {
    const res = await request(app).patch("/tasks/999").send({ completed: true });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: "Task 999 not found" } });
  });
});

describe("DELETE /tasks/:id", () => {
  it("deletes the task and responds 204 with no body", async () => {
    const created = await createTask();

    const res = await request(app).delete(`/tasks/${created.id}`);

    expect(res.status).toBe(204);
    expect(res.text).toBe("");
    expect((await request(app).get(`/tasks/${created.id}`)).status).toBe(404);
  });

  it("only deletes the requested task", async () => {
    const keep = await createTask({ title: "keep" });
    const drop = await createTask({ title: "drop" });

    await request(app).delete(`/tasks/${drop.id}`);

    const res = await request(app).get("/tasks");
    expect(res.body).toEqual([keep]);
  });

  it("responds 404 when the task does not exist", async () => {
    const res = await request(app).delete("/tasks/999");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: "Task 999 not found" } });
  });
});

// GET, PATCH and DELETE share idParamSchema; test all three so a regression
// in any one of them is caught.
describe.each([
  ["GET", (id: string) => request(app).get(`/tasks/${id}`)],
  ["PATCH", (id: string) => request(app).patch(`/tasks/${id}`).send({ completed: true })],
  ["DELETE", (id: string) => request(app).delete(`/tasks/${id}`)],
])("%s /tasks/:id with an invalid id", (_method, send) => {
  const validationError = (message: string) => ({
    error: { message: "Validation failed", details: [{ path: "id", message }] },
  });

  it.each([
    ["abc"],
    ["0"],
    ["-1"],
    ["1.5"],
    ["007"], // leading zeros: one canonical form per id
    ["1e3"], // Number() would read it as 1000
    ["0x10"], // Number() would read it as 16
    ["%207%20"], // " 7 ": Number() would trim it to 7
  ])("responds 400 for %s", async (id) => {
    const res = await send(id);

    expect(res.status).toBe(400);
    expect(res.body).toEqual(validationError("id must be a positive integer"));
  });

  it.each([
    ["9007199254740992"], // Number.MAX_SAFE_INTEGER + 1
    ["99999999999999999999"],
  ])("responds 400 with a specific message for too large id %s", async (id) => {
    const res = await send(id);

    expect(res.status).toBe(400);
    expect(res.body).toEqual(validationError("id is too large"));
  });
});

// zod reports all unknown keys in one issue with an empty path. Each key gets
// its own detail with a real path, so a client can tell which one to remove.
describe("unknown keys", () => {
  const unknownKeys = (...keys: string[]) => ({
    error: {
      message: "Validation failed",
      details: keys.map((key) => ({ path: key, message: "Unrecognized key" })),
    },
  });

  it("names each unknown field in a POST body", async () => {
    const res = await request(app)
      .post("/tasks")
      .send({ title: "ok", owner: "me", tags: [] });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(unknownKeys("owner", "tags"));
  });

  it("names the unknown field in a PATCH body", async () => {
    const created = await createTask();

    // A valid field too, so only the unknown key is reported (a body with only
    // unknown keys also fails the "at least one field" rule).
    const res = await request(app)
      .patch(`/tasks/${created.id}`)
      .send({ completed: true, owner: "me" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(unknownKeys("owner"));
  });

  it("also reports the missing-field rule when a PATCH body has only unknown keys", async () => {
    const created = await createTask();

    const res = await request(app).patch(`/tasks/${created.id}`).send({ owner: "me" });

    // Both are true: "owner" is unknown, and no valid field was provided.
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { path: "owner", message: "Unrecognized key" },
      { path: "", message: "At least one field must be provided" },
    ]);
  });

  it("names each unknown query parameter in GET /tasks", async () => {
    const res = await request(app).get("/tasks?prioridad=high&_=123");

    expect(res.status).toBe(400);
    expect(res.body).toEqual(unknownKeys("prioridad", "_"));
  });
});
