import { join } from "node:path";
import type { Db } from "../db";
import type { DisruptionRecord, Order } from "../lib/types";

type OrderChanges = Partial<
  Pick<Order, "status" | "promise_date" | "address" | "pickup_point_id">
>;

export interface EngineQueries {
  affectedOrders: (db: Db, districts: string[]) => Order[];
  orderById: (db: Db, id: string) => Order | null | undefined;
  updateOrder: (db: Db, id: string, changes: OrderChanges) => unknown;
  activeRecordsByDistrict: (
    db: Db,
    now: Date,
  ) => Map<string, DisruptionRecord[]>;
}

export async function loadQueries(): Promise<EngineQueries> {
  const orders = join(process.cwd(), "src", "orders", "queries.ts");
  const signals = join(process.cwd(), "src", "signals", "store.ts");
  const [orderQueries, signalQueries] = await Promise.all([
    import(orders),
    import(signals),
  ]);
  return {
    ...orderQueries,
    activeRecordsByDistrict: signalQueries.activeRecordsByDistrict,
  };
}
