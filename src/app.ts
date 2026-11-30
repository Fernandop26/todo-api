import express, { type Express } from "express";
import type { Db } from "./db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createTaskRepository } from "./tasks/task.repository.js";
import { createTaskRouter } from "./tasks/task.routes.js";

export interface AppDeps {
  db: Db;
}

export function createApp({ db }: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/tasks", createTaskRouter(createTaskRepository(db)));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
