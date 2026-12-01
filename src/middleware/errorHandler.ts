import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { NotFoundError } from "../errors.js";

/** Catch-all for requests that matched no route. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { message: "Route not found" } });
};

/** Translates thrown errors into uniform JSON responses. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        message: "Validation failed",
        details: err.issues.flatMap((issue) =>
          // zod groups every unknown key into one issue with the object's
          // path (empty at the top level). Split it so each key is named.
          // The message is replaced on purpose: zod's lists all keys at once.
          // A custom strictObject error message would be overridden here too.
          issue.code === "unrecognized_keys"
            ? issue.keys.map((key) => ({
                path: [...issue.path, key].join("."),
                message: "Unrecognized key",
              }))
            : [{ path: issue.path.join("."), message: issue.message }],
        ),
      },
    });
    return;
  }

  if (err instanceof NotFoundError) {
    res.status(404).json({ error: { message: err.message } });
    return;
  }

  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: { message: "Malformed JSON body" } });
    return;
  }

  // Unexpected error: log details server-side, never leak them to the client.
  console.error(err);
  res.status(500).json({ error: { message: "Internal server error" } });
};
