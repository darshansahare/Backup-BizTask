import crypto from 'node:crypto';
import pool from '../config/postgres.js';
import { initializeSettingsTable } from '../controllers/settingsController.js';

export const SCORE_WEIGHTS = {
  attendance: Number(process.env.POINTS_ATTENDANCE || 10),
  daily_report: Number(process.env.POINTS_DAILY_REPORT || 15),
  work_submission: Number(process.env.POINTS_WORK_SUBMISSION || 15),
  task_completion: Number(process.env.POINTS_TASK_COMPLETION || 25),
  on_time_bonus: Number(process.env.POINTS_ON_TIME_BONUS || 10),
};

let initialized;
export const initializePerformanceTable = () =>
  (initialized ||= pool.query(`
    CREATE TABLE IF NOT EXISTS performance_points (
      id UUID PRIMARY KEY,
      employee_code TEXT NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      category TEXT NOT NULL CHECK (category IN ('attendance', 'work_submission', 'daily_report', 'task_completion')),
      points INTEGER NOT NULL,
      event_key TEXT NOT NULL UNIQUE,
      description TEXT,
      awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS performance_points_emp_idx ON performance_points (employee_code, awarded_at DESC);
  `));

export async function awardPerformancePoints({
  employeeCode,
  userId = null,
  category,
  points,
  eventKey,
  description = '',
}) {
  if (!employeeCode || !category || !eventKey) return null;
  await initializePerformanceTable();

  const resolvedPoints = Number.isFinite(points)
    ? points
    : SCORE_WEIGHTS[category] || 10;

  const result = await pool.query(
    `INSERT INTO performance_points (id, employee_code, user_id, category, points, event_key, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (event_key) DO NOTHING
     RETURNING *`,
    [
      crypto.randomUUID(),
      String(employeeCode),
      userId,
      category,
      resolvedPoints,
      String(eventKey),
      String(description),
    ],
  );

  return result.rows[0] || null;
}

export async function getPerformanceLeaderboard({ period = 'monthly', currentEmployeeCode = null }) {
  await initializePerformanceTable();

  const normalizedPeriod = ['daily', 'weekly', 'monthly'].includes(period) ? period : 'monthly';
  let intervalClause = `p.awarded_at >= NOW() - INTERVAL '30 days'`;
  if (normalizedPeriod === 'daily') {
    intervalClause = `p.awarded_at >= date_trunc('day', NOW())`;
  } else if (normalizedPeriod === 'weekly') {
    intervalClause = `p.awarded_at >= NOW() - INTERVAL '7 days'`;
  }

  await initializeSettingsTable();

  const result = await pool.query(
    `SELECT
       e.employee_code,
       e.full_name,
       e.initials,
       COALESCE(NULLIF(us.avatar_url, ''), NULLIF(e.avatar_url, '')) AS avatar_url,
       e.department,
       e.designation,
       COALESCE(SUM(CASE WHEN ${intervalClause} THEN p.points ELSE 0 END), 0)::int AS total_points,
       COALESCE(SUM(CASE WHEN ${intervalClause} AND p.category = 'attendance' THEN p.points ELSE 0 END), 0)::int AS attendance_points,
       COALESCE(SUM(CASE WHEN ${intervalClause} AND p.category IN ('work_submission', 'daily_report') THEN p.points ELSE 0 END), 0)::int AS submission_points,
       COALESCE(SUM(CASE WHEN ${intervalClause} AND p.category = 'task_completion' THEN p.points ELSE 0 END), 0)::int AS task_points
     FROM employees e
     LEFT JOIN user_settings us ON us.user_id = e.user_id
     LEFT JOIN performance_points p ON p.employee_code = e.employee_code
     WHERE COALESCE(e.status, 'Active') = 'Active'
       AND e.role NOT IN ('Super Admin')
     GROUP BY e.employee_code, e.full_name, e.initials, COALESCE(NULLIF(us.avatar_url, ''), NULLIF(e.avatar_url, '')), e.department, e.designation
     ORDER BY total_points DESC, e.full_name ASC`,
  );

  const leaderboard = result.rows.map((row, idx) => ({
    rank: idx + 1,
    employeeId: row.employee_code,
    fullName: row.full_name,
    initials: row.initials,
    avatarUrl: row.avatar_url || null,
    department: row.department,
    designation: row.designation,
    totalPoints: row.total_points,
    attendancePoints: row.attendance_points,
    submissionPoints: row.submission_points,
    taskPoints: row.task_points,
    isCurrentUser: currentEmployeeCode ? row.employee_code === currentEmployeeCode : false,
  }));

  return {
    period: normalizedPeriod,
    weights: SCORE_WEIGHTS,
    leaderboard,
  };
}
