import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { openDb, type Db } from "../db";
import { listPlaybooks } from "../engine/child";

export function databaseCache<T>(read: (db: Db) => T) {
  const cache = new WeakMap<Db, { version: string; value: T }>();
  return (db: Db): T => {
    if (db.inTransaction) return read(db);
    const version = `${db.pragma("data_version", { simple: true })}:${db
      .prepare<[], number>("SELECT total_changes()")
      .pluck()
      .get()}`;
    const saved = cache.get(db);
    if (saved?.version === version) return saved.value;
    const value = db.transaction(() => read(db))();
    cache.set(db, { version, value });
    return value;
  };
}

let connection: { path: string; identity: string; db: Db } | undefined;

function identity(path: string) {
  const info = statSync(path, { throwIfNoEntry: false });
  return info && `${info.dev}:${info.ino}`;
}

export function deskDb() {
  const filename = process.env.REDAH_DB_PATH ?? ".data/redah.db";
  const path =
    filename === ":memory:"
      ? filename
      : resolve(/*turbopackIgnore: true*/ filename);
  const currentIdentity = path === ":memory:" ? path : identity(path);
  if (connection?.path === path && connection.identity === currentIdentity)
    return connection.db;
  connection?.db.close();
  connection = undefined;
  const db = openDb(path);
  connection = { path, identity: currentIdentity ?? identity(path)!, db };
  return db;
}

let playbooks:
  { key: string; value: ReturnType<typeof listPlaybooks> } | undefined;

export function deskPlaybooks() {
  const root = resolve("src/playbooks");
  const files = [
    resolve("config/playbooks.json"),
    ...readdirSync(root)
      .filter((file) => file.endsWith(".ts"))
      .sort()
      .map((file) => resolve(root, file)),
  ];
  const key = files
    .map((file) => {
      const stat = statSync(file, { bigint: true, throwIfNoEntry: false });
      return `${file}:${stat?.ino}:${stat?.mtimeNs}:${stat?.ctimeNs}`;
    })
    .join("\n");
  if (playbooks?.key === key) return playbooks.value;
  const value = listPlaybooks().catch((error: unknown) => {
    if (playbooks?.value === value) playbooks = undefined;
    throw error;
  });
  playbooks = { key, value };
  return value;
}

const indexed = new WeakSet<Db>();
export function prepareDeskIndexes(db: Db) {
  if (indexed.has(db)) return;
  db.exec(readFileSync(resolve("src/db/migrations/desk-indexes.sql"), "utf8"));
  if (!db.inTransaction) indexed.add(db);
}
