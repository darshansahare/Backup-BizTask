import crypto from 'node:crypto';
import pool from '../config/postgres.js';
import { recordActivity } from '../services/activityLogService.js';
import { notifyAdmins, notifyUsersByEmail } from '../services/notificationService.js';
import { emitDomainEvent } from '../services/socketService.js';
import { getOrgToday, isValidDateString } from '../utils/orgDateTime.js';

const ADMIN_ROLES = new Set(['super_admin', 'admin']);

const normalizeStatus = (raw) => {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'approved') return 'Approved';
  if (lower === 'rejected') return 'Rejected';
  return 'Pending Approval';
};

const isPendingStatusValue = (raw) => {
  const lower = String(raw || '').trim().toLowerCase();
  return lower === 'pending' || lower === 'pending approval' || lower === 'pending_approval';
};

const mapWorkRequestRow = (row) => {
  const payload = row.payload || {};
  const status = normalizeStatus(row.status || payload.status);
  const reviewNote = row.review_note || payload.reviewNote || payload.reviewerNote || '';
  return {
    ...payload,
    id: row.id,
    clientId: row.client_id || payload.clientId || '',
    clientName: row.client_name || payload.clientName || '',
    clientEmail: row.client_email || payload.clientEmail || '',
    status,
    reviewedBy: row.reviewed_by || payload.reviewedBy || null,
    reviewedByName: row.reviewed_by_name || payload.reviewedByName || '',
    reviewedAt: row.reviewed_at || payload.reviewedAt || null,
    reviewNote,
    reviewerNote: reviewNote,
    createdAt: row.created_at || payload.submittedAt || null,
    updatedAt: row.updated_at || null,
  };
};

const resolveClient = async (userId) => {
  const result = await pool.query(
    `SELECT record.id,
            record.payload->>'companyName' AS company_name,
            record.payload->>'email' AS email
     FROM client_management_records record
     JOIN users ON LOWER(record.payload->>'email') = LOWER(users.email)
     WHERE users.id = $1 AND record.record_type = 'client' AND record.deleted = FALSE
     LIMIT 1`,
    [userId],
  );
  return result.rows[0] || null;
};

const validDate = (value) => isValidDateString(value);

export const listClientWorkRequests = async (req, res) => {
  try {
    const client = await resolveClient(req.user.id);
    if (!client) {
      return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    }
    const result = await pool.query(
      `SELECT wr.*,
              c.payload->>'companyName' AS client_name,
              c.payload->>'email' AS client_email
       FROM client_work_requests wr
       LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
       WHERE wr.client_id = $1
       ORDER BY wr.created_at DESC`,
      [client.id],
    );
    return res.json({ success: true, requests: result.rows.map(mapWorkRequestRow) });
  } catch (error) {
    console.error('List client work requests error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load work requests.' });
  }
};

export const listAdminClientWorkRequests = async (req, res) => {
  if (!ADMIN_ROLES.has(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Admin or Super Admin access is required.' });
  }
  try {
    const statusParam = String(req.query?.status || 'all').trim();
    const lowerStatus = statusParam.toLowerCase();
    let whereClause = '';
    let params = [];
    if (isPendingStatusValue(lowerStatus)) {
      whereClause = `WHERE LOWER(wr.status) IN ('pending', 'pending approval', 'pending_approval')`;
    } else if (lowerStatus === 'approved' || lowerStatus === 'rejected') {
      whereClause = `WHERE LOWER(wr.status) = $1`;
      params = [lowerStatus];
    }
    const result = await pool.query(
      `SELECT wr.*,
              c.payload->>'companyName' AS client_name,
              c.payload->>'email' AS client_email
       FROM client_work_requests wr
       LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
       ${whereClause}
       ORDER BY wr.created_at DESC`,
      params,
    );
    return res.json({ success: true, requests: result.rows.map(mapWorkRequestRow) });
  } catch (error) {
    console.error('List admin client work requests error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load client work requests.' });
  }
};

