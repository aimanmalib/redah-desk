import { expect, it } from "vitest";
import { openDb } from "../../src/db";
import { assignVisitor, resetTryVisitors } from "../../src/public/visitors";

it("keeps returning visitors on distinct parcels until demo reset", () => {
  const db = openDb(":memory:");
  try {
    expect(resetTryVisitors(db)).toBe(0);
    // Only the order id is relevant to allocation.
    db.exec(
      "DROP TABLE orders; CREATE TABLE orders (id TEXT PRIMARY KEY); INSERT INTO orders VALUES ('a'), ('b')",
    );
    const pool = { orders: ["missing", "a", "b"], max_visitors: 2 };
    expect(assignVisitor(db, "first", { ...pool, orders: [] })).toBeNull();
    expect(assignVisitor(db, "first", pool)).toBe("a");
    expect(assignVisitor(db, "second", pool)).toBe("b");
    expect(assignVisitor(db, "first", pool)).toBe("a");
    expect(assignVisitor(db, "third", pool)).toBeNull();
    expect(resetTryVisitors(db)).toBe(2);
    expect(assignVisitor(db, "third", pool)).toBe("a");
    expect(
      assignVisitor(db, "another", { ...pool, max_visitors: 1 }),
    ).toBeNull();
  } finally {
    db.close();
  }
});
