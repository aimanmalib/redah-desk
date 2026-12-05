import { expect, it, vi } from "vitest";
import { openDb } from "../../src/db";
import { resetDemoData, checkDemoState } from "../../src/compiler/demo-state";
import { seedOrders } from "../../src/orders/seed";

it("restores the recorded desk and clears session data", async () => {
  const db = openDb(":memory:");
  vi.stubEnv("REDAH_OFFLINE", "1");
  try {
    seedOrders(db);
    db.exec(`
      INSERT INTO messages (id, order_id, direction, locale, at)
        SELECT 'reply', id, 'in', buyer_lang, created_at FROM orders LIMIT 1;
      INSERT INTO escalations (id, order_id, created_at, reason)
        SELECT 'escalation', id, created_at, 'test' FROM orders LIMIT 1;
      INSERT INTO signals (id, source, fetched_at, raw)
        VALUES ('bulletin', 'bulletin', '2026-11-17', 'Session bulletin');
      INSERT INTO disruption_records
        (id, type, level, source_refs, confidence, starts_at, expires_at, summary_ms, summary_en, created_by)
        VALUES ('note', 'other', 'watch', '["bulletin"]', 1, '2026-11-17', '2026-11-18', '', '', 'test');
      INSERT INTO compile_runs (id, playbook_id, record_type, status, started_at)
        VALUES ('compile', 'road-closure', 'road_closure', 'green', '2026-11-17');
      INSERT INTO compile_events VALUES ('compile', 0, 0, 'tests', 'test', 'passed');
    `);
    await resetDemoData(db);
    expect(
      db
        .prepare(
          `
        SELECT id FROM messages WHERE id = 'reply'
        UNION ALL SELECT id FROM escalations WHERE id = 'escalation'
        UNION ALL SELECT id FROM signals WHERE id = 'bulletin'
        UNION ALL SELECT id FROM disruption_records WHERE id = 'note'
        UNION ALL SELECT id FROM compile_runs
        UNION ALL SELECT run_id AS id FROM compile_events
      `,
        )
        .all(),
    ).toEqual([]);
    const baseline = checkDemoState(db);
    expect(baseline).toMatchObject({
      dangerDistricts: 2,
      redirected: 0,
      escalated: 0,
    });
    expect(baseline.asked).toBeGreaterThan(0);
    expect(baseline.held).toBeGreaterThan(0);
  } finally {
    db.close();
    vi.unstubAllEnvs();
  }
}, 30_000);
