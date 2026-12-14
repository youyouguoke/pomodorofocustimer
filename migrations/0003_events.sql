-- Key events (visit, task_start, task_complete, export, ...) the site's own code posts to /api/_site/events.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  sid TEXT,
  props TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS shipsite_events_created ON shipsite_events (created_at);
CREATE INDEX IF NOT EXISTS shipsite_events_name ON shipsite_events (name);
