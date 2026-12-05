import Database from "better-sqlite3";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type Db = Database.Database;

export function openDb(
  filename = process.env.REDAH_DB_PATH ??
    join(process.cwd(), ".data", "redah.db"),
): Db {
  if (filename !== ":memory:")
    mkdirSync(dirname(filename), { recursive: true });
  const schema = readFileSync(
    join(process.cwd(), "src", "db", "schema.sql"),
    "utf8",
  );
  const db = new Database(filename);
  try {
    db.pragma("foreign_keys = OFF");
    db.exec(schema);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
