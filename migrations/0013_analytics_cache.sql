CREATE TABLE analytics_cache (
  property_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  PRIMARY KEY (property_id, period_key)
);
