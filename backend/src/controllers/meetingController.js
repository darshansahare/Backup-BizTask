import crypto from 'crypto';
import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import { notifyMeetingRecipients } from '../services/notificationService.js';
import pool from '../config/postgres.js';
import {
  acquireMeetingLock,
  getMeetingCache,
  invalidateMeetingCache,
  releaseMeetingLock,
  removeMeetingReminder,
  scheduleMeetingReminder,
  setMeetingCache,
} from '../services/meetingRedisService.js';

let initialized;
const initializeMeetingTables = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS client_management_records (
    id TEXT PRIMARY KEY,
    record_type TEXT NOT NULL CHECK (record_type IN ('client', 'onboarding')),
    payload JSONB NOT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    agenda TEXT NOT NULL DEFAULT '',
    organizer_id TEXT NOT NULL,
    organizer_name TEXT NOT NULL,
    participant_ids TEXT[] NOT NULL DEFAULT '{}',
    external_participants JSONB NOT NULL DEFAULT '[]'::jsonb,
    meeting_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    meeting_type TEXT NOT NULL CHECK (meeting_type IN ('Internal', 'Employee', 'Client')),
    mode TEXT NOT NULL CHECK (mode IN ('Online', 'In-person')),
    meeting_link TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Rescheduled', 'Completed', 'Cancelled')),
    notes TEXT NOT NULL DEFAULT '',
    team_id TEXT,
    team_name TEXT NOT NULL DEFAULT '',
    client_id TEXT,
    client_name TEXT NOT NULL DEFAULT '',
    project_id TEXT,
    project_name TEXT NOT NULL DEFAULT '',
    reminder TEXT NOT NULL DEFAULT 'No reminder',
    action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    cancellation_reason TEXT NOT NULL DEFAULT '',
    activity_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time > start_time)
  );
  CREATE INDEX IF NOT EXISTS meetings_date_status_idx ON meetings (meeting_date, status);
