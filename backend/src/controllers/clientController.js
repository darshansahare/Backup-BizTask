import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import { notifyAdmins } from '../services/notificationService.js';
import { emitDomainEvent, SOCKET_EVENTS } from '../services/socketService.js';
import pool from '../config/postgres.js';
let initialized;
const init = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS client_management_records (
    id TEXT PRIMARY KEY,
    record_type TEXT NOT NULL CHECK (record_type IN ('client', 'onboarding')),
    payload JSONB NOT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`));
const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const listClientRecords = async (req, res) => {
  try {
    await init();
    const scoped = req.user?.role === 'team_lead';
    const isClient = req.user?.role === 'client';
    const result = await pool.query(`SELECT record.id, record.record_type, record.payload, record.deleted FROM client_management_records record
      WHERE ${isClient ? `(record.record_type='client' AND LOWER(record.payload->>'email')=LOWER((SELECT email FROM users WHERE id=$1)))` : scoped ? `(record.record_type <> 'client' OR EXISTS (
        SELECT 1 FROM tasks task WHERE task."teamLeadId"=$1 AND (task."clientCode"=record.id OR task."clientId"::text=record.id OR LOWER(task."clientName")=LOWER(record.payload->>'companyName'))
      ) OR record.payload->>'assignedTeamId' IN (SELECT employee.team_id FROM employees employee WHERE employee.user_id=$1))` : 'TRUE'}
      ORDER BY record.id`, scoped || isClient ? [req.user.id] : []);
    return res.json({ success: true, records: result.rows.map((row) => ({ id: row.id, type: row.record_type, payload: row.payload, deleted: row.deleted })) });
  } catch (error) {
    console.error('List client records error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load client records.' });
  }
};

export const saveClientRecord = async (req, res) => {
  const id = String(req.params.id || '').trim();
  const type = req.body?.type;
  const payload = req.body?.payload;
  if (!id || !['client', 'onboarding'].includes(type) || !payload || payload.id !== id) {
    return res.status(400).json({ success: false, message: 'A matching record id, type, and payload are required.' });
  }
  if (type === 'client' && (!String(payload.companyName || '').trim() || !validEmail(String(payload.email || '').trim()))) {
    return res.status(400).json({ success: false, message: 'Client company name and valid email are required.' });
  }
  if (type === 'onboarding' && !['Pending', 'Approved', 'Rejected'].includes(payload.approvalStatus)) {
    return res.status(400).json({ success: false, message: 'Invalid onboarding approval status.' });
  }
  try {
    await init();
    const previous = await pool.query('SELECT record_type, payload, deleted FROM client_management_records WHERE id=$1', [id]);
    const result = await pool.query(`
      INSERT INTO client_management_records (id, record_type, payload, deleted)
      VALUES ($1, $2, $3::jsonb, FALSE)
      ON CONFLICT (id) DO UPDATE SET record_type = EXCLUDED.record_type, payload = EXCLUDED.payload, deleted = FALSE, updated_at = NOW()
      RETURNING id, record_type, payload
    `, [id, type, JSON.stringify(payload)]);
    recordActivity(req, {
      module: type === 'client' ? 'Clients' : 'Clients',
      action: previous.rowCount && !previous.rows[0].deleted ? 'client_record_updated' : 'client_record_created',
      entityId: id,
      description: `${previous.rowCount && !previous.rows[0].deleted ? 'Updated' : 'Created'} ${type} record ${id}.`,
      oldValue: previous.rowCount && !previous.rows[0].deleted ? previous.rows[0].payload : null,
      newValue: result.rows[0].payload,
    });
    if (type === 'onboarding' && (!previous.rowCount || previous.rows[0].deleted)) notifyAdmins({
      type: 'client_onboarding', title: 'Client onboarding submitted',
      body: `${payload.companyName || 'A client'} onboarding request is awaiting review.`,
      module: 'Clients', entityId: id, targetRoute: 'clients', targetOptions: { initialTab: 'onboarding' },
      dedupeKey: `onboarding:${id}:created`,
    }, req.user?.id);
    emitDomainEvent({
      eventType: previous.rowCount && !previous.rows[0].deleted ? SOCKET_EVENTS.CLIENT_UPDATED : SOCKET_EVENTS.CLIENT_CREATED,
      entityId: id,
      actorUserId: req.user?.id,
      rooms: ['org:management', 'role:team_lead', `client:${id}`],
      scope: { type },
      summary: { id, type },
    });

    return res.json({ success: true, record: { id, type: result.rows[0].record_type, payload: result.rows[0].payload } });
  } catch (error) {
    console.error('Save client record error:', error);
    return res.status(500).json({ success: false, message: 'Failed to save client record.' });
  }
};

export const deleteClientRecord = async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id) return res.status(400).json({ success: false, message: 'Record id is required.' });
  try {
    await init();
    const previous = await pool.query('SELECT payload FROM client_management_records WHERE id=$1 AND deleted=FALSE', [id]);
    await pool.query(`
      INSERT INTO client_management_records (id, record_type, payload, deleted)
      VALUES ($1, 'client', jsonb_build_object('id', $1::text), TRUE)
      ON CONFLICT (id) DO UPDATE SET deleted = TRUE, updated_at = NOW()
    `, [id]);
    recordActivity(req, {
      module: 'Clients', action: 'client_record_deleted', entityId: id,
      description: `Deleted client record ${id}.`, oldValue: previous.rows[0]?.payload || null,
    });
    return res.json({ success: true, message: 'Client deleted.' });
  } catch (error) {
    console.error('Delete client error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete client.' });
  }
};
