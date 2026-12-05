import { openDb } from "../../src/db";
import { decideOrder } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import { upsertRecords } from "../../src/signals/store";
import { at, order, record } from "../engine/fixtures";

export const id = "call-order";
export const buyer = "Private Fixture Buyer";

export async function callFixture() {
  setNow(at);
  const db = openDb(":memory:");
  db.prepare(
    `INSERT INTO orders (
       id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked,
       address, hub_id, items_summary, value_rm, cod, status, promise_date,
       dispatched_at, created_at
     ) VALUES (
       @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked,
       @address, @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date,
       @dispatched_at, @created_at
     )`,
  ).run({
    ...order,
    id,
    buyer_name: buyer,
    address: JSON.stringify(order.address),
    cod: Number(order.cod),
  });
  upsertRecords(db, [{ ...record, level: "warning" }]);
  await decideOrder(db, id);
  return db;
}
