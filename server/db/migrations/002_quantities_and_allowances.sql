-- Uma mesma rota pode aparecer várias vezes na mesma saída (uma linha por pedido).
ALTER TABLE trip_routes DROP INDEX uq_trip_routes_trip_route;

-- Diária padrão por entregador, em centavos.
ALTER TABLE deliverers ADD COLUMN daily_allowance_cents INT UNSIGNED NOT NULL DEFAULT 3500;

UPDATE deliverers SET daily_allowance_cents = 5500 WHERE name = 'Diego';

-- Valor da diária definido manualmente para um dia, antes ou depois da primeira saída.
CREATE TABLE IF NOT EXISTS daily_allowance_overrides (
  deliverer_id CHAR(36) NOT NULL,
  business_date DATE NOT NULL,
  value_cents INT UNSIGNED NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  PRIMARY KEY (deliverer_id, business_date),
  CONSTRAINT fk_daily_allowance_overrides_deliverer
    FOREIGN KEY (deliverer_id) REFERENCES deliverers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
