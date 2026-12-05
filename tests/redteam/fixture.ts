import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { vi } from "vitest";
import { openDb } from "../../src/db";
import type { Db } from "../../src/db";
import type { Order } from "../../src/lib/types";
import { order } from "../engine/fixtures";

export function addOrder(db: Db, entry: Order = order) {
  db.prepare(
    `
    INSERT INTO orders (
      id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked,
      address, hub_id, items_summary, value_rm, cod, status, promise_date,
      dispatched_at, created_at
    ) VALUES (
      @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked,
      @address, @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date,
      @dispatched_at, @created_at
    )
  `,
  ).run({
    ...entry,
    address: JSON.stringify(entry.address),
    cod: Number(entry.cod),
  });
}

export function jsonRequest(path: string, body: object, headers?: HeadersInit) {
  return new Request(new URL(path, "http://localhost"), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

export function routeDb() {
  const root = mkdtempSync(join(tmpdir(), "redah-redteam-"));
  const path = join(root, "app.sqlite");
  vi.stubEnv("REDAH_DB_PATH", path);
  const db = openDb(path);
  return {
    db,
    close() {
      db.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}
