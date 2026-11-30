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

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