export const listScopedClientWorkRequests = async (req, res) => {
  const role = req.user?.role;
  if (ADMIN_ROLES.has(role)) {
    return listAdminClientWorkRequests(req, res);
  }
  if (role === 'client') {
    return listClientWorkRequests(req, res);
  }
  try {
    if (role === 'team_lead') {
      const result = await pool.query(
        `WITH lead_info AS (
           SELECT e.employee_code, e.team_id
           FROM employees e
           WHERE e.user_id = $1
           LIMIT 1
         ),
         lead_teams AS (
           SELECT team_id AS id FROM lead_info WHERE team_id IS NOT NULL
           UNION
           SELECT t.id::text AS id
           FROM teams t, lead_info l
           WHERE t."teamLeadId" = l.employee_code OR t."teamLeadId" = $1::text
         )
         SELECT DISTINCT wr.*,
                c.payload->>'companyName' AS client_name,
                c.payload->>'email' AS client_email
         FROM client_work_requests wr
         LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
         WHERE (
           c.payload->>'assignedTeamId' IN (SELECT id FROM lead_teams)
           OR wr.payload->>'assignedTeamId' IN (SELECT id FROM lead_teams)
           OR wr.payload->>'teamId' IN (SELECT id FROM lead_teams)
           OR EXISTS (
             SELECT 1 FROM tasks t
             WHERE (t."teamLeadId" = $1::text OR t."teamId"::text IN (SELECT id FROM lead_teams))
               AND (
                 t."clientCode" = wr.client_id
                 OR t."clientId"::text = wr.client_id
                 OR (wr.payload->>'projectId' IS NOT NULL AND t."projectId"::text = wr.payload->>'projectId')
                 OR (wr.payload->>'linkedTaskId' IS NOT NULL AND (t."taskId" = wr.payload->>'linkedTaskId' OR t.id::text = wr.payload->>'linkedTaskId'))
               )
           )
         )
         ORDER BY wr.created_at DESC`,
        [req.user.id],
      );
      return res.json({ success: true, requests: result.rows.map(mapWorkRequestRow) });
    }

    if (role === 'employee') {
      const result = await pool.query(
        `WITH emp_info AS (
           SELECT e.employee_code, e.full_name, e.team_id
           FROM employees e
           WHERE e.user_id = $1
           LIMIT 1
         )
         SELECT DISTINCT wr.*,
                c.payload->>'companyName' AS client_name,
                c.payload->>'email' AS client_email
         FROM client_work_requests wr
         LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
         CROSS JOIN emp_info emp
         WHERE (
           LOWER(COALESCE(wr.payload->>'assignedEmployee', '')) = LOWER(emp.full_name)
           OR EXISTS (
             SELECT 1 FROM tasks t
             WHERE LOWER(COALESCE(t."assignedEmployee", '')) = LOWER(emp.full_name)
               AND (
                 (wr.payload->>'linkedTaskId' IS NOT NULL AND (t."taskId" = wr.payload->>'linkedTaskId' OR t.id::text = wr.payload->>'linkedTaskId'))
                 OR (wr.payload->>'projectId' IS NOT NULL AND t."projectId"::text = wr.payload->>'projectId')
                 OR t."clientCode" = wr.client_id
                 OR t."clientId"::text = wr.client_id
                 OR LOWER(COALESCE(t."clientName", '')) = LOWER(COALESCE(c.payload->>'companyName', ''))
               )
           )
         )
         ORDER BY wr.created_at DESC`,
        [req.user.id],
      );
      return res.json({ success: true, requests: result.rows.map(mapWorkRequestRow) });
    }

    return res.status(403).json({ success: false, message: 'Not authorized to view work requests.' });
  } catch (error) {
    console.error('List scoped client work requests error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load scoped work requests.' });
  }
};

