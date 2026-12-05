import { openDb } from "../db";
import { now } from "../lib/clock";
import { orderById } from "../orders/queries";
import { activeRecordsByDistrict } from "../signals/store";
import type { PublicConfig } from "./config";
import { assignVisitor } from "./visitors";

export function visitorParcel(visitor: string, settings: PublicConfig) {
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
    return { order, record };
  } finally {
    db.close();
  }
}
