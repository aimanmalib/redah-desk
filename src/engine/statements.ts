import type { Statement } from "better-sqlite3";
import type { Db } from "../db";

const statementsByDatabase = new WeakMap<
  Db,
  Map<string, Statement<unknown[]>>
>();

export function statement(db: Db, sql: string): Statement<unknown[]> {
  let statements = statementsByDatabase.get(db);
  if (!statements) {
    statements = new Map();
    statementsByDatabase.set(db, statements);
  }
  const cached = statements.get(sql);
  if (cached) return cached;
  const prepared = db.prepare(sql);
  statements.set(sql, prepared);
  return prepared;
}
