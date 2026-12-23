CREATE TABLE IF NOT EXISTS organization_holidays (
  id TEXT PRIMARY KEY,
  holiday_date DATE UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_corrections (
  id TEXT PRIMARY KEY,
  employee_code TEXT NOT NULL,
  attendance_date DATE NOT NULL,
  previous_status TEXT NOT NULL,
  corrected_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  corrected_by UUID REFERENCES users(id) ON DELETE SET NULL,
  corrected_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS attendance_corrections_emp_date_idx
  ON attendance_corrections (employee_code, attendance_date DESC);
