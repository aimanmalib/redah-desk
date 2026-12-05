import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { databaseCache } from "../../src/desk/cache";
import { orderPage } from "../../src/desk/table";
import { expect, it, vi } from "vitest";
import { openDb } from "../../src/db";
import { boardHeadline, filterOrders } from "../../src/desk/board";
import { floorLanes } from "../../src/desk/floor";
import { readDesk } from "../../src/desk/live";
import { deskView, followTarget } from "../../src/desk/view";
import { runLoop } from "../../src/engine/loop";
import { seedOrders } from "../../src/orders/seed";
import { pollSignals } from "../../src/signals/poll";

it("builds the desk view models for the seeded 2,000-order book in under 300 ms on the second read", async () => {
  vi.stubEnv("REDAH_OFFLINE", "1");
  const db = openDb(":memory:");
  try {
    expect(seedOrders(db)).toHaveLength(2_000);
    await pollSignals(db);
    await runLoop(db);
    const first = await readDesk(db);
    expect(first.orders.length).toBeGreaterThan(50);

    const started = performance.now();
    const snapshot = await readDesk(db);
    const view = deskView(snapshot);
    const headline = boardHeadline(view.board, view.orders);
    const floor = floorLanes(view.orders, view.sources);
    const filtered = filterOrders(view.orders, {});
    const target = followTarget(snapshot, {});
    const page = orderPage(view.orders, {}, []);
    expect(performance.now() - started).toBeLessThan(300);
    expect(headline.orders).toBeGreaterThan(0);
    expect(floor.lanes.flatMap(({ ids }) => ids)).not.toHaveLength(0);
    expect(filtered).not.toHaveLength(0);
    expect(target.row).toBeDefined();
    expect(page.rows).toHaveLength(50);
    expect(page.rows.filter(({ mobileHidden }) => !mobileHidden)).toHaveLength(
      20,
    );
    const next = orderPage(view.orders, { ordersPage: page.next }, []);
    expect(next.rows.map(({ id }) => id)).toEqual(
      filtered.slice(0, 100).map(({ order }) => order.id),
    );
    expect(next.rows.filter(({ mobileHidden }) => !mobileHidden)).toHaveLength(
      40,
    );
    expect(JSON.stringify(page)).not.toContain("buyer_phone_masked");
  } finally {
    db.close();
    vi.unstubAllEnvs();
  }
});

it("invalidates cached data after local changes and commits from another connection", () => {
  const directory = mkdtempSync(join(tmpdir(), "redah-desk-"));
  const path = join(directory, "desk.db");
  const db = openDb(path);
  const writer = openDb(path);
  try {
    const count = databaseCache((reader) =>
      reader.prepare<[], number>("SELECT count(*) FROM orders").pluck().get(),
    );
    expect(count(db)).toBe(0);
    seedOrders(db);
    expect(count(db)).toBe(2_000);

    writer.prepare("DELETE FROM orders").run();
    expect(count(db)).toBe(0);
  } finally {
    writer.close();
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
