import { API_BASE_URL } from '../config/api';
import { getTodayDateStr } from '../utils/dateTime';

const roleLabels = {
  super_admin: 'Super Admin', admin: 'Admin', team_lead: 'Team Lead', employee: 'Employee', client: 'Client',
};
const moduleRoutes = {
  Authentication: 'activity-logs', Users: 'settings', 'Employee Management': 'employees',
  'Team Management': 'teams', 'Task Management': 'tasks', 'Client Management': 'clients',
  'Sales Pipeline': 'sales-pipeline', Meetings: 'meetings', 'Content Calendar': 'content-calendar',
  'Attendance & Leave': 'attendance', 'Reviews & Reports': 'reviews-reports',
  'Invoices & Finance': 'invoices-finance', 'Growth Analytics': 'growth-analytics', 'Settings & Authorization': 'settings',
};

const mapActivity = (row) => {
  const timestamp = row.timestamp || new Date().toISOString();
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(timestamp));
  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(timestamp));
  const action = String(row.action || '').toLowerCase();
  const module = row.module || 'System';
  const outcome = action.includes('fail') || action.includes('denied')
    ? 'Warning'
    : action === 'login' || action.includes('created') || action.includes('submitted') || action.includes('approved')
      ? 'Success'
      : 'Updated';
  const activityType = module === 'Authentication' ? 'Login & Auth'
    : /invoice|finance/i.test(module) ? 'Financial & Billing'
      : /attendance|leave|review|report/i.test(module) ? 'Approval & Decision'
        : /meeting|content|calendar/i.test(module) ? 'Schedule & Content'
          : /user|employee|team|settings|authorization/i.test(module) ? 'Account & Role'
            : 'Assignment & Workflow';
  return {
    id: row.id,
    userId: row.userId || '',
    userName: row.username || row.userId || 'Unknown user',
    userRole: roleLabels[row.userRole] || row.userRole || 'Unknown role',
    module,
    moduleRouteId: moduleRoutes[module] || 'activity-logs',
    activityType,
    actionDescription: row.description || row.action || 'System activity recorded.',
    relatedEntityId: row.entityId || row.userId || '—',
    date,
    timeLabel,
    timestampISO: timestamp,
    outcome,
    previousValues: row.oldValue || null,
    updatedValues: row.newValue || null,
    sessionMeta: { ipAddress: row.ipAddress || null, auditStore: 'Cassandra' },
  };
};

const addDays = (date, amount) => {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + amount));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
};

export async function fetchActivityLogs(token) {
  const to = getTodayDateStr();
  const from = addDays(to, -30);
  const items = [];
  let cursor = '';
  do {
    const params = new URLSearchParams({ from, to, limit: '100', sort: 'desc' });
    if (cursor) params.set('cursor', cursor);
    const response = await fetch(`${API_BASE_URL}/activity-logs?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || `Activity Logs request failed (HTTP ${response.status}).`);
    items.push(...(data.items || []).map(mapActivity));
    cursor = data.nextCursor || '';
  } while (cursor);
  return items;
}
