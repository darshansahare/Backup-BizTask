CREATE TABLE IF NOT EXISTS domain_event_outbox (
  id UUID PRIMARY KEY,
  seq BIGSERIAL,
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL,
  actor_user_id UUID,
  rooms TEXT[] NOT NULL DEFAULT '{}',
  scope JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS domain_event_outbox_seq_idx
  ON domain_event_outbox (seq);

CREATE INDEX IF NOT EXISTS domain_event_outbox_unpublished_idx
  ON domain_event_outbox (created_at)
  WHERE published_at IS NULL;
