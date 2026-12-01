import { z } from "zod";

export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

const title = z.string().trim().min(1).max(200);
const description = z.string().max(2000).nullable();
const priority = z.enum(PRIORITIES);

export const createTaskSchema = z.strictObject({
  title,
  description: description.optional(),
  priority: priority.optional(),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

/** Shape returned by the API (camelCase, real booleans). */
export interface Task {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
}

// A repeated query param (?a=1&a=2) arrives as an array. Check for a single
// string first, so the error says what is actually wrong.
const singleQueryValue = (name: string) =>
  z.string({ error: `${name} must be given only once` });

// Query values arrive as strings too. z.coerce.boolean() would turn "false"
// into true (Boolean("false") === true), so accept only the exact strings.
export const listTasksQuerySchema = z.strictObject({
  completed: singleQueryValue("completed")
    .pipe(z.enum(["true", "false"], { error: 'completed must be "true" or "false"' }))
    .transform((value) => value === "true")
    .optional(),
  priority: singleQueryValue("priority").pipe(priority).optional(),
});
export type ListTasksFilters = z.infer<typeof listTasksQuerySchema>;

// Route params always arrive as strings. Validate the string itself before
// converting: Number() is too lenient ("1e3" → 1000, "0x10" → 16, " 7 " → 7).
// Only plain decimal digits without leading zeros are accepted.
const POSITIVE_INTEGER = /^[1-9]\d*$/;

export const idParamSchema = z.object({
  id: z
    .string()
    .regex(POSITIVE_INTEGER, { error: "id must be a positive integer" })
    .transform(Number)
    // Above this, Number() loses precision and would point at another task.
    .pipe(z.number().max(Number.MAX_SAFE_INTEGER, { error: "id is too large" })),
});

export const updateTaskSchema = z
  .strictObject({
    title,
    description,
    completed: z.boolean(),
    priority,
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one field must be provided",
  });
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
