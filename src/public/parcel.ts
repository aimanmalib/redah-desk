import { openDb } from "../db";
import { threadFor } from "../chat/thread";
import { readDesk } from "../desk/live";
import { now } from "../lib/clock";
import { orderById } from "../orders/queries";
import { activeRecordsByDistrict } from "../signals/store";
import type { PublicConfig } from "./config";
import { assignVisitor } from "./visitors";

export async function visitorParcel(visitor: string, settings: PublicConfig) {
  if (!settings.orders.length) return null;

  const db = openDb();
  try {
    const id = assignVisitor(db, visitor, settings);
    const order = id ? orderById(db, id) : null;
    if (!order) return null;

    const records = activeRecordsByDistrict(db, now()).get(
      order.address.district,
    );
    const record = records?.find(({ state }) => state === order.address.state);
    const hasReply = threadFor(db, order.id).some(
      ({ direction }) => direction === "in",
    );
    const rows = hasReply
      ? (await readDesk(db, undefined, undefined, order.id)).orders
      : [];
    return { order, record, rows };
  } finally {
    db.close();
  }
}
