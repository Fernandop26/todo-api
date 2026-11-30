import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createDb } from "../src/db.js";

const app = () => createApp({ db: createDb(":memory:") });

describe("error handling", () => {
  it("responds 404 with a JSON error for unknown routes", async () => {
    const res = await request(app()).get("/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: "Route not found" } });
  });

  it("responds 400 with a JSON error for malformed JSON bodies", async () => {
    const res = await request(app())
      .post("/health")
      .set("Content-Type", "application/json")
      .send("{ not valid json");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: "Malformed JSON body" } });
  });
});