export const getClientWorkRequest = async (req, res) => {
  try {
    if (ADMIN_ROLES.has(req.user?.role)) {
      const result = await pool.query(
        `SELECT wr.*,
                c.payload->>'companyName' AS client_name,
                c.payload->>'email' AS client_email
         FROM client_work_requests wr
         LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
         WHERE wr.id = $1`,
        [req.params.id],
      );
      if (!result.rowCount) return res.status(404).json({ success: false, message: 'Work request not found.' });
      return res.json({ success: true, request: mapWorkRequestRow(result.rows[0]) });
    }

    if (req.user?.role !== 'client') {
      return res.status(403).json({ success: false, message: 'Not authorized to view this work request.' });
    }

    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const result = await pool.query(
      `SELECT wr.*,
              c.payload->>'companyName' AS client_name,
              c.payload->>'email' AS client_email
       FROM client_work_requests wr
       LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
       WHERE wr.id = $1 AND wr.client_id = $2`,
      [req.params.id, client.id],
    );
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Work request not found.' });
    return res.json({ success: true, request: mapWorkRequestRow(result.rows[0]) });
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
  if (
    !title ||
    title.length > 200 ||
    !description ||
    description.length > 10000 ||
    !validDate(requestedDeadline) ||
    !['High', 'Medium', 'Low'].includes(priority)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide a title, description, valid requested deadline, and priority.',
    });
  }
  try {
    const client = await resolveClient(req.user.id);
    if (!client) {
      return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    }
    const id = `WR-${crypto.randomUUID()}`;
    const payload = {
      id,
      clientId: client.id,
      clientName: client.company_name,
      clientEmail: client.email || '',
      projectId: body.projectId || null,
      projectName: String(body.projectName || ''),
      title,
      description,
      requestedDeadline,
      priority,
      attachments: Array.isArray(body.attachments) ? body.attachments.slice(0, 20) : [],
      submittedAt: new Date().toISOString(),
      submittedDate: getOrgToday(),
      status: 'Pending Approval',
      reviewNote: '',
      reviewerNote: '',
      linkedTaskId: null,
    };

    const insertRes = await pool.query(
      `INSERT INTO client_work_requests (id, client_id, status, payload)
       VALUES ($1, $2, 'Pending Approval', $3::jsonb)
       RETURNING *`,
      [id, client.id, JSON.stringify(payload)],
    );
    const saved = mapWorkRequestRow({
      ...insertRes.rows[0],
      client_name: client.company_name,
      client_email: client.email,
    });

    recordActivity(req, {
      module: 'Client Work Requests',
      action: 'client_work_request_created',
      entityId: id,
      description: `${client.company_name} submitted work request ${id}.`,
      newValue: { title, status: 'Pending Approval', clientId: client.id },
    });
    notifyAdmins(
      {
        type: 'client_work_request',
        title: `New client work request: ${id}`,
        body: `${client.company_name} submitted "${title}" for review.`,
        module: 'Client Management',
        entityId: id,
        targetRoute: 'clients',
        dedupeKey: `client-work-request:${id}`,
      },
      req.user.id,
    );
    emitDomainEvent({
      eventType: 'work_request:created',
      entityId: id,
      actorUserId: req.user.id,
      rooms: ['org:management', 'role:team_lead', 'org:authenticated', `client:${client.id}`],
      scope: { clientId: client.id },
      summary: { id, title, status: 'Pending Approval', clientName: client.company_name },
    });

    return res.status(201).json({ success: true, request: saved });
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
  if (
    !title ||
    title.length > 200 ||
    !description ||
    description.length > 10000 ||
    !validDate(requestedDeadline) ||
    !['High', 'Medium', 'Low'].includes(priority)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide a title, description, valid requested deadline, and priority.',
    });
  }
  try {
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const prior = await pool.query(
      'SELECT * FROM client_work_requests WHERE id = $1 AND client_id = $2',
      [req.params.id, client.id],
    );
    if (!prior.rowCount) return res.status(404).json({ success: false, message: 'Work request not found.' });
    const currentStatus = normalizeStatus(prior.rows[0].status || prior.rows[0].payload?.status);
    if (currentStatus !== 'Pending Approval') {
      return res.status(409).json({ success: false, message: 'Only pending work requests can be edited.' });
    }
    const payload = {
      ...prior.rows[0].payload,
      title,
      description,
      requestedDeadline,
      priority,
      projectId: body.projectId || null,
      projectName: String(body.projectName || ''),
      attachments: Array.isArray(body.attachments) ? body.attachments.slice(0, 20) : [],
      status: 'Pending',
    };
    const updated = await pool.query(
      'UPDATE client_work_requests SET payload = $3::jsonb, updated_at = NOW() WHERE id = $1 AND client_id = $2 RETURNING *',
      [req.params.id, client.id, JSON.stringify(payload)],
    );
    return res.json({ success: true, request: mapWorkRequestRow(updated.rows[0]) });
  } catch (error) {
    console.error('Update client work request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update work request.' });
  }
};

export const deleteClientWorkRequest = async (req, res) => {
  try {
    const client = await resolveClient(req.user.id);
    if (!client) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
    const result = await pool.query(
      `DELETE FROM client_work_requests
       WHERE id = $1 AND client_id = $2 AND status IN ('Pending', 'Pending Approval')
       RETURNING id`,
      [req.params.id, client.id],
    );
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Pending work request not found.' });
    recordActivity(req, {
      module: 'Client Work Requests',
      action: 'client_work_request_deleted',
      entityId: req.params.id,
      description: `Deleted pending work request ${req.params.id}.`,
    });
    return res.json({ success: true });
  } catch (error) {
    console.error('Delete client work request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete work request.' });
  }
};

