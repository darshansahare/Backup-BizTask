CREATE TABLE IF NOT EXISTS client_feedback (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  client_name TEXT NOT NULL DEFAULT '',
  project_id TEXT,
  project_name TEXT NOT NULL DEFAULT '',
  task_id TEXT,
  rating INT CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  submitted_by_name TEXT NOT NULL DEFAULT '',
  submitted_date DATE NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_by_name TEXT NOT NULL DEFAULT '',
  acknowledged_at TIMESTAMPTZ,
  internal_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS client_feedback_client_idx
  ON client_feedback (client_id, created_at DESC);
