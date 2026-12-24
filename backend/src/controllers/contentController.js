import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import pool from '../config/postgres.js';
import { notifyEmployeeCode } from '../services/notificationService.js';
import { emitDomainEvent, SOCKET_EVENTS } from '../services/socketService.js';
import {
  formatPgDate,
  isPastDateInOrg,
  isPastDateTimeInOrg,
  isValidDateString,
  isValidTimeString,
} from '../utils/orgDateTime.js';
let initialized;
const initializeContentTable = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS client_management_records (
    id TEXT PRIMARY KEY,
    record_type TEXT NOT NULL CHECK (record_type IN ('client', 'onboarding')),
    payload JSONB NOT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS content_calendar_items (
    id TEXT PRIMARY KEY,
    title TEXT,
    client_id TEXT,
    client_name TEXT NOT NULL DEFAULT '',
    project_id TEXT,
    project_name TEXT NOT NULL DEFAULT '',
    platform TEXT,
    platforms TEXT[] NOT NULL DEFAULT '{}',
    content_type TEXT,
    team_id TEXT,
    team_name TEXT NOT NULL DEFAULT '',
    assigned_employee_code TEXT REFERENCES employees(employee_code) ON DELETE SET NULL,
    linked_task_id TEXT,
    publish_date DATE,
    publish_time TIME,
    caption TEXT NOT NULL DEFAULT '',
    hashtags TEXT[] NOT NULL DEFAULT '{}',
    attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT,
    internal_notes TEXT NOT NULL DEFAULT '',
    activity_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    content_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS content_calendar_schedule_idx ON content_calendar_items (publish_date, status) WHERE is_deleted = FALSE;
  CREATE INDEX IF NOT EXISTS content_calendar_employee_idx ON content_calendar_items (assigned_employee_code) WHERE is_deleted = FALSE;
  ALTER TABLE content_calendar_items ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
`));

const ALLOWED_STATUSES = new Set(['Draft', 'In Progress', 'In Review', 'Approved', 'Rejected', 'Scheduled', 'Published']);
const CREATE_UPDATE_ROLES = new Set(['super_admin', 'admin', 'team_lead']);
const DELETE_ROLES = new Set(['super_admin', 'admin']);
const getHashtags = (caption, explicit = []) => [...new Set([
  ...(Array.isArray(explicit) ? explicit.map((tag) => String(tag).trim()).filter(Boolean) : []),
  ...(String(caption || '').match(/#[\p{L}\p{N}_]+/gu) || []),
])];
const mapRow = (row) => ({ ...row.content_data, id: row.id, title: row.title,
  clientId: row.client_id, clientName: row.client_name, projectId: row.project_id,
  projectName: row.project_name, platform: row.platform,
  platforms: row.platforms || (row.platform ? [row.platform] : []), contentType: row.content_type,
  teamId: row.team_id || '', teamName: row.team_name,
  // The normalized employee foreign key is the canonical assignment identity.
  // Ignore any stale employee ID retained in the legacy JSON payload.
  assignedEmployeeId: row.assigned_employee_code || '',
  linkedTaskId: row.linked_task_id, publishDate: formatPgDate(row.publish_date),
  publishTime: row.publish_time ? String(row.publish_time).slice(0, 5) : '', caption: row.caption,
  hashtags: row.hashtags || [], attachments: row.attachments || [], status: row.status,
  publishedAt: row.published_at || row.content_data?.publishedAt || null,
  internalNotes: row.internal_notes, activityHistory: row.activity_history || [],
  createdAt: row.created_at, updatedAt: row.updated_at,
});
const mapClientRow = (row) => ({ ...mapRow(row), internalNotes: '', assignedEmployeeId: '', assignedEmployeeName: '' });
const isValidContent = (item) => Boolean(item && typeof item === 'object' &&
  String(item.id || '').trim() && String(item.title || '').trim() &&
  String(item.clientId || '').trim() && String(item.platform || '').trim() &&
  String(item.contentType || '').trim() && isValidDateString(item.publishDate || '') &&
  isValidTimeString(item.publishTime || '') &&
  String(item.caption || '').trim() && ALLOWED_STATUSES.has(item.status));

const validateContentScheduleRules = (item, existing = null) => {
  if (!isValidDateString(item.publishDate || '')) {
    return 'The selected date is invalid.';
  }
  if (!isValidTimeString(item.publishTime || '')) {
    return 'Publishing time must be a valid HH:MM value.';
  }
  const scheduleChanged =
    !existing ||
    existing.publishDate !== item.publishDate ||
    existing.publishTime !== item.publishTime;

  if (existing && existing.status === 'Published' && scheduleChanged) {
    return 'Published content cannot be rescheduled to a different publishing date or time.';
  }

  if (scheduleChanged && item.status !== 'Published') {
    if (isPastDateInOrg(item.publishDate)) {
      return 'The selected publishing date has already passed.';
    }
    if (isPastDateTimeInOrg(item.publishDate, item.publishTime)) {
      return 'The publishing time must be later than the current time.';
    }
  }
  return null;
};

const saveValues = (item) => [item.id, item.title, item.clientId, item.clientName || '', item.projectId || null,
  item.projectName || '', item.platform, Array.isArray(item.platforms) && item.platforms.length ? item.platforms : [item.platform],
  item.contentType, item.teamId || null, item.teamName || '', item.assignedEmployeeId || null, item.linkedTaskId || null,
  item.publishDate, item.publishTime, item.caption, getHashtags(item.caption, item.hashtags), JSON.stringify(item.attachments || []),
  item.status, item.internalNotes || '', JSON.stringify(item.activityHistory || []), JSON.stringify(item)];
const INSERT_SQL = `INSERT INTO content_calendar_items (id,title,client_id,client_name,project_id,project_name,platform,platforms,content_type,team_id,team_name,assigned_employee_code,linked_task_id,publish_date,publish_time,caption,hashtags,attachments,status,internal_notes,activity_history,content_data,created_by)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,CASE WHEN EXISTS (SELECT 1 FROM employees WHERE employee_code=$12) THEN $12 ELSE NULL END,$13,$14,$15,$16,$17,$18::jsonb,$19,$20,$21::jsonb,$22::jsonb,$23)
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,client_id=EXCLUDED.client_id,client_name=EXCLUDED.client_name,project_id=EXCLUDED.project_id,project_name=EXCLUDED.project_name,platform=EXCLUDED.platform,platforms=EXCLUDED.platforms,content_type=EXCLUDED.content_type,team_id=EXCLUDED.team_id,team_name=EXCLUDED.team_name,assigned_employee_code=EXCLUDED.assigned_employee_code,linked_task_id=EXCLUDED.linked_task_id,publish_date=EXCLUDED.publish_date,publish_time=EXCLUDED.publish_time,caption=EXCLUDED.caption,hashtags=EXCLUDED.hashtags,attachments=EXCLUDED.attachments,status=EXCLUDED.status,internal_notes=EXCLUDED.internal_notes,activity_history=EXCLUDED.activity_history,content_data=EXCLUDED.content_data,is_deleted=FALSE,updated_at=NOW() RETURNING *`;
const CREATE_SQL = INSERT_SQL.slice(0, INSERT_SQL.indexOf('\nON CONFLICT')) + ' RETURNING *';

const requireCreateOrUpdate = (req, res) => {
  if (CREATE_UPDATE_ROLES.has(req.user?.role)) return true;
  res.status(403).json({ success: false, message: 'Only Super Admin, Admin, or Team Lead can create or update content.' });
  return false;
};

const requireDelete = (req, res) => {
  if (DELETE_ROLES.has(req.user?.role)) return true;
  res.status(403).json({ success: false, message: 'Only Super Admin or Admin can delete content.' });
  return false;
};

const employeeContentScope = (userParam = '$1') => `(
  item.assigned_employee_code IN (SELECT employee.employee_code FROM employees employee WHERE employee.user_id=${userParam})
  OR item.team_id IN (SELECT employee.team_id FROM employees employee WHERE employee.user_id=${userParam} AND employee.team_id IS NOT NULL)
  OR item.team_id IN (SELECT team.id::text FROM teams team JOIN employees employee ON employee.team_id=team.id::text WHERE employee.user_id=${userParam})
)`;

const teamLeadContentScope = (userParam = '$1') => `EXISTS (
  SELECT 1 FROM employees lead
  WHERE lead.user_id=${userParam} AND lead.team_id IS NOT NULL
    AND (
      item.team_id=lead.team_id
      OR item.assigned_employee_code IN (
        SELECT member.employee_code FROM employees member WHERE member.team_id=lead.team_id
      )
      OR (item.team_id IS NULL AND item.linked_task_id IN (
        SELECT task."taskId" FROM tasks task
        WHERE task."teamLeadId"=${userParam} AND task."teamId"::text=lead.team_id
        UNION
        SELECT task.id::text FROM tasks task
        WHERE task."teamLeadId"=${userParam} AND task."teamId"::text=lead.team_id
      ))
    )
)`;
const clientContentScope = (userParam = '$1') => `item.client_id IN (
  SELECT record.id FROM client_management_records record JOIN users scoped_user ON LOWER(record.payload->>'email')=LOWER(scoped_user.email)
  WHERE record.record_type='client' AND record.deleted=FALSE AND scoped_user.id=${userParam}
)`;

const canManageContent = async (user, item) => {
  if (user?.role !== 'team_lead') return true;
  const result = await pool.query(`SELECT EXISTS (
    SELECT 1 FROM employees lead
    WHERE lead.user_id=$1 AND lead.team_id IS NOT NULL
      AND ($2<>'' OR $3<>'' OR $4<>'')
      AND ($2='' OR lead.team_id=$2)
      AND ($3='' OR EXISTS (
        SELECT 1 FROM employees member
        WHERE member.team_id=lead.team_id AND member.employee_code=$3
      ))
      AND ($4='' OR EXISTS (
        SELECT 1 FROM tasks task
        WHERE (task."taskId"=$4 OR task.id::text=$4)
          AND task."teamId"::text=lead.team_id
      ))
  ) AS allowed`,
  [user.id, String(item?.teamId || ''), String(item?.assignedEmployeeId || ''), String(item?.linkedTaskId || '')]);
  return result.rows[0]?.allowed === true;
};

export const listContent = async (req, res) => {
  try {
    await initializeContentTable();
    const scoped = req.user?.role === 'team_lead';
    const isClient = req.user?.role === 'client';
    const isEmployee = req.user?.role === 'employee';
    const scope = scoped ? teamLeadContentScope() : isClient ? clientContentScope() : isEmployee ? employeeContentScope() : '';
    const result = await pool.query(`SELECT item.* FROM content_calendar_items item WHERE item.is_deleted=FALSE${scope ? ` AND ${scope}` : ''} ORDER BY item.publish_date,item.publish_time,item.id`, scoped || isClient || isEmployee ? [req.user.id] : []);
    const deleted = scoped || isClient || isEmployee ? { rows: [] } : await pool.query('SELECT id FROM content_calendar_items WHERE is_deleted=TRUE');
    return res.json({ success: true, items: result.rows.map((row) => isClient ? mapClientRow(row) : mapRow(row)), deletedIds: deleted.rows.map((row) => row.id) });
  } catch (error) {
    console.error('List content error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load content from Neon.' });
  }
};

export const getContentById = async (req, res) => {
  try {
    await initializeContentTable();
    const scoped = req.user?.role === 'team_lead';
    const isClient = req.user?.role === 'client';
    const isEmployee = req.user?.role === 'employee';
    const scope = scoped ? teamLeadContentScope('$2') : isClient ? clientContentScope('$2') : isEmployee ? employeeContentScope('$2') : '';
    const result = await pool.query(`SELECT item.* FROM content_calendar_items item WHERE item.id=$1 AND item.is_deleted=FALSE${scope ? ` AND ${scope}` : ''}`, scoped || isClient || isEmployee ? [req.params.id, req.user.id] : [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Content record not found.' });
    return res.json({ success: true, item: isClient ? mapClientRow(result.rows[0]) : mapRow(result.rows[0]) });
  } catch (error) {
    console.error('Get content error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load content record.' });
  }
};

export const createContent = async (req, res) => {
  if (!requireCreateOrUpdate(req, res)) return;
  const item = { ...req.body };
  const dateError = validateContentScheduleRules(item, null);
  if (dateError) return res.status(400).json({ success: false, message: dateError });
  if (!isValidContent(item)) return res.status(400).json({ success: false, message: 'Content title, client, platform, type, valid publishing date/time, caption, and status are required.' });
  try {
    await initializeContentTable();
    if (!await canManageContent(req.user, item)) return res.status(403).json({ success: false, message: 'Content must be assigned to your team.' });
    const result = await pool.query(CREATE_SQL, [...saveValues(item), req.user?.id || null]);
    if (item.status === 'Published') {
      await pool.query('UPDATE content_calendar_items SET published_at=COALESCE(published_at, NOW()) WHERE id=$1', [item.id]);
    }
    const saved = mapRow((await pool.query('SELECT * FROM content_calendar_items WHERE id=$1', [item.id])).rows[0] || result.rows[0]);
    recordActivity(req, {
      module: 'Content Calendar', action: 'content_created', entityId: item.id,
      description: `Created content item ${item.title}.`,
      newValue: { title: item.title, status: item.status, clientId: item.clientId, projectId: item.projectId, publishDate: item.publishDate },
    });
    notifyEmployeeCode(item.assignedEmployeeId, { type: 'content_created', title: 'Content assigned', body: `${item.title} was added to the content calendar.`, module: 'Content Calendar', entityId: item.id, targetRoute: 'content-calendar', excludeUserId: req.user?.id, dedupeKey: `content:${item.id}:created` });
    emitDomainEvent({
      eventType: SOCKET_EVENTS.CONTENT_CREATED || 'content:created',
      entityId: saved.id,
      actorUserId: req.user?.id,
      rooms: ['role:super_admin', 'role:admin', 'role:employee', 'role:client', saved.teamId ? `team:${saved.teamId}` : null].filter(Boolean),
      scope: { teamId: saved.teamId, clientId: saved.clientId },
      summary: { title: saved.title, publishDate: saved.publishDate, status: saved.status },
    });
    return res.status(201).json({ success: true, item: saved });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ success: false, message: 'A content record with this id already exists.' });
    console.error('Create content error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create content record.' });
  }
};

export const updateContent = async (req, res) => {
  if (!requireCreateOrUpdate(req, res)) return;
  const item = { ...req.body, id: req.params.id };
  if (!isValidContent(item)) return res.status(400).json({ success: false, message: 'Content record details are invalid.' });
  try {
    await initializeContentTable();
    const scoped = req.user?.role === 'team_lead';
    const previous = await pool.query(`SELECT item.* FROM content_calendar_items item WHERE item.id=$1 AND item.is_deleted=FALSE${scoped ? ` AND ${teamLeadContentScope('$2')}` : ''}`, scoped ? [req.params.id, req.user.id] : [req.params.id]);
    if (scoped && !previous.rowCount) return res.status(404).json({ success: false, message: 'Content record not found.' });
    const existing = previous.rowCount ? mapRow(previous.rows[0]) : null;
    const dateError = validateContentScheduleRules(item, existing);
    if (dateError) return res.status(400).json({ success: false, message: dateError });
    if (!await canManageContent(req.user, item)) return res.status(403).json({ success: false, message: 'Content must remain assigned to your team.' });
    const result = await pool.query(INSERT_SQL, [...saveValues(item), req.user?.id || null]);
    if (item.status === 'Published') {
      await pool.query('UPDATE content_calendar_items SET published_at=COALESCE(published_at, NOW()) WHERE id=$1', [item.id]);
    }
    const saved = mapRow((await pool.query('SELECT * FROM content_calendar_items WHERE id=$1', [item.id])).rows[0] || result.rows[0]);
    const isRescheduled = existing && (existing.publishDate !== saved.publishDate || existing.publishTime !== saved.publishTime);
    const justPublished = existing?.status !== 'Published' && saved.status === 'Published';
    recordActivity(req, {
      module: 'Content Calendar', action: isRescheduled ? 'content_rescheduled' : (previous.rowCount ? 'content_updated' : 'content_created'), entityId: item.id,
      description: `${isRescheduled ? 'Rescheduled' : (previous.rowCount ? 'Updated' : 'Created')} content item ${item.title}.`,
      oldValue: existing ? { title: existing.title, status: existing.status, publishDate: existing.publishDate } : null,
      newValue: { title: item.title, status: item.status, clientId: item.clientId, projectId: item.projectId, publishDate: item.publishDate },
    });
    notifyEmployeeCode(item.assignedEmployeeId, { type: 'content_updated', title: 'Content updated', body: `${item.title} was updated in the content calendar.`, module: 'Content Calendar', entityId: item.id, targetRoute: 'content-calendar', excludeUserId: req.user?.id, dedupeKey: `content:${item.id}:updated:${result.rows[0].updated_at}` });
    emitDomainEvent({
      eventType: justPublished
        ? (SOCKET_EVENTS.CONTENT_PUBLISHED || 'content:published')
        : isRescheduled
          ? (SOCKET_EVENTS.CONTENT_RESCHEDULED || 'content:rescheduled')
          : 'content:updated',
      entityId: saved.id,
      actorUserId: req.user?.id,
      rooms: ['role:super_admin', 'role:admin', 'role:employee', 'role:client', saved.teamId ? `team:${saved.teamId}` : null].filter(Boolean),
      scope: { teamId: saved.teamId, clientId: saved.clientId },
      summary: { title: saved.title, publishDate: saved.publishDate, status: saved.status },
    });
    return res.json({ success: true, item: saved });
  } catch (error) {
    console.error('Update content error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update content record.' });
  }
};

export const deleteContent = async (req, res) => {
  if (!requireDelete(req, res)) return;
  try {
    await initializeContentTable();
    const scoped = req.user?.role === 'team_lead';
    const previous = await pool.query(`SELECT item.title, item.status, item.team_id FROM content_calendar_items item WHERE item.id=$1 AND item.is_deleted=FALSE${scoped ? ` AND ${teamLeadContentScope('$2')}` : ''}`, scoped ? [req.params.id, req.user.id] : [req.params.id]);
    if (scoped && !previous.rowCount) return res.status(404).json({ success: false, message: 'Content record not found.' });
    await pool.query(`INSERT INTO content_calendar_items (id,is_deleted,content_data) VALUES ($1,TRUE,'{}'::jsonb)
      ON CONFLICT (id) DO UPDATE SET is_deleted=TRUE,updated_at=NOW()`, [req.params.id]);
    recordActivity(req, {
      module: 'Content Calendar', action: 'content_deleted', entityId: req.params.id,
      description: `Deleted content item ${previous.rows[0]?.title || req.params.id}.`, oldValue: previous.rows[0] || null,
    });
    const targetTeamId = previous.rows[0]?.team_id || '';
    emitDomainEvent({
      eventType: 'content:deleted',
      entityId: req.params.id,
      actorUserId: req.user?.id,
      rooms: ['role:super_admin', 'role:admin', 'role:employee', 'role:client', targetTeamId ? `team:${targetTeamId}` : null].filter(Boolean),
      scope: { teamId: targetTeamId },
    });
    return res.json({ success: true, message: 'Content deleted.' });
  } catch (error) {
    console.error('Delete content error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete content record.' });
  }
};

export const updateContentStatus = async (req, res) => {
  if (!requireCreateOrUpdate(req, res)) return;
  const status = String(req.body?.status || '');
  if (!ALLOWED_STATUSES.has(status)) return res.status(400).json({ success: false, message: 'Invalid content status.' });
  try {
    await initializeContentTable();
    const scoped = req.user?.role === 'team_lead';
    const current = await pool.query(`SELECT item.* FROM content_calendar_items item WHERE item.id=$1 AND item.is_deleted=FALSE${scoped ? ` AND ${teamLeadContentScope('$2')}` : ''}`, scoped ? [req.params.id, req.user.id] : [req.params.id]);
    if (!current.rowCount) return res.status(404).json({ success: false, message: 'Content record not found.' });
    const item = { ...current.rows[0].content_data, ...mapRow(current.rows[0]), status };
    const result = await pool.query(INSERT_SQL, [...saveValues(item), req.user?.id || null]);
    recordActivity(req, {
      module: 'Content Calendar', action: 'content_status_changed', entityId: req.params.id,
      description: `Changed content status from ${current.rows[0].status} to ${status}.`,
      oldValue: { status: current.rows[0].status }, newValue: { status },
    });
    notifyEmployeeCode(item.assignedEmployeeId, { type: 'content_status', title: 'Content status updated', body: `${item.title} is now ${status}.`, module: 'Content Calendar', entityId: item.id, targetRoute: 'content-calendar', excludeUserId: req.user?.id, dedupeKey: `content:${item.id}:status:${status}:${result.rows[0].updated_at}` });
    emitDomainEvent({
      eventType: 'content:updated',
      entityId: item.id,
      actorUserId: req.user?.id,
      rooms: ['role:super_admin', 'role:admin', 'role:employee', 'role:client', item.teamId ? `team:${item.teamId}` : null].filter(Boolean),
      scope: { teamId: item.teamId, clientId: item.clientId },
      summary: { title: item.title, publishDate: item.publishDate, status },
    });
    return res.json({ success: true, item: mapRow(result.rows[0]) });
  } catch (error) {
    console.error('Update content status error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update content status.' });
  }
};

export const updateContentApproval = async (req, res) => {
  if (!requireWriter(req, res)) return;
  const decision = String(req.body?.decision || '');
  if (!['Approved', 'Rejected'].includes(decision)) return res.status(400).json({ success: false, message: 'Approval decision must be Approved or Rejected.' });
  req.body = { status: decision };
  return updateContentStatus(req, res);
};
