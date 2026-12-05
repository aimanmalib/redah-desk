CREATE INDEX IF NOT EXISTS desk_orders_by_district
  ON orders (json_extract(address, '$.district'))
  WHERE status NOT IN ('delivered', 'failed', 'escalated');

CREATE INDEX IF NOT EXISTS desk_signal_snapshots
  ON signals (source, state, julianday(fetched_at) DESC)
  WHERE raw <> '' AND source IN ('jps', 'jkm');

CREATE INDEX IF NOT EXISTS desk_active_records
  ON disruption_records (julianday(expires_at))
  WHERE status = 'active' AND district IS NOT NULL;

CREATE INDEX IF NOT EXISTS desk_latest_bulletin
  ON signals (julianday(fetched_at) DESC)
  WHERE source = 'bulletin';

CREATE INDEX IF NOT EXISTS desk_open_escalations
  ON escalations (status)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS desk_passed_replans
  ON compile_events (kind, status)
  WHERE kind = 'replan' AND status = 'passed';
