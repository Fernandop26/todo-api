import express, { type Express } from "express";
import type { Db } from "./db.js";

export interface AppDeps {
  db: Db;
}

export function createApp(_deps: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  return app;
}
