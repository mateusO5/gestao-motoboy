CREATE TABLE IF NOT EXISTS admins (
  id CHAR(36) NOT NULL PRIMARY KEY,
  login VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  admin_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_admin_sessions_admin
    FOREIGN KEY (admin_id) REFERENCES admins(id),
  INDEX idx_admin_sessions_admin (admin_id, expires_at),
  INDEX idx_admin_sessions_expiration (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS deliverers (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_deliverers_active_name (active, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS routes (
  id VARCHAR(80) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  value_cents INT UNSIGNED NOT NULL,
  priority_order TINYINT UNSIGNED NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  INDEX idx_routes_priority (priority_order, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS trips (
  id CHAR(36) NOT NULL PRIMARY KEY,
  deliverer_id CHAR(36) NOT NULL,
  registered_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_trips_deliverer
    FOREIGN KEY (deliverer_id) REFERENCES deliverers(id),
  INDEX idx_trips_registered_at (registered_at),
  INDEX idx_trips_deliverer_registered_at (deliverer_id, registered_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS trip_routes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  trip_id CHAR(36) NOT NULL,
  route_id VARCHAR(80) NOT NULL,
  route_name VARCHAR(120) NOT NULL,
  value_cents INT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_trip_routes_trip
    FOREIGN KEY (trip_id) REFERENCES trips(id),
  CONSTRAINT fk_trip_routes_route
    FOREIGN KEY (route_id) REFERENCES routes(id),
  UNIQUE KEY uq_trip_routes_trip_route (trip_id, route_id),
  INDEX idx_trip_routes_trip (trip_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS daily_allowances (
  id CHAR(36) NOT NULL PRIMARY KEY,
  deliverer_id CHAR(36) NOT NULL,
  business_date DATE NOT NULL,
  value_cents INT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_daily_allowances_deliverer
    FOREIGN KEY (deliverer_id) REFERENCES deliverers(id),
  UNIQUE KEY uq_daily_allowances_deliverer_date (deliverer_id, business_date),
  INDEX idx_daily_allowances_date (business_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS deliverer_drafts (
  deliverer_id CHAR(36) NOT NULL PRIMARY KEY,
  route_ids JSON NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_deliverer_drafts_deliverer
    FOREIGN KEY (deliverer_id) REFERENCES deliverers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
