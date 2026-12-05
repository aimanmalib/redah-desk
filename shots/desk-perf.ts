import { readFileSync } from "node:fs";
import { openDb } from "../src/db";
import { deskPlaybooks } from "../src/desk/cache";
import { now } from "../src/lib/clock";
import { decisionRows, readDesk } from "../src/desk/live";
import { boardHeadline, filterOrders } from "../src/desk/board";
import { deskView, followTarget } from "../src/desk/view";
import { orderPage } from "../src/desk/table";
import { noteData } from "../src/desk/note";
import { floorLanes } from "../src/desk/floor";
import { activeRecordsByDistrict, latestSignals } from "../src/signals/store";

async function time<T>(name: string, read: () => T) {
  const start = performance.now();
  const value = await read();
  console.log(`${name}: ${(performance.now() - start).toFixed(1)} ms`);
  return value;
}

async function main() {
  const db = openDb();
  try {
    const playbooks = await time("deskPlaybooks (first)", deskPlaybooks);
    await time("deskPlaybooks (second)", deskPlaybooks);
    const snapshot = await time("readDesk (first)", () =>
      readDesk(db, undefined, undefined, undefined, playbooks),
    );
    await time("readDesk (second)", () =>
      readDesk(db, undefined, undefined, undefined, playbooks),
    );
    const active = await time("activeRecordsByDistrict", () =>
      activeRecordsByDistrict(db, snapshot.at),
    );
    await time("decisionRows", () => decisionRows(db, active, []));
    await time("latestSignals", () => latestSignals(db, now()));
    const view = await time("deskView", () => deskView(snapshot));
    await time("boardHeadline", () => boardHeadline(view.board, view.orders));
    const target = await time("followTarget", () => followTarget(snapshot, {}));
    const row = target.row;
    if (row) await time("noteData", () => noteData(row, (key) => key));
    await time("floorLanes", () => floorLanes(view.orders, view.sources));
    await time("filterOrders", () => filterOrders(view.orders, {}));
    const page = await time("orderPage", () => orderPage(view.orders, {}, []));
    console.log(
      `${page.rows.length} table rows, ${Buffer.byteLength(JSON.stringify(page))} JSON bytes with filter options`,
    );
    console.log(
      `${snapshot.orders.length} decision rows, ${Buffer.byteLength(JSON.stringify(snapshot.orders))} JSON bytes`,
    );
    for (const path of process.argv.slice(2)) {
      const html = readFileSync(path, "utf8");
      const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
      console.log(path, {
        bytes: Buffer.byteLength(html),
        scriptBytes: scripts.reduce(
          (total, [, body]) => total + Buffer.byteLength(body),
          0,
        ),
        serializedOrderPhones: (html.match(/buyer_phone_masked/g) ?? []).length,
      });
    }
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