async function reviewWorkRequest(req, res, targetStatus) {
  if (!ADMIN_ROLES.has(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Only Admin or Super Admin can review work requests.' });
  }

  const requestId = String(req.params.id || '').trim();
  const reviewNote = String(req.body?.reviewNote ?? req.body?.reason ?? '').trim();

  if (targetStatus === 'Rejected' && !reviewNote) {
    return res.status(400).json({ success: false, message: 'A rejection reason is required.' });
  }
  if (reviewNote.length > 2000) {
    return res.status(400).json({ success: false, message: 'Review note cannot exceed 2000 characters.' });
  }

  const db = await pool.connect();
  let updatedRow;
  let clientEmail = '';
  let clientName = '';
  try {
    await db.query('BEGIN');
    const existingRes = await db.query(
      `SELECT wr.*,
              c.payload->>'companyName' AS client_name,
              c.payload->>'email' AS client_email
       FROM client_work_requests wr
       LEFT JOIN client_management_records c ON c.id = wr.client_id AND c.record_type = 'client'
       WHERE wr.id = $1
       FOR UPDATE OF wr`,
      [requestId],
    );
    if (!existingRes.rowCount) {
      await db.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Work request not found.' });
    }

    const existing = existingRes.rows[0];
    const currentStatus = normalizeStatus(existing.status || existing.payload?.status);
    if (currentStatus !== 'Pending Approval') {
      await db.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `This work request has already been ${currentStatus.toLowerCase()}.`,
      });
    }

    const reviewerName = req.user.username || req.user.name || req.user.email || 'Administrator';
    const reviewedAt = new Date().toISOString();
    const nextPayload = {
      ...(existing.payload || {}),
      status: targetStatus,
      reviewedBy: req.user.id,
      reviewedByName: reviewerName,
      reviewedAt,
      reviewNote,
      reviewerNote: reviewNote,
    };

    const updRes = await db.query(
      `UPDATE client_work_requests
       SET status = $1,
           reviewed_by = $2,
           reviewed_by_name = $3,
           reviewed_at = $4::timestamptz,
           review_note = $5,
           payload = $6::jsonb,
           updated_at = NOW()
       WHERE id = $7 AND LOWER(status) IN ('pending', 'pending approval', 'pending_approval')
       RETURNING *`,
      [targetStatus, req.user.id, reviewerName, reviewedAt, reviewNote, JSON.stringify(nextPayload), requestId],
    );

    if (!updRes.rowCount) {
      await db.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Work request was already reviewed by another administrator.',
      });
    }

    await db.query('COMMIT');
    updatedRow = updRes.rows[0];
    clientEmail = existing.client_email || existing.payload?.clientEmail || '';
    clientName = existing.client_name || existing.payload?.clientName || '';
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    console.error(`Review work request (${targetStatus}) error:`, error);
    return res.status(500).json({ success: false, message: 'Failed to update work request.' });
  } finally {
    db.release();
  }

  const mapped = mapWorkRequestRow({
    ...updatedRow,
    client_name: clientName,
    client_email: clientEmail,
  });

  recordActivity(req, {
    module: 'Client Work Requests',
    action: targetStatus === 'Approved' ? 'client_work_request_approved' : 'client_work_request_rejected',
    entityId: mapped.id,
    description: `${targetStatus} work request ${mapped.id} (${mapped.title}).`,
    oldValue: { status: 'Pending Approval' },
    newValue: { status: targetStatus, reviewNote: mapped.reviewNote },
  });

  if (clientEmail) {
    notifyUsersByEmail(
      [clientEmail],
      {
        type: targetStatus === 'Approved' ? 'work_request_approved' : 'work_request_rejected',
        title: `Work request ${targetStatus.toLowerCase()}: ${mapped.title}`,
        body:
          targetStatus === 'Approved'
            ? `Your work request "${mapped.title}" was approved.${mapped.reviewNote ? ` Note: ${mapped.reviewNote}` : ''}`
            : `Your work request "${mapped.title}" was rejected. Reason: ${mapped.reviewNote}`,
        module: 'Client Work Requests',
        entityId: mapped.id,
        targetRoute: 'work-requests',
        dedupeKey: `work-request:${mapped.id}:${targetStatus}`,
      },
      req.user.id,
    );
  }

  emitDomainEvent({
    eventType: targetStatus === 'Approved' ? 'work_request:approved' : 'work_request:rejected',
    entityId: mapped.id,
    actorUserId: req.user.id,
    rooms: ['org:management', 'role:team_lead', 'org:authenticated', mapped.clientId ? `client:${mapped.clientId}` : null].filter(Boolean),
    scope: { clientId: mapped.clientId, status: targetStatus },
    summary: { id: mapped.id, title: mapped.title, status: targetStatus },
  });

  return res.json({ success: true, request: mapped });
}

export const approveClientWorkRequest = (req, res) => reviewWorkRequest(req, res, 'Approved');
export const rejectClientWorkRequest = (req, res) => reviewWorkRequest(req, res, 'Rejected');
