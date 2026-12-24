import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import pool from '../config/postgres.js';
let initialized;
const initializeLeadTable = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS sales_leads (
    id TEXT PRIMARY KEY,
    assigned_rep_code TEXT REFERENCES employees(employee_code) ON DELETE SET NULL,
    stage TEXT NOT NULL CHECK (stage IN ('New', 'Contacted', 'Interested', 'Converted', 'Lost')),
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_leads_assigned_rep_code_fkey') THEN
      ALTER TABLE sales_leads ADD CONSTRAINT sales_leads_assigned_rep_code_fkey
        FOREIGN KEY (assigned_rep_code) REFERENCES employees(employee_code) ON DELETE SET NULL;
    END IF;
  END $$
`));

const mapRow = (row) => ({ ...row.payload, id: row.id, stage: row.stage });
const validLead = (lead) => Boolean(
  lead && typeof lead === 'object' &&
  String(lead.companyName || '').trim() &&
  String(lead.contactPerson || '').trim() &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(lead.email || '').trim()) &&
  Array.isArray(lead.services) &&
  ['New', 'Contacted', 'Interested', 'Converted', 'Lost'].includes(lead.stage),
);

export const listLeads = async (_req, res) => {
  try {
    await initializeLeadTable();
    const result = await pool.query('SELECT id, stage, payload FROM sales_leads ORDER BY created_at DESC, id');
    return res.json({ success: true, leads: result.rows.map(mapRow) });
  } catch (error) {
    console.error('List leads error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load leads from Neon.' });
  }
};

export const createLead = async (req, res) => {
  const lead = req.body;
  if (!validLead(lead) || !String(lead.id || '').trim()) {
    return res.status(400).json({ success: false, message: 'Lead id, company, contact, valid email, services, and a valid stage are required.' });
  }
  try {
    await initializeLeadTable();
    const result = await pool.query(`
      INSERT INTO sales_leads (id, assigned_rep_code, stage, payload)
      VALUES ($1, CASE WHEN EXISTS (SELECT 1 FROM employees WHERE employee_code = $2) THEN $2 ELSE NULL END, $3, $4::jsonb)
      RETURNING id, stage, payload
    `, [lead.id, lead.assignedRepId || null, lead.stage, JSON.stringify(lead)]);
    recordActivity(req, {
      module: 'Sales Pipeline', action: 'lead_created', entityId: lead.id,
      description: `Created lead for ${lead.companyName}.`, newValue: { companyName: lead.companyName, stage: lead.stage, assignedRepId: lead.assignedRepId || null },
    });
    return res.status(201).json({ success: true, lead: mapRow(result.rows[0]) });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ success: false, message: 'A lead with this id already exists.' });
    console.error('Create lead error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create lead in Neon.' });
  }
};

export const updateLead = async (req, res) => {
  const id = String(req.params.id || '').trim();
  const lead = req.body;
  if (!id || !validLead(lead) || lead.id !== id) {
    return res.status(400).json({ success: false, message: 'A matching lead id and valid lead fields are required.' });
  }
  try {
    await initializeLeadTable();
    const previous = await pool.query('SELECT payload, stage FROM sales_leads WHERE id=$1', [id]);
    const result = await pool.query(`
      INSERT INTO sales_leads (id, assigned_rep_code, stage, payload)
      VALUES ($1, CASE WHEN EXISTS (SELECT 1 FROM employees WHERE employee_code = $2) THEN $2 ELSE NULL END, $3, $4::jsonb)
      ON CONFLICT (id) DO UPDATE SET assigned_rep_code = EXCLUDED.assigned_rep_code,
        stage = EXCLUDED.stage, payload = EXCLUDED.payload, updated_at = NOW()
      RETURNING id, stage, payload
    `, [id, lead.assignedRepId || null, lead.stage, JSON.stringify(lead)]);
    recordActivity(req, {
      module: 'Sales Pipeline', action: previous.rowCount ? 'lead_updated' : 'lead_created', entityId: id,
      description: `${previous.rowCount ? 'Updated' : 'Created'} lead for ${lead.companyName}.`, oldValue: previous.rows[0]?.payload || null,
      newValue: { companyName: lead.companyName, stage: lead.stage, assignedRepId: lead.assignedRepId || null },
    });
    return res.json({ success: true, lead: mapRow(result.rows[0]) });
  } catch (error) {
    console.error('Update lead error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update lead in Neon.' });
  }
};

export const changeLeadStage = async (req, res) => {
  const id = String(req.params.id || '').trim();
  const stage = String(req.body?.stage || '').trim();
  const allowed = ['New', 'Contacted', 'Interested', 'Converted', 'Lost'];
  if (!allowed.includes(stage)) return res.status(400).json({ success: false, message: 'Invalid lead stage.' });
  try {
    await initializeLeadTable();
    const previous = await pool.query('SELECT payload, stage FROM sales_leads WHERE id=$1', [id]);
    if (!previous.rowCount) return res.status(404).json({ success: false, message: 'Lead not found.' });
    const result = await pool.query(`
      UPDATE sales_leads
      SET stage = $2, payload = jsonb_set(payload, '{stage}', to_jsonb($2::text)), updated_at = NOW()
      WHERE id = $1
      RETURNING id, stage, payload
    `, [id, stage]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Lead not found.' });
    recordActivity(req, {
      module: 'Sales Pipeline', action: 'lead_stage_changed', entityId: id,
      description: `Changed lead stage from ${previous.rows[0].stage} to ${stage}.`,
      oldValue: { stage: previous.rows[0].stage }, newValue: { stage },
    });
    return res.json({ success: true, lead: mapRow(result.rows[0]) });
  } catch (error) {
    console.error('Change lead stage error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update lead stage.' });
  }
};
