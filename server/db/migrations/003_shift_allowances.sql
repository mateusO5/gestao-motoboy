ALTER TABLE trips
  ADD COLUMN shift ENUM('afternoon', 'night') NULL AFTER registered_at,
  ADD INDEX idx_trips_shift_registered_at (shift, registered_at);

ALTER TABLE daily_allowances
  DROP INDEX uq_daily_allowances_deliverer_date,
  ADD COLUMN shift ENUM('afternoon', 'night', 'legacy', 'unassigned') NOT NULL DEFAULT 'legacy' AFTER business_date,
  ADD COLUMN early_entry BOOLEAN NOT NULL DEFAULT FALSE AFTER value_cents,
  ADD UNIQUE KEY uq_daily_allowances_deliverer_date_shift (deliverer_id, business_date, shift);

ALTER TABLE daily_allowance_overrides
  DROP PRIMARY KEY,
  ADD COLUMN shift ENUM('afternoon', 'night', 'legacy', 'unassigned') NOT NULL DEFAULT 'legacy' AFTER business_date,
  ADD PRIMARY KEY (deliverer_id, business_date, shift);
