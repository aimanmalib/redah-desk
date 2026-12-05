import { openDb } from "../src/db";
import { defaultSeed, seedOrders } from "../src/orders/seed";

function main(): void {
  const [value, ...extra] = process.argv.slice(2);
  const seed = value === undefined ? defaultSeed : Number(value);
  if (
    extra.length ||
    value?.trim() === "" ||
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed >= 2 ** 32
  ) {
    console.error("Usage: npm run seed -- [unsigned 32-bit seed]");
    process.exitCode = 1;
    return;
  }
  const db = openDb();
  try {
    const orders = seedOrders(db, seed);
    const sellers = new Set(orders.map(({ seller_id }) => seller_id));
    console.log(
      `Seeded ${orders.length} orders from ${sellers.size} sellers (seed ${seed}).`,
    );
  } finally {
    db.close();
  }
}

main();
