import { getActivityLog, listActivityLogs } from '../services/activityLogService.js';
import pool from '../config/postgres.js';

const sendStoreError = (res, operation, error) => {
  console.error(`${operation} activity logs error:`, error.message);
  return res.status(503).json({ success: false, message: 'Activity log storage is temporarily unavailable.' });
};

export const listActivityLogEntries = async (req, res) => {
  try {
    const result = await listActivityLogs(req.query);
    if (result.error) return res.status(400).json({ success: false, message: result.error });
    const missingRoleIds = [...new Set(result.items.filter((item) => !item.userRole).map((item) => item.userId).filter(Boolean))];
    const roles = missingRoleIds.length
      ? await pool.query('SELECT id, role FROM users WHERE id::text=ANY($1::text[])', [missingRoleIds])
      : { rows: [] };
    const roleById = new Map(roles.rows.map((row) => [row.id, row.role]));
    return res.json({ success: true, ...result, items: result.items.map((item) => ({ ...item, userRole: item.userRole || roleById.get(item.userId) || '' })) });
  } catch (error) {
    return sendStoreError(res, 'List', error);
  }
};

export const getActivityLogEntry = async (req, res) => {
  try {
    const result = await getActivityLog(req.params.id);
    if (result?.error) return res.status(400).json({ success: false, message: result.error });
    if (!result) return res.status(404).json({ success: false, message: 'Activity log entry not found.' });
    if (!result.userRole && result.userId) {
      const role = await pool.query('SELECT role FROM users WHERE id::text=$1 LIMIT 1', [result.userId]);
      result.userRole = role.rows[0]?.role || '';
    }
    return res.json({ success: true, activity: result });
  } catch (error) {
    return sendStoreError(res, 'Get', error);
  }
};
