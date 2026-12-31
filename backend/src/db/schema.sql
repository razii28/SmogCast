PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS locations (
  location_id INTEGER PRIMARY KEY AUTOINCREMENT,
  city TEXT NOT NULL DEFAULT 'Lahore',
  zone_name TEXT NOT NULL UNIQUE,
  sub_label TEXT NOT NULL DEFAULT 'Lahore · Open-Meteo',
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  source TEXT NOT NULL DEFAULT 'Open-Meteo + EPA',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Degraded', 'Offline')),
  last_sync_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  user_id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  primary_location_id INTEGER,
  created_at TEXT NOT NULL,
  FOREIGN KEY (primary_location_id) REFERENCES locations(location_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS saved_locations (
  saved_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  location_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
  created_at TEXT NOT NULL,
  UNIQUE (user_id, location_id),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS air_quality_readings (
  reading_id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_id INTEGER NOT NULL,
  aqi INTEGER NOT NULL,
  pm25 REAL NOT NULL,
  pm10 REAL NOT NULL,
  temperature REAL NOT NULL,
  humidity INTEGER NOT NULL,
  recorded_at TEXT NOT NULL,
  FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS forecasts (
  forecast_id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  model_version TEXT NOT NULL DEFAULT 'XGBoost v2.1',
  horizon_hours INTEGER NOT NULL DEFAULT 24 CHECK (horizon_hours IN (24, 48)),
  target_ts TEXT NOT NULL,
  predicted_aqi INTEGER NOT NULL,
  actual_aqi INTEGER,
  outdoor_window TEXT NOT NULL DEFAULT '13:00–16:00 PKT',
  notes TEXT NOT NULL DEFAULT '',
  is_archived INTEGER NOT NULL DEFAULT 1 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL,
  FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS alert_preferences (
  pref_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  threshold_aqi INTEGER NOT NULL DEFAULT 150 CHECK (threshold_aqi >= 50 AND threshold_aqi <= 500),
  sensitivity_profile TEXT NOT NULL DEFAULT 'Sensitive / Asthma'
    CHECK (sensitivity_profile IN ('Standard Adult', 'Sensitive / Asthma', 'Outdoor Runner / Cyclist')),
  spike_warning_enabled INTEGER NOT NULL DEFAULT 1 CHECK (spike_warning_enabled IN (0, 1)),
  commute_brief_enabled INTEGER NOT NULL DEFAULT 1 CHECK (commute_brief_enabled IN (0, 1)),
  weekly_digest_enabled INTEGER NOT NULL DEFAULT 0 CHECK (weekly_digest_enabled IN (0, 1)),
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  notif_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  location_id INTEGER,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'Sensitive'
    CHECK (severity IN ('Good', 'Moderate', 'Sensitive', 'Unhealthy', 'Very Unhealthy')),
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS pipeline_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  queue_depth INTEGER NOT NULL DEFAULT 0,
  active_readers INTEGER NOT NULL DEFAULT 0,
  model_name TEXT NOT NULL DEFAULT 'XGBoost Regressor',
  rmse REAL,
  mae REAL,
  r2_score REAL,
  status TEXT NOT NULL DEFAULT 'Healthy',
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_readings_location_time ON air_quality_readings(location_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_locations_user ON saved_locations(user_id);
CREATE INDEX IF NOT EXISTS idx_forecasts_user ON forecasts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
