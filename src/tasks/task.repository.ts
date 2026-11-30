import type { Db } from "../db.js";
import type { CreateTaskInput, Priority, Task } from "./task.schema.js";

/** Row shape as stored in SQLite (snake_case, 0/1 booleans). */
interface TaskRow {
  id: number;
  title: string;
  description: string | null;
  completed: 0 | 1;
  priority: Priority;
  created_at: string;
  updated_at: string;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    completed: row.completed === 1,
    priority: row.priority,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createTaskRepository(db: Db) {
  const insert = db.prepare<[string, string | null, Priority, string, string], TaskRow>(
    `INSERT INTO tasks (title, description, priority, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     RETURNING *`,
  );

  const selectAll = db.prepare<[], TaskRow>(
    "SELECT * FROM tasks ORDER BY created_at DESC, id DESC",
  );
  const selectById = db.prepare<[number], TaskRow>("SELECT * FROM tasks WHERE id = ?");

  return {
    list(): Task[] {
      return selectAll.all().map(toTask);
    },

    findById(id: number): Task | undefined {
      const row = selectById.get(id);
      return row ? toTask(row) : undefined;
    },

    create(input: CreateTaskInput): Task {
      const now = new Date().toISOString();
      const row = insert.get(
        input.title,
        input.description ?? null,
        input.priority ?? "medium",
        now,
        now,
      );
      return toTask(row!);
    },
  };
}

export type TaskRepository = ReturnType<typeof createTaskRepository>;
