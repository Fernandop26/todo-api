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

// One message for every way an id can be invalid ("abc", "0", "1.5"...):
// zod's defaults leak internals such as "received NaN".
const INVALID_ID = "id must be a positive integer";

export const idParamSchema = z.object({
  id: z.coerce
    .number({ error: INVALID_ID })
    .int({ error: INVALID_ID })
    .positive({ error: INVALID_ID }),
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
