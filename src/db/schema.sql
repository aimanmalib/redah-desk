CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  buyer_id TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  buyer_lang TEXT NOT NULL,
  buyer_phone_masked TEXT NOT NULL,
  address TEXT NOT NULL,
  hub_id TEXT NOT NULL,
  items_summary TEXT NOT NULL,
  value_rm REAL NOT NULL,
  cod INTEGER NOT NULL,
  status TEXT NOT NULL,
  promise_date TEXT NOT NULL,
  dispatched_at TEXT,
  created_at TEXT NOT NULL,
  pickup_point_id TEXT
);

CREATE TABLE IF NOT EXISTS signals (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  source_url TEXT,
  state TEXT,
  fetched_at TEXT NOT NULL,
  reading_at TEXT,
  raw TEXT NOT NULL,
  stale INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS disruption_records (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  level TEXT NOT NULL,
  state TEXT,
  district TEXT,
  source_refs TEXT NOT NULL,
  confidence REAL NOT NULL,
  starts_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  summary_ms TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  created_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  quote TEXT,
  review_reason TEXT,
  evidence TEXT,
  confirmed_by TEXT
);

CREATE INDEX IF NOT EXISTS records_by_district ON disruption_records (district, status, expires_at);

CREATE TABLE IF NOT EXISTS playbooks (
  id TEXT NOT NULL,
  version INTEGER NOT NULL,
  disruption_types TEXT NOT NULL DEFAULT '[]',
  citations TEXT NOT NULL DEFAULT '[]',
  description_ms TEXT,
  description_en TEXT,
  enabled INTEGER NOT NULL DEFAULT 0,
  priority INTEGER NOT NULL DEFAULT 0,
  approved_by TEXT,
  approved_at TEXT,
  PRIMARY KEY (id, version)
);

CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  disruption_ids TEXT NOT NULL,
  action TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  reason_ms TEXT NOT NULL,
  reason_en TEXT NOT NULL,
  promise_date TEXT,
  needs_buyer_reply INTEGER NOT NULL DEFAULT 0,
  playbook_id TEXT NOT NULL,
  playbook_version INTEGER NOT NULL,
  status TEXT,
  level TEXT,
  pickup_point_id TEXT,
  new_address TEXT,
  message_template_id TEXT,
  at TEXT NOT NULL,
  input_hash TEXT
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  direction TEXT NOT NULL,
  locale TEXT NOT NULL,
  at TEXT NOT NULL,
  template_id TEXT,
  template_vars TEXT,
  text TEXT,
  intent TEXT,
  place TEXT,
  evacuation_centre INTEGER,
  district TEXT,
  classifier_reason TEXT,
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'voice', 'call')),
  audio_path TEXT,
  transcript TEXT
);

CREATE INDEX IF NOT EXISTS messages_by_order ON messages (order_id, at);

CREATE TABLE IF NOT EXISTS audit_entries (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES orders(id),
  disruption_ids TEXT NOT NULL,
  order_before TEXT NOT NULL,
  playbook_id TEXT NOT NULL,
  playbook_version INTEGER NOT NULL,
  proposal TEXT NOT NULL,
  guard_result TEXT NOT NULL,
  action_taken TEXT NOT NULL,
  actor TEXT NOT NULL,
  message_id TEXT REFERENCES messages(id),
  input_hash TEXT
);

CREATE INDEX IF NOT EXISTS audit_by_order ON audit_entries (order_id);

CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  created_at TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  resolved_at TEXT,
  resolved_by TEXT,
  resolution TEXT,
  note TEXT
);

CREATE TABLE IF NOT EXISTS compile_runs (
  id TEXT PRIMARY KEY,
  playbook_id TEXT NOT NULL,
  record_type TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  elapsed_ms INTEGER,
  tests_passed INTEGER,
  tests_total INTEGER,
  files_changed TEXT NOT NULL DEFAULT '[]',
  error TEXT,
  replanned_order_ids TEXT NOT NULL DEFAULT '[]',
  replanned_count INTEGER NOT NULL DEFAULT 0,
  promise_moved_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS compile_events (
  run_id TEXT NOT NULL REFERENCES compile_runs(id),
  sequence INTEGER NOT NULL,
  elapsed_ms INTEGER NOT NULL,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (run_id, sequence)
);
