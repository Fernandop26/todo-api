import type { Db } from "../db.js";
import type {
  CreateTaskInput,
  ListTasksFilters,
  Priority,
  Task,
  UpdateTaskInput,
} from "./task.schema.js";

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

  // A NULL param disables its filter, so one static statement covers every
  // combination. Values are always bound, never concatenated into the SQL.
  const selectFiltered = db.prepare<
    [{ completed: 0 | 1 | null; priority: Priority | null }],
    TaskRow
  >(
    `SELECT * FROM tasks
     WHERE (@completed IS NULL OR completed = @completed)
       AND (@priority IS NULL OR priority = @priority)
     ORDER BY created_at DESC, id DESC`,
  );
  const selectById = db.prepare<[number], TaskRow>("SELECT * FROM tasks WHERE id = ?");

  const updateRow = db.prepare<
    [string, string | null, 0 | 1, Priority, string, number],
    TaskRow
  >(
    `UPDATE tasks
     SET title = ?, description = ?, completed = ?, priority = ?, updated_at = ?
     WHERE id = ?
     RETURNING *`,
  );

  const deleteRow = db.prepare<[number]>("DELETE FROM tasks WHERE id = ?");

  return {
    list(filters: ListTasksFilters = {}): Task[] {
      return selectFiltered
        .all({
          completed: filters.completed === undefined ? null : filters.completed ? 1 : 0,
          priority: filters.priority ?? null,
        })
        .map(toTask);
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

    /** Applies a partial update. Returns undefined if the task does not exist. */
    update(id: number, input: UpdateTaskInput): Task | undefined {
      const current = selectById.get(id);
      if (!current) return undefined;

      const merged = {
        title: input.title ?? current.title,
        description:
          input.description !== undefined ? input.description : current.description,
        completed:
          input.completed !== undefined ? (input.completed ? 1 : 0) : current.completed,
        priority: input.priority ?? current.priority,
      };
      const row = updateRow.get(
        merged.title,
        merged.description,
        merged.completed,
        merged.priority,
        new Date().toISOString(),
        id,
      );
      return toTask(row!);
    },

    /** Returns true if a task was deleted, false if it did not exist. */
    remove(id: number): boolean {
      return deleteRow.run(id).changes > 0;
    },
  };
}

export type TaskRepository = ReturnType<typeof createTaskRepository>;
