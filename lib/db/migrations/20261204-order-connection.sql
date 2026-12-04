-- Apply only to the approved shared marketplace environment after review.
-- No existing order, payment, kitchen-hours or historical pickup data is changed.
CREATE TABLE IF NOT EXISTS market_order_event_heads (
  actor text PRIMARY KEY, seq bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS market_order_events (
  actor text NOT NULL, seq bigint NOT NULL, kind text NOT NULL,
  order_id integer, PRIMARY KEY (actor, seq)
);
CREATE TABLE IF NOT EXISTS chef_delivery_settings (
  chef_id integer PRIMARY KEY, types jsonb NOT NULL, revision integer NOT NULL
);
