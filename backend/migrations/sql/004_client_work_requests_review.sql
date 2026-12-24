CREATE TABLE IF NOT EXISTS client_work_requests (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE client_work_requests
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_note TEXT NOT NULL DEFAULT '';

UPDATE client_work_requests
SET status = CASE
  WHEN payload->>'status' IN ('Approved', 'Rejected', 'Pending') THEN payload->>'status'
  WHEN payload->>'status' = 'Pending Approval' THEN 'Pending'
  ELSE 'Pending'
END
WHERE status = 'Pending' AND payload ? 'status';

CREATE INDEX IF NOT EXISTS client_work_requests_client_idx
  ON client_work_requests (client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS client_work_requests_status_idx
  ON client_work_requests (status, created_at DESC);
