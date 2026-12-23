import crypto from 'node:crypto';
import 'dotenv/config';
import pool from '../config/postgres.js';
import { recordActivity } from '../services/activityLogService.js';
import { emitDomainEvent, SOCKET_EVENTS } from '../services/socketService.js';
import { formatPgDate, isValidDateString } from '../utils/orgDateTime.js';

const ALLOWED_STATUSES = new Set(['Planned', 'Active', 'On Hold', 'Completed', 'Archived']);
const WRITE_ROLES = new Set(['super_admin', 'admin']);

const mapProjectRow = (row) => ({
  id: row.id,
  name: row.projectName,
  projectName: row.projectName,
  description: row.description || '',
  clientId: row.clientCode || (row.clientId ? String(row.clientId) : null),
  clientName: row.clientName || '',
  teamId: row.teamId || '',
  teamName: row.teamName || '',
  managerEmployeeCode: row.managerEmployeeCode || '',
  managerName: row.managerName || '',
  startDate: row.startDate ? formatPgDate(row.startDate) : '',
  dueDate: row.dueDate ? formatPgDate(row.dueDate) : '',
  budget: Number(row.budget || 0),
  status: row.status || 'Active',
  progress: Number(row.progress || 0),
  milestones: Array.isArray(row.milestones) ? row.milestones : [],
  deliverables: Array.isArray(row.deliverables) ? row.deliverables : [],
  archived: Boolean(row.archived),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const listProjects = async (req, res) => {
  try {
    const role = req.user?.role;
    let result;
    if (role === 'super_admin' || role === 'admin') {
      result = await pool.query(
        'SELECT * FROM projects WHERE COALESCE(archived, FALSE) = FALSE ORDER BY "createdAt" DESC',
      );
    } else if (role === 'team_lead') {
      result = await pool.query(
        `SELECT DISTINCT p.* FROM projects p
         WHERE COALESCE(p.archived, FALSE) = FALSE
           AND (
             p."teamId" IN (SELECT e.team_id FROM employees e WHERE e.user_id = $1 AND e.team_id IS NOT NULL)
             OR EXISTS (SELECT 1 FROM tasks t WHERE t."projectId" = p.id AND t."teamLeadId" = $1)
           )
         ORDER BY p."createdAt" DESC`,
        [req.user.id],
      );
    } else if (role === 'employee') {
      result = await pool.query(
        `SELECT DISTINCT p.* FROM projects p
         WHERE COALESCE(p.archived, FALSE) = FALSE
           AND (
             p."teamId" IN (SELECT e.team_id FROM employees e WHERE e.user_id = $1 AND e.team_id IS NOT NULL)
             OR EXISTS (
               SELECT 1 FROM tasks t JOIN employees e ON LOWER(t."assignedEmployee") = LOWER(e.full_name)
               WHERE t."projectId" = p.id AND e.user_id = $1
             )
           )
         ORDER BY p."createdAt" DESC`,
        [req.user.id],
      );
    } else if (role === 'client') {
      result = await pool.query(
        `SELECT p.* FROM projects p
         WHERE COALESCE(p.archived, FALSE) = FALSE
           AND p."clientCode" IN (
             SELECT r.id FROM client_management_records r
             JOIN users u ON LOWER(r.payload->>'email') = LOWER(u.email)
             WHERE r.record_type = 'client' AND r.deleted = FALSE AND u.id = $1
           )
         ORDER BY p."createdAt" DESC`,
        [req.user.id],
      );
    } else {
      return res.status(403).json({ success: false, message: 'Not authorized to view projects.' });
    }

    return res.json({ success: true, projects: result.rows.map(mapProjectRow) });
  } catch (error) {
    console.error('List projects error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load projects.' });
  }
};

export const createProject = async (req, res) => {
  if (!WRITE_ROLES.has(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Only Super Admin or Admin can create projects.' });
  }
  try {
    const body = req.body || {};
    const projectName = String(body.projectName || body.name || '').trim();
    const startDate = String(body.startDate || '').trim();
    const dueDate = String(body.dueDate || body.endDate || '').trim();
    const status = ALLOWED_STATUSES.has(body.status) ? body.status : 'Active';

    if (!projectName) {
      return res.status(400).json({ success: false, message: 'Project name is required.' });
    }
    if (startDate && !isValidDateString(startDate)) {
      return res.status(400).json({ success: false, message: 'Invalid project start date.' });
    }
    if (dueDate && !isValidDateString(dueDate)) {
      return res.status(400).json({ success: false, message: 'Invalid project due date.' });
    }
    if (startDate && dueDate && startDate > dueDate) {
      return res.status(400).json({ success: false, message: 'Project start date cannot be later than its due date.' });
    }

    const id = crypto.randomUUID();
    const result = await pool.query(
      `INSERT INTO projects (
        id, "projectName", description, "clientCode", "clientName", "teamId", "teamName",
        "managerEmployeeCode", "managerName", "startDate", "dueDate", budget, status,
        progress, milestones, deliverables, "createdBy"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz, $12, $13, $14, $15::jsonb, $16::jsonb, $17
      ) RETURNING *`,
      [
        id,
        projectName,
        String(body.description || '').trim(),
        body.clientId ? String(body.clientId) : null,
        String(body.clientName || '').trim(),
        body.teamId ? String(body.teamId) : null,
        String(body.teamName || '').trim(),
        body.managerEmployeeCode ? String(body.managerEmployeeCode) : null,
        String(body.managerName || '').trim(),
        startDate ? `${startDate}T00:00:00.000Z` : null,
        dueDate ? `${dueDate}T00:00:00.000Z` : null,
        Number(body.budget || 0),
        status,
        Math.min(100, Math.max(0, Number(body.progress || 0))),
        JSON.stringify(Array.isArray(body.milestones) ? body.milestones : []),
        JSON.stringify(Array.isArray(body.deliverables) ? body.deliverables : []),
        req.user.id,
      ],
    );

    const project = mapProjectRow(result.rows[0]);
    recordActivity(req, {
      module: 'Project Management',
      action: 'project_created',
      entityId: project.id,
      description: `Created project ${project.projectName}.`,
      newValue: { projectName: project.projectName, clientId: project.clientId, teamId: project.teamId, status: project.status },
    });
    emitDomainEvent({
      eventType: SOCKET_EVENTS.PROJECT_CREATED || 'project:created',
      entityId: project.id,
      actorUserId: req.user.id,
      rooms: [
        'org:management',
        project.teamId ? `team:${project.teamId}` : null,
        project.clientId ? `client:${project.clientId}` : null,
      ].filter(Boolean),
      scope: { teamId: project.teamId, clientId: project.clientId },
      summary: { projectName: project.projectName, status: project.status },
    });

    return res.status(201).json({ success: true, project });
  } catch (error) {
    console.error('Create project error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create project.' });
  }
};

export const updateProject = async (req, res) => {
  if (!WRITE_ROLES.has(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Only Super Admin or Admin can update projects.' });
  }
  try {
    const existingRes = await pool.query('SELECT * FROM projects WHERE id = $1 LIMIT 1', [req.params.id]);
    if (!existingRes.rowCount) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }
    const existing = mapProjectRow(existingRes.rows[0]);
    const body = req.body || {};
    const projectName = String(body.projectName || body.name || existing.projectName).trim();
    const startDate = body.startDate !== undefined ? String(body.startDate || '').trim() : existing.startDate;
    const dueDate = body.dueDate !== undefined ? String(body.dueDate || '').trim() : existing.dueDate;
    const status = body.status !== undefined ? String(body.status) : existing.status;

    if (!projectName || !ALLOWED_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: 'Valid project name and status are required.' });
    }
    if ((startDate && !isValidDateString(startDate)) || (dueDate && !isValidDateString(dueDate))) {
      return res.status(400).json({ success: false, message: 'Invalid project date.' });
    }
    if (startDate && dueDate && startDate > dueDate) {
      return res.status(400).json({ success: false, message: 'Project start date cannot be later than its due date.' });
    }

    const result = await pool.query(
      `UPDATE projects SET
        "projectName" = $1,
        description = $2,
        "clientCode" = $3,
        "clientName" = $4,
        "teamId" = $5,
        "teamName" = $6,
        "managerEmployeeCode" = $7,
        "managerName" = $8,
        "startDate" = $9::timestamptz,
        "dueDate" = $10::timestamptz,
        budget = $11,
        status = $12,
        progress = $13,
        milestones = $14::jsonb,
        deliverables = $15::jsonb,
        archived = $16,
        "updatedAt" = NOW()
      WHERE id = $17
      RETURNING *`,
      [
        projectName,
        body.description !== undefined ? String(body.description || '').trim() : existing.description,
        body.clientId !== undefined ? (body.clientId ? String(body.clientId) : null) : existing.clientId,
        body.clientName !== undefined ? String(body.clientName || '').trim() : existing.clientName,
        body.teamId !== undefined ? (body.teamId ? String(body.teamId) : null) : existing.teamId,
        body.teamName !== undefined ? String(body.teamName || '').trim() : existing.teamName,
        body.managerEmployeeCode !== undefined ? (body.managerEmployeeCode ? String(body.managerEmployeeCode) : null) : existing.managerEmployeeCode,
        body.managerName !== undefined ? String(body.managerName || '').trim() : existing.managerName,
        startDate ? `${startDate}T00:00:00.000Z` : null,
        dueDate ? `${dueDate}T00:00:00.000Z` : null,
        body.budget !== undefined ? Number(body.budget || 0) : existing.budget,
        status,
        body.progress !== undefined ? Math.min(100, Math.max(0, Number(body.progress || 0))) : existing.progress,
        JSON.stringify(Array.isArray(body.milestones) ? body.milestones : existing.milestones),
        JSON.stringify(Array.isArray(body.deliverables) ? body.deliverables : existing.deliverables),
        body.archived !== undefined ? Boolean(body.archived) : existing.archived,
        req.params.id,
      ],
    );

    const updated = mapProjectRow(result.rows[0]);
    recordActivity(req, {
      module: 'Project Management',
      action: 'project_updated',
      entityId: updated.id,
      description: `Updated project ${updated.projectName}.`,
      oldValue: { status: existing.status, progress: existing.progress },
      newValue: { status: updated.status, progress: updated.progress },
    });
    emitDomainEvent({
      eventType: SOCKET_EVENTS.PROJECT_UPDATED || 'project:updated',
      entityId: updated.id,
      actorUserId: req.user.id,
      rooms: [
        'org:management',
        updated.teamId ? `team:${updated.teamId}` : null,
        updated.clientId ? `client:${updated.clientId}` : null,
      ].filter(Boolean),
      scope: { teamId: updated.teamId, clientId: updated.clientId },
      summary: { projectName: updated.projectName, status: updated.status, progress: updated.progress },
    });

    return res.json({ success: true, project: updated });
  } catch (error) {
    console.error('Update project error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update project.' });
  }
};

export const archiveProject = async (req, res) => {
  if (!WRITE_ROLES.has(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Only Super Admin or Admin can archive projects.' });
  }
  try {
    const result = await pool.query(
      `UPDATE projects SET archived = TRUE, status = 'Archived', "updatedAt" = NOW() WHERE id = $1 RETURNING *`,
      [req.params.id],
    );
    if (!result.rowCount) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }
    const archived = mapProjectRow(result.rows[0]);
    emitDomainEvent({
      eventType: SOCKET_EVENTS.PROJECT_ARCHIVED || 'project:archived',
      entityId: archived.id,
      actorUserId: req.user.id,
      rooms: ['org:management', archived.teamId ? `team:${archived.teamId}` : null].filter(Boolean),
      summary: { projectName: archived.projectName, status: 'Archived' },
    });
    return res.json({ success: true, project: archived });
  } catch (error) {
    console.error('Archive project error:', error);
    return res.status(500).json({ success: false, message: 'Failed to archive project.' });
  }
};