`));

const mapMeeting = (row) => ({
  id: row.id, title: row.title, description: row.description, agenda: row.agenda,
  organizerId: row.organizer_id, organizerName: row.organizer_name,
  participantIds: row.participant_ids || [], externalParticipants: row.external_participants || [],
  date: row.meeting_date instanceof Date ? row.meeting_date.toISOString().slice(0, 10) : String(row.meeting_date).slice(0, 10),
  startTime: String(row.start_time).slice(0, 5), endTime: String(row.end_time).slice(0, 5),
  type: row.meeting_type, mode: row.mode, meetingLink: row.meeting_link, location: row.location,
  status: row.status, notes: row.notes, teamId: row.team_id || '', teamName: row.team_name,
  clientId: row.client_id, clientName: row.client_name, projectId: row.project_id, projectName: row.project_name,
  reminder: row.reminder, actionItems: row.action_items || [], cancellationReason: row.cancellation_reason,
  activityHistory: row.activity_history || [], createdAt: row.created_at, updatedAt: row.updated_at,
});

const validMeeting = (meeting) => Boolean(
  meeting && String(meeting.title || '').trim() && String(meeting.agenda || '').trim() &&
  String(meeting.organizerId || '').trim() && String(meeting.organizerName || '').trim() &&
  /^\d{4}-\d{2}-\d{2}$/.test(meeting.date || '') &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(meeting.startTime || '') &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(meeting.endTime || '') && meeting.endTime > meeting.startTime &&
  ['Internal', 'Employee', 'Client'].includes(meeting.type) && ['Online', 'In-person'].includes(meeting.mode) &&
  Array.isArray(meeting.participantIds) && meeting.participantIds.length > 0 &&
  new Set(meeting.participantIds).size === meeting.participantIds.length &&
  ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'].includes(meeting.status || 'Scheduled') &&
  (meeting.mode !== 'Online' || /^https?:\/\//i.test(meeting.meetingLink || '')) &&
  (meeting.mode !== 'In-person' || String(meeting.location || '').trim()) &&
  (meeting.type !== 'Client' || meeting.clientId),
);

const insertValues = (m) => [
  m.id, m.title.trim(), m.description || m.agenda, m.agenda, m.organizerId, m.organizerName,
  m.participantIds, JSON.stringify(m.externalParticipants || []), m.date, m.startTime, m.endTime,
  m.type, m.mode, m.meetingLink || '', m.location || '', m.status || 'Scheduled', m.notes || '',
  m.teamId || null, m.teamName || '', m.clientId || null, m.clientName || '', m.projectId || null,
  m.projectName || '', m.reminder || 'No reminder', JSON.stringify(m.actionItems || []),
  m.cancellationReason || '', JSON.stringify(m.activityHistory || []),
];
const RETURNING = 'RETURNING *';
const UPSERT_SQL = `INSERT INTO meetings (id,title,description,agenda,organizer_id,organizer_name,participant_ids,external_participants,meeting_date,start_time,end_time,meeting_type,mode,meeting_link,location,status,notes,team_id,team_name,client_id,client_name,project_id,project_name,reminder,action_items,cancellation_reason,activity_history)
VALUES (${Array.from({ length: 27 }, (_, index) => `$${index + 1}`).join(',')})
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description, agenda=EXCLUDED.agenda,
organizer_id=EXCLUDED.organizer_id, organizer_name=EXCLUDED.organizer_name, participant_ids=EXCLUDED.participant_ids,
external_participants=EXCLUDED.external_participants, meeting_date=EXCLUDED.meeting_date, start_time=EXCLUDED.start_time,
end_time=EXCLUDED.end_time, meeting_type=EXCLUDED.meeting_type, mode=EXCLUDED.mode, meeting_link=EXCLUDED.meeting_link,
location=EXCLUDED.location, status=EXCLUDED.status, notes=EXCLUDED.notes, team_id=EXCLUDED.team_id, team_name=EXCLUDED.team_name,
client_id=EXCLUDED.client_id, client_name=EXCLUDED.client_name, project_id=EXCLUDED.project_id, project_name=EXCLUDED.project_name,
reminder=EXCLUDED.reminder, action_items=EXCLUDED.action_items, cancellation_reason=EXCLUDED.cancellation_reason,
activity_history=EXCLUDED.activity_history, updated_at=NOW() ${RETURNING}`;
const INSERT_SQL = UPSERT_SQL.slice(0, UPSERT_SQL.indexOf('\nON CONFLICT')) + ` ${RETURNING}`;

const checkConflicts = async (db, meeting, ignoredId) => {
  if (meeting.status === 'Cancelled' || meeting.status === 'Completed') return;
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [meeting.date]);
  const result = await db.query(`
    SELECT id, title, start_time, end_time FROM meetings
    WHERE meeting_date=$1 AND id<>$2 AND status IN ('Scheduled','Rescheduled')
      AND participant_ids && $3::text[] AND start_time < $5::time AND end_time > $4::time
    LIMIT 10
  `, [meeting.date, ignoredId || '', meeting.participantIds, meeting.startTime, meeting.endTime]);
  if (result.rows.length) {
    const error = new Error(`Scheduling conflict with ${result.rows.map((row) => row.title).join(', ')}.`);
    error.status = 409;
    throw error;
  }
};

const writeMeeting = async (meeting, ignoreId = '', isCreate = false) => {
  const lockValue = crypto.randomUUID();
  const lockDate = meeting.date;
  const acquired = await acquireMeetingLock(lockDate, lockValue);
  if (!acquired) { const error = new Error('Another meeting is being scheduled for this date. Please retry.'); error.status = 409; throw error; }
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await checkConflicts(db, meeting, ignoreId);
    const result = await db.query(isCreate ? INSERT_SQL : UPSERT_SQL, insertValues(meeting));
    await db.query('COMMIT');
    const saved = mapMeeting(result.rows[0]);
    await invalidateMeetingCache();
    await scheduleMeetingReminder(saved);
    return saved;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); await releaseMeetingLock(lockDate, lockValue); }
};

const teamLeadMeetingScope = (user) => {
  const userId = String(user.id).replace(/'/g, "''");
  return `(
    meetings.organizer_id = '${userId}'
    OR meetings.organizer_id = (SELECT lead.employee_code FROM employees lead WHERE lead.user_id='${userId}'::uuid LIMIT 1)
    OR meetings.team_id IN (SELECT lead.team_id FROM employees lead WHERE lead.user_id='${userId}'::uuid AND lead.team_id IS NOT NULL)
    OR meetings.participant_ids && ARRAY(SELECT member.employee_code FROM employees lead JOIN employees member ON member.team_id=lead.team_id WHERE lead.user_id='${userId}'::uuid)
  )`;
};

const clientMeetingId = async (userId) => {
  const result = await pool.query(`SELECT record.id FROM client_management_records record JOIN users ON LOWER(record.payload->>'email')=LOWER(users.email)
    WHERE users.id=$1 AND record.record_type='client' AND record.deleted=FALSE LIMIT 1`, [userId]);
  return result.rows[0]?.id || null;
};

const isEligibleParticipant = async (participantIds) => {
  if (!Array.isArray(participantIds) || participantIds.length === 0) return false;
  const clientIds = participantIds.filter((id) => String(id).startsWith('client:')).map((id) => String(id).slice(7));
  const accountIds = participantIds.filter((id) => !String(id).startsWith('client:')).map(String);
  const result = accountIds.length
    ? await pool.query(
        `SELECT COALESCE(e.employee_code, u.id::text) AS participant_id
         FROM users u
         LEFT JOIN LATERAL (
           SELECT employee_code FROM employees e0
           WHERE e0.user_id = u.id OR LOWER(e0.email) = LOWER(u.email)
           ORDER BY (e0.user_id = u.id) DESC LIMIT 1
         ) e ON TRUE
         WHERE u."accountStatus" = 'Active' AND u.role IN ('employee','team_lead','super_admin')
           AND (u.id::text = ANY($1::text[]) OR e.employee_code = ANY($1::text[]))`,
        [accountIds],
      )
    : { rows: [] };
  const valid = new Set(result.rows.map((row) => row.participant_id));
  if (clientIds.length) {
    const clients = await pool.query(
      `SELECT 'client:' || record.id AS participant_id
       FROM client_management_records record
       JOIN users u ON LOWER(u.email) = LOWER(record.payload->>'email')
       WHERE record.record_type = 'client' AND record.deleted = FALSE
         AND u.role = 'client' AND u."accountStatus" = 'Active'
         AND LOWER(COALESCE(record.payload->>'status','')) IN ('approved','active')
         AND record.id = ANY($1::text[])`,
      [clientIds],
    );
    clients.rows.forEach((row) => valid.add(row.participant_id));
  }
  return participantIds.every((id) => valid.has(String(id)));
};

export const getMeetingParticipants = async (req, res) => {
  if (req.user?.role !== 'team_lead') {
    return res.status(403).json({ success: false, message: 'Only Team Leads can browse the organization meeting participant directory.' });
  }
  try {
    await initializeMeetingTables();
    const accounts = await pool.query(
      `SELECT COALESCE(e.employee_code, u.id::text) AS id,
              COALESCE(e.full_name, u."fullName") AS full_name,
              e.designation, e.department,
              CASE u.role WHEN 'team_lead' THEN 'Team Lead' WHEN 'super_admin' THEN 'Super Admin' ELSE 'Employee' END AS role
       FROM users u
       LEFT JOIN LATERAL (
         SELECT employee_code, full_name, designation, department FROM employees e0
         WHERE e0.user_id = u.id OR LOWER(e0.email) = LOWER(u.email)
         ORDER BY (e0.user_id = u.id) DESC LIMIT 1
       ) e ON TRUE
       WHERE u."accountStatus" = 'Active' AND u.role IN ('employee','team_lead','super_admin')
       ORDER BY CASE u.role WHEN 'super_admin' THEN 0 WHEN 'team_lead' THEN 1 ELSE 2 END, full_name`,
    );
    const clientRows = await pool.query(
      `SELECT 'client:' || record.id AS id,
              COALESCE(NULLIF(record.payload->>'contactName',''), NULLIF(record.payload->>'companyName',''), record.id) AS full_name,
              record.payload->>'companyName' AS company_name
       FROM client_management_records record
       JOIN users u ON LOWER(u.email) = LOWER(record.payload->>'email')
       WHERE record.record_type = 'client' AND record.deleted = FALSE
         AND u.role = 'client' AND u."accountStatus" = 'Active'
         AND LOWER(COALESCE(record.payload->>'status','')) IN ('approved','active')
       ORDER BY full_name`,
    );
    const participants = [
      ...accounts.rows.map((row) => ({
        id: row.id, fullName: row.full_name, role: row.role,
        designation: row.designation || row.role, department: row.department || '',
        initials: String(row.full_name || '').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(),
      })),
      ...clientRows.rows.map((row) => ({
        id: row.id, fullName: row.full_name, role: 'Client',
        designation: row.company_name || 'Client', department: '',
        initials: String(row.full_name || '').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(),
      })),
    ];
    return res.json({ success: true, participants });
  } catch (error) {
    console.error('Get meeting participants error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load meeting participants.' });
  }
};

const findMeetingForUser = async (id, user) => {
  if (user?.role === 'team_lead') return pool.query(`SELECT * FROM meetings WHERE id=$1 AND ${teamLeadMeetingScope(user)}`, [id]);
  if (user?.role === 'client') {
    const clientId = await clientMeetingId(user.id);
    if (!clientId) return { rowCount: 0, rows: [] };
    return pool.query("SELECT * FROM meetings WHERE id=$1 AND ((client_id=$2 AND meeting_type='Client') OR participant_ids @> ARRAY[$3]::text[])", [id, clientId, `client:${clientId}`]);
  }
  return pool.query('SELECT * FROM meetings WHERE id=$1', [id]);
};

export const getMeetings = async (req, res) => {
  try {
    await initializeMeetingTables();
    const scoped = req.user?.role === 'team_lead' || req.user?.role === 'client';
    const cached = scoped ? null : await getMeetingCache('all');
    if (cached) return res.json({ success: true, meetings: cached });
    let result;
    if (req.user?.role === 'team_lead') result = await pool.query(`SELECT * FROM meetings WHERE ${teamLeadMeetingScope(req.user)} ORDER BY meeting_date, start_time`);
    else if (req.user?.role === 'client') {
      const clientId = await clientMeetingId(req.user.id);
      result = clientId ? await pool.query("SELECT * FROM meetings WHERE (client_id=$1 AND meeting_type='Client') OR participant_ids @> ARRAY[$2]::text[] ORDER BY meeting_date,start_time", [clientId, `client:${clientId}`]) : { rows: [] };
    } else result = await pool.query('SELECT * FROM meetings ORDER BY meeting_date,start_time');
    const meetings = result.rows.map(mapMeeting);
    if (!scoped) await setMeetingCache('all', meetings);
    return res.json({ success: true, meetings });
  } catch (error) {
    console.error('Get meetings error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load meetings.' });
  }
};

export const getMeeting = async (req, res) => {
  try {
    await initializeMeetingTables();
    const scoped = req.user?.role === 'team_lead';
    const cached = scoped ? null : await getMeetingCache(`id:${req.params.id}`);
    if (cached) return res.json({ success: true, meeting: cached });
    const result = await findMeetingForUser(req.params.id, req.user);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Meeting not found.' });
    const meeting = mapMeeting(result.rows[0]);
    if (!scoped) await setMeetingCache(`id:${req.params.id}`, meeting);
    return res.json({ success: true, meeting });
  } catch (error) {
    console.error('Get meeting error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load meeting.' });
  }
};

export const getMeetingDashboardMetrics = async (req, res) => {
  try {
    await initializeMeetingTables();
    const scoped = req.user?.role === 'team_lead';
    const isClient = req.user?.role === 'client';
    const cached = scoped || isClient ? null : await getMeetingCache('dashboard');
    if (cached) return res.json({ success: true, metrics: cached });
    const clientId = isClient ? await clientMeetingId(req.user.id) : null;
    const result = await pool.query(`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status IN ('Scheduled','Rescheduled') AND meeting_date >= CURRENT_DATE)::int AS upcoming,
        COUNT(*) FILTER (WHERE status='Completed')::int AS completed,
        COUNT(*) FILTER (WHERE status='Cancelled')::int AS cancelled
      FROM meetings${scoped ? ` WHERE ${teamLeadMeetingScope(req.user)}` : isClient ? " WHERE client_id=$1 AND meeting_type='Client'" : ''}
    `, isClient ? [clientId || ''] : []);
    const metrics = result.rows[0];
    if (!scoped && !isClient) await setMeetingCache('dashboard', metrics);
    return res.json({ success: true, metrics });
  } catch (error) {
    console.error('Meeting dashboard metrics error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load meeting dashboard metrics.' });
  }
};

export const createMeeting = async (req, res) => {
  if (req.user?.role === 'client') return res.status(403).json({ success: false, message: 'Clients can view their scheduled meetings but cannot create organization meetings.' });
  const meeting = { ...req.body, id: '', status: 'Scheduled' };
  if (!validMeeting(meeting)) return res.status(400).json({ success: false, message: 'Meeting details are invalid.' });
  try {
    await initializeMeetingTables();
    if (!(await isEligibleParticipant(meeting.participantIds))) {
      return res.status(400).json({ success: false, message: 'One or more meeting participants are invalid or inactive.' });
    }
    if (req.user?.role === 'team_lead' && meeting.teamId) {
      const allowedTeam = await pool.query(`SELECT 1 FROM employees WHERE user_id=$1 AND team_id=$2
        UNION ALL SELECT 1 FROM teams WHERE "teamLeadId"=$1 AND id::text=$2 LIMIT 1`, [req.user.id, String(meeting.teamId || '')]);
      if (!allowedTeam.rowCount) return res.status(403).json({ success: false, message: 'Team leads can schedule meetings only for their assigned team.' });
    }
    let saved;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      meeting.id = `MTG-${crypto.randomUUID()}`;
      try {
        saved = await writeMeeting(meeting, '', true);
        break;
      } catch (error) {
        if (error.code !== '23505') throw error;
        if (attempt === 2) {
          error.status = 503;
          error.message = 'Could not allocate a unique meeting ID. Please retry.';
          throw error;
        }
      }
    }
    recordActivity(req, {
      module: 'Meetings', action: 'meeting_created', entityId: saved.id,
      description: `Created meeting ${saved.title}.`, newValue: { title: saved.title, date: saved.date, status: saved.status, type: saved.type, teamId: saved.teamId, clientId: saved.clientId, projectId: saved.projectId },
    });
    notifyMeetingRecipients(saved, {
      type: 'meeting_scheduled', title: 'Meeting scheduled', body: `${saved.title} is scheduled for ${saved.date} at ${saved.startTime}.`,
      module: 'Meetings', entityId: saved.id, targetRoute: 'meetings', excludeUserId: req.user?.id,
      dedupeKey: `meeting:${saved.id}:created`,
    });
    return res.status(201).json({ success: true, meeting: saved });
  } catch (error) {
    console.error('Create meeting error:', error);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'Failed to create meeting.' });
  }
};

export const updateMeeting = async (req, res) => {
  if (req.user?.role === 'client') return res.status(403).json({ success: false, message: 'Clients cannot modify scheduled meetings.' });
  const meeting = { ...req.body, id: req.params.id };
  if (!validMeeting(meeting)) return res.status(400).json({ success: false, message: 'Meeting details are invalid.' });
  try {
    await initializeMeetingTables();
    if (!(await isEligibleParticipant(meeting.participantIds))) {
      return res.status(400).json({ success: false, message: 'One or more meeting participants are invalid or inactive.' });
    }
    const previousResult = await findMeetingForUser(meeting.id, req.user);
    if (req.user?.role === 'team_lead' && !previousResult.rowCount) return res.status(404).json({ success: false, message: 'Meeting not found.' });
    if (req.user?.role === 'team_lead' && meeting.teamId) {
      const allowedTeam = await pool.query(`SELECT 1 FROM employees WHERE user_id=$1 AND team_id=$2
        UNION ALL SELECT 1 FROM teams WHERE "teamLeadId"=$1 AND id::text=$2 LIMIT 1`, [req.user.id, String(meeting.teamId || '')]);
      if (!allowedTeam.rowCount) return res.status(403).json({ success: false, message: 'Meeting must remain within your assigned team.' });
    } else if (req.user?.role === 'team_lead') {
      const organizer = previousResult.rows[0]?.organizer_id;
      const ownsMeeting = organizer === req.user.id || (await pool.query(
        'SELECT 1 FROM employees WHERE user_id=$1 AND employee_code=$2 LIMIT 1',
        [req.user.id, organizer],
      )).rowCount > 0;
      if (!ownsMeeting) return res.status(403).json({ success: false, message: 'You can only edit your own meeting without a team assignment.' });
    }
    const saved = await writeMeeting(meeting, meeting.id);
    recordActivity(req, {
      module: 'Meetings', action: previousResult.rowCount ? 'meeting_updated' : 'meeting_created', entityId: saved.id,
      description: `${previousResult.rowCount ? 'Updated' : 'Created'} meeting ${saved.title}.`,
      oldValue: previousResult.rowCount ? { title: previousResult.rows[0].title, date: previousResult.rows[0].meeting_date, status: previousResult.rows[0].status } : null,
      newValue: { title: saved.title, date: saved.date, status: saved.status, type: saved.type, teamId: saved.teamId, clientId: saved.clientId, projectId: saved.projectId },
    });
    notifyMeetingRecipients(saved, {
      type: 'meeting_updated', title: 'Meeting updated', body: `${saved.title} details were updated for ${saved.date}.`,
      module: 'Meetings', entityId: saved.id, targetRoute: 'meetings', excludeUserId: req.user?.id,
      dedupeKey: `meeting:${saved.id}:updated:${saved.updatedAt || Date.now()}`,
    });
    return res.json({ success: true, meeting: saved });
  } catch (error) {
    console.error('Update meeting error:', error);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'Failed to update meeting.' });
  }
};

export const deleteMeeting = async (req, res) => {
  if (req.user?.role === 'client') return res.status(403).json({ success: false, message: 'Clients cannot delete scheduled meetings.' });
  try {
    await initializeMeetingTables();
    const previous = await findMeetingForUser(req.params.id, req.user);
    if (req.user?.role === 'team_lead' && !previous.rowCount) return res.status(404).json({ success: false, message: 'Meeting not found.' });
    const result = await pool.query('DELETE FROM meetings WHERE id=$1 RETURNING id', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Meeting not found.' });
    await removeMeetingReminder(req.params.id);
    await invalidateMeetingCache();
    recordActivity(req, {
      module: 'Meetings', action: 'meeting_deleted', entityId: result.rows[0].id,
      description: `Deleted meeting ${previous.rows[0]?.title || result.rows[0].id}.`, oldValue: previous.rows[0] || null,
    });
    if (previous.rows[0]) notifyMeetingRecipients({ ...previous.rows[0], participantIds: [], organizerId: previous.rows[0].organizer_id, organizerName: previous.rows[0].organizer_name }, {
      type: 'meeting_cancelled', title: 'Meeting cancelled', body: `${previous.rows[0].title} was cancelled.`,
      module: 'Meetings', entityId: req.params.id, targetRoute: 'meetings', excludeUserId: req.user?.id,
      dedupeKey: `meeting:${req.params.id}:deleted`,
    });
    return res.json({ success: true, message: 'Meeting deleted.' });
  } catch (error) {
    console.error('Delete meeting error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete meeting.' });
  }
};

export const updateMeetingStatus = async (req, res) => {
  if (req.user?.role === 'client') return res.status(403).json({ success: false, message: 'Clients cannot modify scheduled meetings.' });
  const status = String(req.body?.status || '');
  if (!['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid meeting status.' });
  try {
    await initializeMeetingTables();
    const existing = await findMeetingForUser(req.params.id, req.user);
    if (!existing.rowCount) return res.status(404).json({ success: false, message: 'Meeting not found.' });
    const next = { ...mapMeeting(existing.rows[0]), status };
    const meeting = await writeMeeting(next, next.id);
    recordActivity(req, {
      module: 'Meetings', action: 'meeting_status_changed', entityId: meeting.id,
      description: `Changed meeting status from ${existing.rows[0].status} to ${status}.`,
      oldValue: { status: existing.rows[0].status }, newValue: { status },
    });
    notifyMeetingRecipients(meeting, {
      type: status === 'Cancelled' ? 'meeting_cancelled' : 'meeting_status',
      title: status === 'Cancelled' ? 'Meeting cancelled' : 'Meeting status updated',
      body: `${meeting.title} is now ${status}.`, module: 'Meetings', entityId: meeting.id,
      targetRoute: 'meetings', excludeUserId: req.user?.id,
      dedupeKey: `meeting:${meeting.id}:status:${status}:${Date.now()}`,
    });
    return res.json({ success: true, meeting });
  } catch (error) {
    console.error('Update meeting status error:', error);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'Failed to update meeting status.' });
  }
};

export const updateMeetingParticipants = async (req, res) => {
  if (req.user?.role === 'client') return res.status(403).json({ success: false, message: 'Clients cannot modify meeting participants.' });
  const action = req.body?.action;
  const participantIds = Array.isArray(req.body?.participantIds) ? req.body.participantIds.map(String) : [];
  if (!['add', 'remove'].includes(action) || !participantIds.length) return res.status(400).json({ success: false, message: 'Specify add/remove and participantIds.' });
  try {
    await initializeMeetingTables();
    const result = await findMeetingForUser(req.params.id, req.user);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Meeting not found.' });
    const meeting = mapMeeting(result.rows[0]);
    meeting.participantIds = action === 'add'
      ? [...new Set([...meeting.participantIds, ...participantIds])]
      : meeting.participantIds.filter((id) => !participantIds.includes(id));
    if (!meeting.participantIds.length) return res.status(400).json({ success: false, message: 'A meeting must have at least one participant.' });
    if (!(await isEligibleParticipant(meeting.participantIds))) {
      return res.status(400).json({ success: false, message: 'One or more meeting participants are invalid or inactive.' });
    }
    const saved = await writeMeeting(meeting, meeting.id);
    recordActivity(req, {
      module: 'Meetings', action: 'meeting_participants_changed', entityId: saved.id,
      description: `Updated participants for meeting ${saved.title}.`,
      oldValue: { participantIds: result.rows[0].participant_ids }, newValue: { participantIds: saved.participantIds },
    });
    notifyMeetingRecipients(saved, {
      type: 'meeting_updated', title: 'Meeting participants updated', body: `Participants for ${saved.title} were updated.`,
      module: 'Meetings', entityId: saved.id, targetRoute: 'meetings', excludeUserId: req.user?.id,
      dedupeKey: `meeting:${saved.id}:participants:${Date.now()}`,
    });
    return res.json({ success: true, meeting: saved });
  } catch (error) {
    console.error('Update meeting participants error:', error);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'Failed to update participants.' });
  }
};
