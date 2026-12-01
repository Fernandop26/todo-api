import { Router } from "express";
import { NotFoundError } from "../errors.js";
import type { TaskRepository } from "./task.repository.js";
import {
  createTaskSchema,
  idParamSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from "./task.schema.js";

export function createTaskRouter(repo: TaskRepository): Router {
  const router = Router();

  router.get("/", (req, res) => {
    const filters = listTasksQuerySchema.parse(req.query);
    res.json(repo.list(filters));
  });

  router.get("/:id", (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const task = repo.findById(id);
    if (!task) throw new NotFoundError(`Task ${id} not found`);
    res.json(task);
  });

  router.post("/", (req, res) => {
    const input = createTaskSchema.parse(req.body);
    res.status(201).json(repo.create(input));
  });

  router.patch("/:id", (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const input = updateTaskSchema.parse(req.body);
    const task = repo.update(id, input);
    if (!task) throw new NotFoundError(`Task ${id} not found`);
    res.json(task);
  });

  router.delete("/:id", (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    if (!repo.remove(id)) throw new NotFoundError(`Task ${id} not found`);
    res.status(204).end();
  });

  return router;
}
