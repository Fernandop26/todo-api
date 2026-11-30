import { Router } from "express";
import type { TaskRepository } from "./task.repository.js";
import { createTaskSchema } from "./task.schema.js";

export function createTaskRouter(repo: TaskRepository): Router {
  const router = Router();

  router.post("/", (req, res) => {
    const input = createTaskSchema.parse(req.body);
    res.status(201).json(repo.create(input));
  });

  return router;
}
