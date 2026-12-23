import crypto from 'node:crypto';
import pool from '../config/postgres.js';
import { recordActivity } from '../services/activityLogService.js';
import { notifyAdmins } from '../services/notificationService.js';
import { getOrgToday, isValidDateString } from '../utils/orgDateTime.js';

let initialized;
const init = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS client_management_records (
    id TEXT PRIMARY KEY, record_type TEXT NOT NULL CHECK (record_type IN ('client','onboarding')),
    payload JSONB NOT NULL, deleted BOOLEAN NOT NULL DEFAULT FALSE, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS client_work_requests (
    id TEXT PRIMARY KEY,
    client_id TEXT NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS client_work_requests_client_idx ON client_work_requests(client_id, created_at DESC);
`));

const resolveClient = async (userId) => {
  const result = await pool.query(`SELECT record.id,record.payload->>'companyName' AS company_name FROM client_management_records record
    JOIN users ON LOWER(record.payload->>'email')=LOWER(users.email)
    WHERE users.id=$1 AND record.record_type='client' AND record.deleted=FALSE LIMIT 1`, [userId]);
  return result.rows[0] || null;
};
const validDate = (value) => isValidDateString(value);

export const listClientWorkRequests = async (req, res) => {
  try {
    await init();
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const result = await pool.query('SELECT id,payload FROM client_work_requests WHERE client_id=$1 ORDER BY created_at DESC', [client.id]);
    return res.json({ success: true, requests: result.rows.map((row) => ({ ...row.payload, id: row.id })) });
  } catch (error) {
    console.error('List client work requests error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load work requests.' });
  }
};

export const getClientWorkRequest = async (req, res) => {
  try {
    await init();
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const result = await pool.query('SELECT id,payload FROM client_work_requests WHERE id=$1 AND client_id=$2', [req.params.id, client.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Work request not found.' });
    return res.json({ success: true, request: { ...result.rows[0].payload, id: result.rows[0].id } });
  } catch (error) {
    console.error('Get client work request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load work request.' });
  }
};

export const createClientWorkRequest = async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const requestedDeadline = String(body.requestedDeadline || '');
  const priority = String(body.priority || 'Medium');
  if (!title || title.length > 200 || !description || description.length > 10000 || !validDate(requestedDeadline) || !['High', 'Medium', 'Low'].includes(priority)) {
    return res.status(400).json({ success: false, message: 'Provide a title, description, valid requested deadline, and priority.' });
  }
  try {
    await init();
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const id = `WR-${crypto.randomUUID()}`;
    const payload = {
      id, clientId: client.id, clientName: client.company_name, projectId: body.projectId || null,
      projectName: String(body.projectName || ''), title, description, requestedDeadline, priority,
      attachments: Array.isArray(body.attachments) ? body.attachments.slice(0, 20) : [],
      submittedAt: new Date().toISOString(), submittedDate: getOrgToday(),
      status: 'Pending Approval', reviewerNote: '', linkedTaskId: null,
    };
    await pool.query('INSERT INTO client_work_requests(id,client_id,payload) VALUES($1,$2,$3::jsonb)', [id, client.id, JSON.stringify(payload)]);
    recordActivity(req, { module: 'Client Work Requests', action: 'client_work_request_created', entityId: id, description: `${client.company_name} submitted work request ${id}.` });
    notifyAdmins({ type: 'client_work_request', title: `New client work request: ${id}`, body: `${client.company_name} submitted "${title}" for review.`, module: 'Task Management', entityId: id, targetRoute: 'tasks', dedupeKey: `client-work-request:${id}` }, req.user.id);
    return res.status(201).json({ success: true, request: payload });
  } catch (error) {
    console.error('Create client work request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit work request.' });
  }
};

export const updateClientWorkRequest = async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const requestedDeadline = String(body.requestedDeadline || '');
  const priority = String(body.priority || 'Medium');
  if (!title || title.length > 200 || !description || description.length > 10000 || !validDate(requestedDeadline) || !['High', 'Medium', 'Low'].includes(priority)) {
    return res.status(400).json({ success: false, message: 'Provide a title, description, valid requested deadline, and priority.' });
  }
  try {
    await init();
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const prior = await pool.query('SELECT payload FROM client_work_requests WHERE id=$1 AND client_id=$2', [req.params.id, client.id]);
    if (!prior.rowCount) return res.status(404).json({ success: false, message: 'Work request not found.' });
    if (prior.rows[0].payload.status !== 'Pending Approval') return res.status(409).json({ success: false, message: 'Only pending work requests can be edited.' });
    const payload = { ...prior.rows[0].payload, title, description, requestedDeadline, priority, projectId: body.projectId || null, projectName: String(body.projectName || ''), attachments: Array.isArray(body.attachments) ? body.attachments.slice(0, 20) : [] };
    await pool.query('UPDATE client_work_requests SET payload=$3::jsonb,updated_at=NOW() WHERE id=$1 AND client_id=$2', [req.params.id, client.id, JSON.stringify(payload)]);
    return res.json({ success: true, request: payload });
  } catch (error) {
    console.error('Update client work request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update work request.' });
  }
};

export const deleteClientWorkRequest = async (req, res) => {
  try {
    await init();
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const result = await pool.query("DELETE FROM client_work_requests WHERE id=$1 AND client_id=$2 AND payload->>'status'='Pending Approval' RETURNING id", [req.params.id, client.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Pending work request not found.' });
    recordActivity(req, { module: 'Client Work Requests', action: 'client_work_request_deleted', entityId: req.params.id, description: `Deleted pending work request ${req.params.id}.` });
    return res.json({ success: true });
  } catch (error) {
    console.error('Delete client work request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete work request.' });
  }
};
