import request from "supertest";
import type { Express } from "express";
import { beforeEach, describe, expect, it } from "vitest";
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
