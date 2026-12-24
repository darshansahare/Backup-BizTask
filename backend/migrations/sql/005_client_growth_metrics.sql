CREATE TABLE IF NOT EXISTS client_growth_metrics (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  client_name TEXT NOT NULL DEFAULT '',
  project_id TEXT,
  project_name TEXT NOT NULL DEFAULT '',
  metric_name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  baseline_value NUMERIC(14, 2) NOT NULL,
  baseline_start DATE,
  baseline_end DATE,
  baseline_period_label TEXT NOT NULL DEFAULT '',
  current_value NUMERIC(14, 2) NOT NULL,
  current_start DATE,
  current_end DATE,
  current_period_label TEXT NOT NULL DEFAULT '',
  data_source TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  change_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS client_growth_metrics_client_idx
  ON client_growth_metrics (client_id, updated_at DESC);
