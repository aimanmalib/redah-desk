import { expect, test } from "vitest";
import { openDb } from "../src/db";

test("applies the complete schema in memory with foreign keys off", () => {
  const db = openDb();
  try {
    expect(db.name).toBe(":memory:");
    const tables = db
      .prepare(
        "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name",
      )
      .pluck()
      .all();
    expect(tables).toEqual([
      "audit_entries",
      "compile_events",
      "compile_runs",
      "disruption_records",
      "escalations",
      "messages",
      "orders",
      "playbooks",
      "proposals",
      "signals",
    ]);
    expect(db.pragma("foreign_keys", { simple: true })).toBe(0);
  } finally {
    db.close();
  }
});
