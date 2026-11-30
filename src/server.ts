import { createApp } from "./app.js";
import { createDb } from "./db.js";

const port = Number(process.env.PORT) || 3000;
const dbPath = process.env.DB_PATH ?? "todo.db";

const db = createDb(dbPath);

createApp({ db }).listen(port, () => {
  console.log(`Server listening on http://localhost:${port} (db: ${dbPath})`);
});
