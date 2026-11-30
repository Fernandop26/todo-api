import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createDb } from "../src/db.js";

describe("createDb", () => {
  it("creates the tasks table with the expected columns", () => {
    const db = createDb(":memory:");

    const columns = db
      .prepare("SELECT name FROM pragma_table_info('tasks')")
      .all()
      .map((row) => (row as { name: string }).name);

    expect(columns).toEqual([
      "id",
      "title",
      "description",
      "completed",
      "priority",
      "created_at",
      "updated_at",
    ]);
  });

  it("reopening an existing database file keeps its data", () => {
    const dir = mkdtempSync(join(tmpdir(), "todo-db-"));
    const file = join(dir, "test.db");
    try {
      const first = createDb(file);
      first
        .prepare(
          "INSERT INTO tasks (title, created_at, updated_at) VALUES (?, ?, ?)",
        )
        .run("persisted", "2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
      first.close();

      const second = createDb(file);
      const count = second.prepare("SELECT COUNT(*) AS n FROM tasks").get() as {
        n: number;
      };
      second.close();

      expect(count.n).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
