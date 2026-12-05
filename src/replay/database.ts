import type { Db } from "../db";
import type { DisruptionRecord } from "../lib/types";
import { upsertRecords } from "../signals/store";

export function replaceRecords(db: Db, records: DisruptionRecord[]) {
  db.transaction(() => {
    db.exec("DELETE FROM disruption_records");
    upsertRecords(db, records);
  })();
}
