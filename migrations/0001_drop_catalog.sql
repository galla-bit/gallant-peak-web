CREATE TABLE IF NOT EXISTS catalog_drafts (
  id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS catalog_releases (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  published_at TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  source_revision INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS catalog_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL,
  drop_id TEXT,
  actor TEXT NOT NULL,
  revision INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
