import { randomUUID } from 'node:crypto';
import pool from '../config/postgres.js';
import { getOrgDateFromTimestamp } from '../utils/orgDateTime.js';
import { emitDomainEvent, SOCKET_EVENTS } from './socketService.js';

const CATEGORY_PREFERENCE = {
  task: 'pref-tasks', project: 'pref-deadlines', client: 'pref-clients',
  meeting: 'pref-meetings-content', content: 'pref-meetings-content',
  review: 'pref-tasks', invoice: 'pref-leave-finance', payment: 'pref-leave-finance',
};
const ROUTES = new Set(['tasks', 'clients', 'meetings', 'content-calendar', 'daily-reports', 'reviews-reports', 'invoices', 'invoices-finance', 'sales-pipeline', 'activity-logs', 'settings']);

let initialized;
export const initializeNotificationTable = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    module TEXT NOT NULL DEFAULT '',
    entity_id TEXT,
    target_route TEXT,
    target_options JSONB NOT NULL DEFAULT '{}'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    dedupe_key TEXT NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT notifications_recipient_dedupe_unique UNIQUE (recipient_user_id, dedupe_key)
  );
  CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx ON notifications (recipient_user_id, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS notifications_recipient_type_created_idx ON notifications (recipient_user_id, notification_type, created_at DESC);
`));

const json = (value, fallback = {}) => {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
};
export const mapNotification = (row) => ({
  id: row.id,
  type: row.notification_type,
  category: row.notification_type,
  title: row.title,
  body: row.body,
  detail: row.body,
  module: row.module,
  entityId: row.entity_id,
  relatedRecordId: row.entity_id,
  targetRoute: row.target_route,
  moduleRouteId: row.target_route,
  iconName: row.target_route,
  targetOptions: json(row.target_options),
  metadata: json(row.metadata),
  readAt: row.read_at,
  unread: !row.read_at,
  createdAt: row.created_at,
  date: row.created_at ? getOrgDateFromTimestamp(row.created_at) : '',
  time: row.created_at ? formatTimeAgo(row.created_at) : '',
});

const formatTimeAgo = (value) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

const preferenceAllowsInApp = (preferenceRows, userId, type) => {
  const prefs = preferenceRows.get(userId);
  if (!prefs) return true;
  const prefix = String(type).split(/[_\s-]/)[0].toLowerCase();
  const categoryId = CATEGORY_PREFERENCE[type] || CATEGORY_PREFERENCE[prefix];
  const category = Array.isArray(prefs) ? prefs.find((item) => item.id === categoryId) : null;
  return category ? category.inApp !== false : true;
};

export const createNotificationRecord = async (recipientUserId, event) => {
  await initializeNotificationTable();
  const type = String(event.type || '').trim();
  const title = String(event.title || '').trim();
  const body = String(event.body || '').trim();
  const module = String(event.module || '').trim();
  if (!type || type.length > 80 || !title || title.length > 200 || body.length > 2000 || module.length > 100) {
    throw Object.assign(new Error('Notification type, title, and valid body/module values are required.'), { status: 400 });
  }
  const route = event.targetRoute ? String(event.targetRoute) : null;
  if (route && !ROUTES.has(route)) throw Object.assign(new Error('Notification target route is invalid.'), { status: 400 });
  const dedupeKey = String(event.dedupeKey || randomUUID()).slice(0, 250);
  const result = await pool.query(`
    INSERT INTO notifications (recipient_user_id, notification_type, title, body, module, entity_id, target_route, target_options, metadata, dedupe_key)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10)
    ON CONFLICT (recipient_user_id, dedupe_key) DO NOTHING
    RETURNING *
  `, [recipientUserId, type, title, body, module, event.entityId || null, route,
    JSON.stringify(event.targetOptions || {}), JSON.stringify(event.metadata || {}), dedupeKey]);
  const created = result.rows[0] ? mapNotification(result.rows[0]) : null;
  if (created) {
    emitDomainEvent({
      eventType: SOCKET_EVENTS.NOTIFICATION_CREATED,
      entityId: created.id,
      rooms: [`user:${recipientUserId}`],
      summary: { notification: created },
    });
  }
  return created;
};

export const notifyUserIds = (userIds, event) => {
  const recipientIds = [...new Set((userIds || []).filter(Boolean).map(String))];
  if (!recipientIds.length) return;
  void (async () => {
    try {
      await initializeNotificationTable();
      let recipients;
      try {
        recipients = await pool.query(`SELECT account.id, account.role, setting.notification_preferences FROM users account
          LEFT JOIN user_settings setting ON setting.user_id=account.id WHERE account.id::text=ANY($1::text[])`, [recipientIds]);
      } catch (error) {
        if (error.code !== '42P01') throw error;
        recipients = await pool.query('SELECT id, role, NULL::jsonb AS notification_preferences FROM users WHERE id::text=ANY($1::text[])', [recipientIds]);
      }
      const preferenceRows = new Map(recipients.rows.map((row) => [row.id, json(row.notification_preferences, [])]));
      for (const row of recipients.rows) {
        if (!preferenceAllowsInApp(preferenceRows, row.id, event.type)) continue;
        const recipientEvent = row.role === 'client' && event.targetRoute === 'invoices-finance'
          ? { ...event, targetRoute: 'invoices' }
          : event;
        await createNotificationRecord(row.id, recipientEvent);
      }
    } catch (error) {
      console.error('Notification delivery failed:', error.message);
    }
  })();
};

const findEmployeeUserIds = async (references) => {
  const values = [...new Set((references || []).filter(Boolean).map((value) => String(value).trim()))];
  if (!values.length) return [];
  const result = await pool.query(`SELECT id AS user_id FROM users WHERE id::text=ANY($1::text[])
    UNION SELECT user_id FROM employees WHERE user_id IS NOT NULL AND (employee_code=ANY($1::text[]) OR full_name=ANY($1::text[]))
    UNION SELECT u.id FROM users u JOIN client_management_records record
      ON LOWER(u.email)=LOWER(record.payload->>'email')
      WHERE u.role='client' AND u."accountStatus"='Active'
        AND ('client:' || record.id)=ANY($1::text[]) AND record.record_type='client' AND record.deleted=FALSE`, [values]);
  return result.rows.map((row) => row.user_id);
};

export const notifyTaskRecipients = (task, event) => {
  void (async () => {
    try {
      const ids = await findEmployeeUserIds([task.assignedEmployee, task.teamLeadId, task.teamLeadCode, task.teamLeadName]);
      notifyUserIds(ids.filter((id) => id !== event.excludeUserId), event);
    } catch (error) { console.error('Task notification recipient lookup failed:', error.message); }
  })();
};

export const notifyMeetingRecipients = (meeting, event) => {
  void (async () => {
    try {
      const references = [...(meeting.participantIds || []), meeting.organizerId, meeting.organizerName];
      const ids = await findEmployeeUserIds(references);
      notifyUserIds(ids.filter((id) => id !== event.excludeUserId), event);
    } catch (error) { console.error('Meeting notification recipient lookup failed:', error.message); }
  })();
};

export const notifyAdmins = (event, excludeUserId = null) => {
  void (async () => {
    try {
      const result = await pool.query(`SELECT id FROM users WHERE role IN ('super_admin','admin') AND "accountStatus"='Active'`);
      notifyUserIds(result.rows.map((row) => row.id).filter((id) => id !== excludeUserId), event);
    } catch (error) { console.error('Admin notification recipient lookup failed:', error.message); }
  })();
};

export const notifyUsersByEmail = (emails, event, excludeUserId = null) => {
  void (async () => {
    try {
      const normalized = [...new Set((emails || []).filter(Boolean).map((email) => String(email).trim().toLowerCase()))];
      if (!normalized.length) return;
      const result = await pool.query('SELECT id FROM users WHERE LOWER(email)=ANY($1::text[]) AND "accountStatus"=$2', [normalized, 'Active']);
      notifyUserIds(result.rows.map((row) => row.id).filter((id) => id !== excludeUserId), event);
    } catch (error) { console.error('Account notification recipient lookup failed:', error.message); }
  })();
};

export const notifyEmployeeCode = (employeeCode, event, excludeUserId = null) => {
  void (async () => {
    try {
      const ids = await findEmployeeUserIds([employeeCode]);
      notifyUserIds(ids.filter((id) => id !== excludeUserId), event);
    } catch (error) { console.error('Employee notification recipient lookup failed:', error.message); }
  })();
};
