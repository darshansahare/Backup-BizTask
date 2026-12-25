import crypto from 'node:crypto';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import 'dotenv/config';
import { recordActivity } from '../services/activityLogService.js';
import { notifyUsersByEmail } from '../services/notificationService.js';
import pool from '../config/postgres.js';
import { formatPgDate, getOrgToday, isValidDateString } from '../utils/orgDateTime.js';
let initialized;
export const initializeInvoiceTables = () => (initialized ||= pool.query(`
  CREATE TABLE IF NOT EXISTS client_management_records (
    id TEXT PRIMARY KEY,
    record_type TEXT NOT NULL CHECK (record_type IN ('client', 'onboarding')),
    payload JSONB NOT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS invoice_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number TEXT NOT NULL UNIQUE,
    client_id TEXT NOT NULL,
    client_name TEXT NOT NULL,
    project_id TEXT,
    project_name TEXT NOT NULL DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'INR',
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    billing_name TEXT NOT NULL DEFAULT '',
    billing_email TEXT NOT NULL DEFAULT '',
    billing_address TEXT NOT NULL DEFAULT '',
    line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    discount_type TEXT NOT NULL DEFAULT 'amount',
    discount_value NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_label TEXT NOT NULL DEFAULT '',
    tax_rate NUMERIC(8,3) NOT NULL DEFAULT 0,
    subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
    discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    payment_terms TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    client_record_id TEXT,
    status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Issued','Unpaid','Partially Paid','Paid','Overdue','Cancelled')),
    timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
    reminder_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT invoice_records_client_record_fk FOREIGN KEY (client_record_id) REFERENCES client_management_records(id) ON DELETE SET NULL
  );
  ALTER TABLE invoice_records ADD COLUMN IF NOT EXISTS client_record_id TEXT;
  ALTER TABLE invoice_records ADD COLUMN IF NOT EXISTS reminder_history JSONB NOT NULL DEFAULT '[]'::jsonb;
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='invoice_records_client_record_fk') THEN
      ALTER TABLE invoice_records ADD CONSTRAINT invoice_records_client_record_fk FOREIGN KEY (client_record_id) REFERENCES client_management_records(id) ON DELETE SET NULL;
    END IF;
  END $$;
  CREATE INDEX IF NOT EXISTS invoice_records_client_idx ON invoice_records (client_id) WHERE deleted_at IS NULL;
  CREATE INDEX IF NOT EXISTS invoice_records_due_idx ON invoice_records (due_date, status) WHERE deleted_at IS NULL;
  CREATE TABLE IF NOT EXISTS invoice_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoice_records(id) ON DELETE RESTRICT,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    payment_date DATE NOT NULL,
    method TEXT NOT NULL,
    reference TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );
  ALTER TABLE invoice_payments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
  CREATE INDEX IF NOT EXISTS invoice_payments_invoice_idx ON invoice_payments (invoice_id, payment_date, created_at);
`));

const WRITE_ROLES = new Set(['super_admin', 'admin']);
const validDate = (value) => isValidDateString(String(value || ''));
const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const requireWriter = (req, res) => {
  if (WRITE_ROLES.has(req.user?.role)) return true;
  res.status(403).json({ success: false, message: 'Only administrators can manage invoices and payments.' });
  return false;
};

const rowToInvoice = (row) => ({
  id: row.id,
  invoiceNumber: row.invoice_number,
  clientId: row.client_id,
  clientName: row.client_name,
  projectId: row.project_id,
  projectName: row.project_name,
  currency: row.currency,
  issueDate: String(row.issue_date).slice(0, 10),
  dueDate: String(row.due_date).slice(0, 10),
  billingName: row.billing_name,
  billingEmail: row.billing_email,
  billingAddress: row.billing_address,
  lineItems: row.line_items || [],
  discountType: row.discount_type,
  discountValue: Number(row.discount_value),
  taxLabel: row.tax_label,
  taxRate: Number(row.tax_rate),
  subtotal: Number(row.subtotal),
  discountAmount: Number(row.discount_amount),
  taxAmount: Number(row.tax_amount),
  totalAmount: Number(row.total_amount),
  amountPaid: Number(row.amount_paid || 0),
  status: row.status,
  paymentTerms: row.payment_terms,
  notes: row.notes,
  paymentHistory: row.payment_history || [],
  reminderHistory: row.reminder_history || [],
  timeline: row.timeline || [],
});

const SELECT_INVOICES = `SELECT invoice.*, COALESCE(payment_totals.amount_paid,0) AS amount_paid,
  COALESCE(payment_rows.payment_history,'[]'::jsonb) AS payment_history
  FROM invoice_records invoice
  LEFT JOIN LATERAL (SELECT SUM(amount) amount_paid FROM invoice_payments WHERE invoice_id=invoice.id AND deleted_at IS NULL) payment_totals ON TRUE
  LEFT JOIN LATERAL (SELECT jsonb_agg(jsonb_build_object('id',id,'amount',amount,'date',payment_date,'method',method,'reference',reference,'notes',notes,'isMock',false) ORDER BY payment_date,created_at) payment_history FROM invoice_payments WHERE invoice_id=invoice.id AND deleted_at IS NULL) payment_rows ON TRUE`;

const getClientScope = async (user) => {
  const result = await pool.query(`SELECT record.id FROM users
    JOIN client_management_records record ON record.record_type='client' AND record.deleted=FALSE
      AND LOWER(record.payload->>'email')=LOWER(users.email)
    WHERE users.id=$1 LIMIT 1`, [user.id]);
  return result.rows[0]?.id || null;
};

const loadInvoice = async (id, user) => {
  const params = [id];
  let scope = 'invoice.id=$1 AND invoice.deleted_at IS NULL';
  if (user.role === 'client') {
    const clientId = await getClientScope(user);
    if (!clientId) return null;
    params.push(clientId);
    scope += ' AND invoice.client_id=$2 AND invoice.status NOT IN (\'Draft\',\'Cancelled\')';
  } else if (!WRITE_ROLES.has(user.role)) return null;
  const result = await pool.query(`${SELECT_INVOICES} WHERE ${scope}`, params);
  return result.rows[0] ? rowToInvoice(result.rows[0]) : null;
};

const normalizePayload = (body, prior = {}) => {
  const clientId = String(body.clientId ?? prior.clientId ?? '').trim();
  const clientName = String(body.clientName ?? prior.clientName ?? '').trim();
  const issueDate = String(body.issueDate ?? prior.issueDate ?? '').trim();
  const dueDate = String(body.dueDate ?? prior.dueDate ?? '').trim();
  const lineItems = Array.isArray(body.lineItems) ? body.lineItems : prior.lineItems;
  if (!clientId || !clientName || !validDate(issueDate) || !validDate(dueDate) || dueDate < issueDate || !Array.isArray(lineItems) || lineItems.length === 0) {
    throw new Error('Client, valid issue and due dates, and at least one line item are required.');
  }
  const normalizedItems = lineItems.map((line) => {
    const quantity = Number(line.quantity);
    const unitPrice = Number(line.unitPrice);
    if (!String(line.description || '').trim() || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('Each invoice line needs a description, positive quantity, and valid unit price.');
    return { id: String(line.id || crypto.randomUUID()), description: String(line.description).trim(), quantity, unitPrice: roundMoney(unitPrice) };
  });
  const subtotal = roundMoney(normalizedItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0));
  const discountType = body.discountType ?? prior.discountType ?? 'amount';
  const discountValue = Number(body.discountValue ?? prior.discountValue ?? 0);
  const taxRate = Number(body.taxRate ?? prior.taxRate ?? 0);
  if (!['amount', 'percent'].includes(discountType) || !Number.isFinite(discountValue) || discountValue < 0 || (discountType === 'percent' && discountValue > 100) || !Number.isFinite(taxRate) || taxRate < 0) throw new Error('Discount and tax settings are invalid.');
  const discountAmount = roundMoney(Math.min(subtotal, discountType === 'percent' ? subtotal * discountValue / 100 : discountValue));
  const taxAmount = roundMoney((subtotal - discountAmount) * taxRate / 100);
  return {
    clientId, clientName,
    projectId: String(body.projectId ?? prior.projectId ?? ''),
    projectName: String(body.projectName ?? prior.projectName ?? ''),
    currency: String(body.currency ?? prior.currency ?? 'INR'), issueDate, dueDate,
    billingName: String(body.billingName ?? prior.billingName ?? clientName),
    billingEmail: String(body.billingEmail ?? prior.billingEmail ?? ''),
    billingAddress: String(body.billingAddress ?? prior.billingAddress ?? ''),
    lineItems: normalizedItems, discountType, discountValue, taxRate,
    taxLabel: String(body.taxLabel ?? prior.taxLabel ?? ''), subtotal, discountAmount, taxAmount,
    totalAmount: roundMoney(subtotal - discountAmount + taxAmount),
    paymentTerms: String(body.paymentTerms ?? prior.paymentTerms ?? ''),
    notes: String(body.notes ?? prior.notes ?? ''),
  };
};

const saveInvoice = async (client, values) => {
  const result = await client.query(`INSERT INTO invoice_records
    (invoice_number,client_id,client_name,project_id,project_name,currency,issue_date,due_date,billing_name,billing_email,billing_address,line_items,discount_type,discount_value,tax_label,tax_rate,subtotal,discount_amount,tax_amount,total_amount,payment_terms,notes,status,timeline,created_by,updated_by,client_record_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::jsonb,$25,$25,CASE WHEN EXISTS (SELECT 1 FROM client_management_records WHERE id=$2 AND record_type='client' AND deleted=FALSE) THEN $2 ELSE NULL END) RETURNING id`,
  [values.invoiceNumber, values.clientId, values.clientName, values.projectId || null, values.projectName, values.currency, values.issueDate, values.dueDate, values.billingName, values.billingEmail, values.billingAddress, JSON.stringify(values.lineItems), values.discountType, values.discountValue, values.taxLabel, values.taxRate, values.subtotal, values.discountAmount, values.taxAmount, values.totalAmount, values.paymentTerms, values.notes, values.status, JSON.stringify(values.timeline), values.userId]);
  return result.rows[0].id;
};

export const listInvoices = async (req, res) => {
  try {
    await initializeInvoiceTables();
    if (req.user?.role === 'client') {
      const clientId = await getClientScope(req.user);
      if (!clientId) return res.json({ success: true, invoices: [] });
      const result = await pool.query(`${SELECT_INVOICES} WHERE invoice.deleted_at IS NULL AND invoice.client_id=$1 AND invoice.status NOT IN ('Draft','Cancelled') ORDER BY invoice.issue_date DESC,invoice.created_at DESC`, [clientId]);
      return res.json({ success: true, invoices: result.rows.map(rowToInvoice) });
    }
    if (!WRITE_ROLES.has(req.user?.role)) return res.status(403).json({ success: false, message: 'You cannot view invoices.' });
    const result = await pool.query(`${SELECT_INVOICES} WHERE invoice.deleted_at IS NULL ORDER BY invoice.issue_date DESC,invoice.created_at DESC`);
    return res.json({ success: true, invoices: result.rows.map(rowToInvoice) });
  } catch (error) {
    console.error('List invoices error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load invoices.' });
  }
};

export const getInvoice = async (req, res) => {
  try {
    await initializeInvoiceTables();
    const invoice = await loadInvoice(req.params.id, req.user);
    return invoice ? res.json({ success: true, invoice }) : res.status(404).json({ success: false, message: 'Invoice not found.' });
  } catch (error) {
    console.error('Get invoice error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load invoice.' });
  }
};

export const createInvoice = async (req, res) => {
  if (!requireWriter(req, res)) return;
  const client = await pool.connect();
  try {
    await initializeInvoiceTables();
    const payload = normalizePayload(req.body || {});
    const status = req.body.status === 'Issued' ? 'Issued' : 'Draft';
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('invoice_number_sequence'))");
    const numberResult = await client.query(`SELECT COALESCE(MAX(NULLIF(regexp_replace(invoice_number,'^DRAFT-',''),'')::bigint) FILTER (WHERE invoice_number LIKE 'DRAFT-%'),109) next_draft,
      COALESCE(MAX(NULLIF(regexp_replace(invoice_number,'^INV-',''),'')::bigint) FILTER (WHERE invoice_number LIKE 'INV-%'),2065) next_issued FROM invoice_records`);
    const invoiceNumber = status === 'Draft' ? `DRAFT-${Number(numberResult.rows[0].next_draft) + 1}` : `INV-${Number(numberResult.rows[0].next_issued) + 1}`;
    const id = await saveInvoice(client, { ...payload, invoiceNumber, status, timeline: [{ timestamp: new Date().toISOString(), text: status === 'Draft' ? `Draft ${invoiceNumber} created.` : `Invoice ${invoiceNumber} issued.` }], userId: req.user.id });
    await client.query('COMMIT');
    const invoice = await loadInvoice(id, req.user);
    notifyUsersByEmail([invoice.billingEmail], { type: 'invoice_created', title: 'Invoice created', body: `Invoice ${invoice.invoiceNumber} for ${invoice.totalAmount} ${invoice.currency} is ${invoice.status.toLowerCase()}.`, module: 'Invoices', entityId: id, targetRoute: 'invoices-finance', dedupeKey: `invoice:${id}:created` }, req.user?.id);
    recordActivity(req, {
      module: 'Invoices', action: 'invoice_created', entityId: id,
      description: `Created ${invoice.status.toLowerCase()} invoice ${invoice.invoiceNumber}.`,
      newValue: { invoiceNumber: invoice.invoiceNumber, clientId: invoice.clientId, projectId: invoice.projectId, totalAmount: invoice.totalAmount, status: invoice.status },
    });
    return res.status(201).json({ success: true, invoice });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.message && !error.code) return res.status(400).json({ success: false, message: error.message });
    console.error('Create invoice error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create invoice.' });
  } finally { client.release(); }
};

export const updateInvoice = async (req, res) => {
  if (!requireWriter(req, res)) return;
  try {
    await initializeInvoiceTables();
    const existing = await loadInvoice(req.params.id, req.user);
    if (!existing) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    if (existing.status !== 'Draft') return res.status(409).json({ success: false, message: 'Only draft invoices can be edited.' });
    const payload = normalizePayload(req.body || {}, existing);
    const result = await pool.query(`UPDATE invoice_records SET client_id=$1,client_record_id=CASE WHEN EXISTS (SELECT 1 FROM client_management_records WHERE id=$1 AND record_type='client' AND deleted=FALSE) THEN $1 ELSE NULL END,client_name=$2,project_id=$3,project_name=$4,currency=$5,issue_date=$6,due_date=$7,billing_name=$8,billing_email=$9,billing_address=$10,line_items=$11::jsonb,discount_type=$12,discount_value=$13,tax_label=$14,tax_rate=$15,subtotal=$16,discount_amount=$17,tax_amount=$18,total_amount=$19,payment_terms=$20,notes=$21,updated_by=$22,updated_at=NOW(),timeline=timeline || $23::jsonb WHERE id=$24 AND status='Draft' RETURNING id`,
      [payload.clientId,payload.clientName,payload.projectId || null,payload.projectName,payload.currency,payload.issueDate,payload.dueDate,payload.billingName,payload.billingEmail,payload.billingAddress,JSON.stringify(payload.lineItems),payload.discountType,payload.discountValue,payload.taxLabel,payload.taxRate,payload.subtotal,payload.discountAmount,payload.taxAmount,payload.totalAmount,payload.paymentTerms,payload.notes,req.user.id,JSON.stringify([{ timestamp: new Date().toISOString(), text: `Draft updated by ${req.user.id}.` }]),req.params.id]);
    if (!result.rowCount) return res.status(409).json({ success: false, message: 'Invoice can no longer be edited.' });
    notifyUsersByEmail([payload.billingEmail], { type: 'invoice_updated', title: 'Invoice updated', body: `Draft invoice ${existing.invoiceNumber} was updated.`, module: 'Invoices', entityId: existing.id, targetRoute: 'invoices-finance', dedupeKey: `invoice:${existing.id}:updated:${Date.now()}` }, req.user?.id);
    recordActivity(req, {
      module: 'Invoices', action: 'invoice_updated', entityId: existing.id,
      description: `Updated draft invoice ${existing.invoiceNumber}.`,
      oldValue: { clientId: existing.clientId, projectId: existing.projectId, totalAmount: existing.totalAmount, dueDate: existing.dueDate },
      newValue: { clientId: payload.clientId, projectId: payload.projectId, totalAmount: payload.totalAmount, dueDate: payload.dueDate },
    });
    return res.json({ success: true, invoice: await loadInvoice(req.params.id, req.user) });
  } catch (error) {
    if (error.message && !error.code) return res.status(400).json({ success: false, message: error.message });
    console.error('Update invoice error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update invoice.' });
  }
};

export const updateInvoiceStatus = async (req, res) => {
  if (!requireWriter(req, res)) return;
  const status = String(req.body?.status || '');
  if (!['Issued', 'Cancelled'].includes(status)) return res.status(400).json({ success: false, message: 'Status must be Issued or Cancelled.' });
  try {
    await initializeInvoiceTables();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query('SELECT * FROM invoice_records WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [req.params.id]);
      if (!existing.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ success: false, message: 'Invoice not found.' }); }
      const row = existing.rows[0];
      if (status === 'Issued' && row.status !== 'Draft') { await client.query('ROLLBACK'); return res.status(409).json({ success: false, message: 'Only a draft invoice can be issued.' }); }
      if (status === 'Cancelled' && ['Paid', 'Cancelled'].includes(row.status)) { await client.query('ROLLBACK'); return res.status(409).json({ success: false, message: 'Paid or cancelled invoices cannot be cancelled.' }); }
      let invoiceNumber = row.invoice_number;
      if (status === 'Issued') {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('invoice_number_sequence'))");
        const next = await client.query("SELECT COALESCE(MAX(NULLIF(regexp_replace(invoice_number,'^INV-',''),'')::bigint),2065)+1 invoice_number FROM invoice_records WHERE invoice_number LIKE 'INV-%'");
        invoiceNumber = `INV-${next.rows[0].invoice_number}`;
      }
      const text = status === 'Cancelled' ? `Cancelled by ${req.user.id}: ${String(req.body.reason || '').trim()}` : `Issued as ${invoiceNumber} by ${req.user.id}.`;
      await client.query('UPDATE invoice_records SET invoice_number=$1,status=$2,updated_by=$3,updated_at=NOW(),timeline=timeline || $4::jsonb WHERE id=$5', [invoiceNumber,status,req.user.id,JSON.stringify([{ timestamp: new Date().toISOString(), text }]),req.params.id]);
      await client.query('COMMIT');
      notifyUsersByEmail([row.billing_email], { type: status === 'Issued' ? 'invoice_issued' : 'invoice_cancelled', title: status === 'Issued' ? 'Invoice issued' : 'Invoice cancelled', body: `Invoice ${invoiceNumber} is now ${status.toLowerCase()}.`, module: 'Invoices', entityId: req.params.id, targetRoute: 'invoices-finance', dedupeKey: `invoice:${req.params.id}:${status.toLowerCase()}` }, req.user?.id);
      recordActivity(req, {
        module: 'Invoices', action: `invoice_${status.toLowerCase()}`, entityId: req.params.id,
        description: `${status} invoice ${invoiceNumber}.`,
        oldValue: { invoiceNumber: row.invoice_number, status: row.status }, newValue: { invoiceNumber, status },
      });
      return res.json({ success: true, invoice: await loadInvoice(req.params.id, req.user) });
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; } finally { client.release(); }
  } catch (error) {
    console.error('Update invoice status error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update invoice status.' });
  }
};

export const deleteInvoice = async (req, res) => {
  if (!requireWriter(req, res)) return;
  try {
    await initializeInvoiceTables();
    const previous = await loadInvoice(req.params.id, req.user);
    const result = await pool.query('UPDATE invoice_records SET deleted_at=NOW(),updated_by=$1,updated_at=NOW() WHERE id=$2 AND deleted_at IS NULL RETURNING id', [req.user.id,req.params.id]);
    if (result.rowCount) recordActivity(req, {
      module: 'Invoices', action: 'invoice_deleted', entityId: result.rows[0].id,
      description: `Deleted invoice ${previous?.invoiceNumber || result.rows[0].id}.`,
      oldValue: previous ? { invoiceNumber: previous.invoiceNumber, totalAmount: previous.totalAmount, status: previous.status } : null,
    });
    return result.rowCount ? res.json({ success: true }) : res.status(404).json({ success: false, message: 'Invoice not found.' });
  } catch (error) {
    console.error('Delete invoice error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete invoice.' });
  }
};

export const recordInvoicePayment = async (req, res) => {
  if (!requireWriter(req, res)) return;
  const amount = Number(req.body?.amount);
  const paymentDate = String(req.body?.date || req.body?.paymentDate || '');
  const method = String(req.body?.method || '').trim();
  if (!Number.isFinite(amount) || amount <= 0 || !validDate(paymentDate) || !method) return res.status(400).json({ success: false, message: 'A positive amount, valid payment date, and payment method are required.' });
  const client = await pool.connect();
  try {
    await initializeInvoiceTables();
    await client.query('BEGIN');
    const invoice = await client.query('SELECT * FROM invoice_records WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [req.params.id]);
    if (!invoice.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ success: false, message: 'Invoice not found.' }); }
    const row = invoice.rows[0];
    if (['Draft', 'Cancelled', 'Paid'].includes(row.status)) { await client.query('ROLLBACK'); return res.status(409).json({ success: false, message: 'This invoice cannot accept another payment.' }); }
    const paidResult = await client.query('SELECT COALESCE(SUM(amount),0) amount_paid FROM invoice_payments WHERE invoice_id=$1 AND deleted_at IS NULL', [req.params.id]);
    const amountPaid = Number(paidResult.rows[0].amount_paid);
    if (roundMoney(amount) > roundMoney(Number(row.total_amount) - amountPaid)) { await client.query('ROLLBACK'); return res.status(400).json({ success: false, message: 'Payment exceeds the outstanding invoice balance.' }); }
    const paymentResult = await client.query('INSERT INTO invoice_payments (invoice_id,amount,payment_date,method,reference,notes,recorded_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id', [req.params.id,roundMoney(amount),paymentDate,method,String(req.body.reference || ''),String(req.body.notes || ''),req.user.id]);
    const newPaid = roundMoney(amountPaid + amount);
    const nextStatus = newPaid >= Number(row.total_amount) ? 'Paid' : (formatPgDate(row.due_date) < getOrgToday() ? 'Overdue' : 'Partially Paid');
    await client.query('UPDATE invoice_records SET status=$1,updated_by=$2,updated_at=NOW(),timeline=timeline || $3::jsonb WHERE id=$4', [nextStatus,req.user.id,JSON.stringify([{ timestamp: new Date().toISOString(), text: `Recorded payment of ${roundMoney(amount)} ${row.currency} (${nextStatus}).` }]),req.params.id]);
    await client.query('COMMIT');
    notifyUsersByEmail([row.billing_email], { type: 'payment_recorded', title: 'Payment recorded', body: `A payment of ${roundMoney(amount)} ${row.currency} was recorded for invoice ${row.invoice_number}.`, module: 'Payments', entityId: paymentResult.rows[0].id, targetRoute: 'invoices-finance', targetOptions: { invoiceId: req.params.id }, dedupeKey: `payment:${paymentResult.rows[0].id}` }, req.user?.id);
    recordActivity(req, {
      module: 'Payments', action: 'payment_recorded', entityId: paymentResult.rows[0].id,
      description: `Recorded payment for invoice ${row.invoice_number}.`,
      newValue: { invoiceId: req.params.id, amount: roundMoney(amount), date: paymentDate, method, status: nextStatus },
    });
    return res.status(201).json({ success: true, invoice: await loadInvoice(req.params.id, req.user) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Record invoice payment error:', error);
    return res.status(500).json({ success: false, message: 'Failed to record invoice payment.' });
  } finally { client.release(); }
};

export const listInvoicePayments = async (req, res) => {
  try {
    await initializeInvoiceTables();
    const invoice = await loadInvoice(req.params.id, req.user);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    return res.json({ success: true, payments: invoice.paymentHistory });
  } catch (error) {
    console.error('List invoice payments error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load invoice payments.' });
  }
};

const recomputePaymentStatus = async (client, invoiceId, actorId) => {
  const result = await client.query(`SELECT invoice.total_amount, invoice.due_date, invoice.status,
    COALESCE(SUM(payment.amount),0) amount_paid FROM invoice_records invoice
    LEFT JOIN invoice_payments payment ON payment.invoice_id=invoice.id AND payment.deleted_at IS NULL
    WHERE invoice.id=$1 GROUP BY invoice.id`, [invoiceId]);
  const row = result.rows[0];
  let status = row.status;
  if (!['Draft','Cancelled'].includes(status)) {
    const paid = Number(row.amount_paid);
    const todayStr = getOrgToday();
    const dueStr = formatPgDate(row.due_date);
    if (paid >= Number(row.total_amount)) status = 'Paid';
    else if (paid > 0) status = dueStr < todayStr ? 'Overdue' : 'Partially Paid';
    else status = dueStr < todayStr ? 'Overdue' : 'Unpaid';
  }
  await client.query('UPDATE invoice_records SET status=$1,updated_by=$2,updated_at=NOW() WHERE id=$3', [status,actorId,invoiceId]);
};

export const updateInvoicePayment = async (req, res) => {
  if (!requireWriter(req, res)) return;
  const amount = Number(req.body?.amount);
  const paymentDate = String(req.body?.date || req.body?.paymentDate || '');
  const method = String(req.body?.method || '').trim();
  if (!Number.isFinite(amount) || amount <= 0 || !validDate(paymentDate) || !method) return res.status(400).json({ success: false, message: 'A positive amount, valid payment date, and payment method are required.' });
  const client = await pool.connect();
  try {
    await initializeInvoiceTables();
    await client.query('BEGIN');
    const invoice = await client.query('SELECT total_amount FROM invoice_records WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [req.params.id]);
    if (!invoice.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ success: false, message: 'Invoice not found.' }); }
    const payment = await client.query('SELECT id, amount, payment_date, method FROM invoice_payments WHERE invoice_id=$1 AND id=$2 AND deleted_at IS NULL FOR UPDATE', [req.params.id,req.params.paymentId]);
    if (!payment.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ success: false, message: 'Payment not found.' }); }
    const otherPayments = await client.query('SELECT COALESCE(SUM(amount),0) amount FROM invoice_payments WHERE invoice_id=$1 AND id<>$2 AND deleted_at IS NULL', [req.params.id,req.params.paymentId]);
    if (roundMoney(amount) > roundMoney(Number(invoice.rows[0].total_amount) - Number(otherPayments.rows[0].amount))) { await client.query('ROLLBACK'); return res.status(400).json({ success: false, message: 'Payment exceeds the invoice balance after other payments.' }); }
    await client.query('UPDATE invoice_payments SET amount=$1,payment_date=$2,method=$3,reference=$4,notes=$5 WHERE id=$6 AND invoice_id=$7', [roundMoney(amount),paymentDate,method,String(req.body.reference || ''),String(req.body.notes || ''),req.params.paymentId,req.params.id]);
    await recomputePaymentStatus(client, req.params.id, req.user.id);
    await client.query('COMMIT');
    recordActivity(req, {
      module: 'Payments', action: 'payment_updated', entityId: req.params.paymentId,
      description: `Updated payment for invoice ${req.params.id}.`,
      oldValue: { invoiceId: req.params.id, amount: Number(payment.rows[0].amount), date: String(payment.rows[0].payment_date).slice(0, 10), method: payment.rows[0].method },
      newValue: { invoiceId: req.params.id, amount: roundMoney(amount), date: paymentDate, method },
    });
    return res.json({ success: true, invoice: await loadInvoice(req.params.id, req.user) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Update invoice payment error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update invoice payment.' });
  } finally { client.release(); }
};

export const deleteInvoicePayment = async (req, res) => {
  if (!requireWriter(req, res)) return;
  const client = await pool.connect();
  try {
    await initializeInvoiceTables();
    await client.query('BEGIN');
    const invoice = await client.query('SELECT id FROM invoice_records WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [req.params.id]);
    if (!invoice.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ success: false, message: 'Invoice not found.' }); }
    const previous = await client.query('SELECT id, amount, payment_date, method FROM invoice_payments WHERE id=$1 AND invoice_id=$2 AND deleted_at IS NULL', [req.params.paymentId,req.params.id]);
    const result = await client.query('UPDATE invoice_payments SET deleted_at=NOW() WHERE id=$1 AND invoice_id=$2 AND deleted_at IS NULL RETURNING id', [req.params.paymentId,req.params.id]);
    if (!result.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ success: false, message: 'Payment not found.' }); }
    await recomputePaymentStatus(client, req.params.id, req.user.id);
    await client.query('COMMIT');
    recordActivity(req, {
      module: 'Payments', action: 'payment_deleted', entityId: result.rows[0].id,
      description: `Deleted payment for invoice ${req.params.id}.`,
      oldValue: previous.rows[0] ? { invoiceId: req.params.id, amount: Number(previous.rows[0].amount), date: String(previous.rows[0].payment_date).slice(0, 10), method: previous.rows[0].method } : null,
    });
    return res.json({ success: true, invoice: await loadInvoice(req.params.id, req.user) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Delete invoice payment error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete invoice payment.' });
  } finally { client.release(); }
};

export const exportInvoices = async (req, res) => {
  const { startDate, endDate, clientId, status, format } = req.query;
  if (!validDate(startDate) || !validDate(endDate) || endDate < startDate || !['pdf','xlsx'].includes(format)) return res.status(400).json({ success: false, message: 'Valid date range and export format are required.' });
  try {
    await initializeInvoiceTables();
    const params = [startDate,endDate];
    const filters = ['invoice.deleted_at IS NULL','invoice.issue_date BETWEEN $1::date AND $2::date'];
    if (clientId && clientId !== 'all') { params.push(clientId); filters.push(`invoice.client_id=$${params.length}`); }
    if (status && status !== 'all') { params.push(status); filters.push(`invoice.status=$${params.length}`); }
    if (req.user.role === 'client') {
      const scope = await getClientScope(req.user);
      if (!scope) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
      params.push(scope);
      filters.push(`invoice.client_id=$${params.length}`, `invoice.status NOT IN ('Draft','Cancelled')`);
    } else if (!WRITE_ROLES.has(req.user.role)) return res.status(403).json({ success: false, message: 'You cannot export invoices.' });
    const result = await pool.query(`${SELECT_INVOICES} WHERE ${filters.join(' AND ')} ORDER BY invoice.issue_date,invoice.invoice_number`, params);
    const invoices = result.rows.map(rowToInvoice);
    const filename = `invoice-report-${startDate}-to-${endDate}.${format}`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    if (format === 'xlsx') {
      res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Invoices');
      sheet.columns = [
        { header: 'Invoice #', key: 'invoiceNumber', width: 18 }, { header: 'Client', key: 'clientName', width: 28 },
        { header: 'Project', key: 'projectName', width: 28 }, { header: 'Issue Date', key: 'issueDate', width: 14 },
        { header: 'Due Date', key: 'dueDate', width: 14 }, { header: 'Currency', key: 'currency', width: 12 },
        { header: 'Total', key: 'totalAmount', width: 16 }, { header: 'Paid', key: 'amountPaid', width: 16 },
        { header: 'Status', key: 'status', width: 18 },
      ];
      sheet.getRow(1).font = { bold: true };
      invoices.forEach((invoice) => sheet.addRow(invoice));
      await workbook.xlsx.write(res);
      return res.end();
    }
    res.type('application/pdf');
    const document = new PDFDocument({ margin: 42, size: 'A4', layout: 'landscape' });
    document.pipe(res);
    document.fontSize(18).text('Invoice & Finance Report');
    document.moveDown(0.4).fontSize(9).text(`Issued ${startDate} to ${endDate} · ${invoices.length} invoice(s)`);
    document.moveDown();
    invoices.forEach((invoice, index) => {
      if (document.y > 510) document.addPage();
      const balance = roundMoney(invoice.totalAmount - invoice.amountPaid);
      document.font('Helvetica-Bold').fontSize(10).text(`${invoice.invoiceNumber} · ${invoice.clientName}`);
      document.font('Helvetica').fontSize(9).text(`${invoice.projectName || 'General Retainer'} | ${invoice.issueDate} | Due ${invoice.dueDate} | ${invoice.currency} ${invoice.totalAmount.toFixed(2)} | Paid ${invoice.amountPaid.toFixed(2)} | Balance ${balance.toFixed(2)} | ${invoice.status}`);
      document.moveDown(0.6);
    });
    document.end();
  } catch (error) {
    console.error('Export invoices error:', error);
    if (!res.headersSent) return res.status(500).json({ success: false, message: 'Failed to export invoices.' });
    res.end();
  }
};

export const downloadInvoicePdf = async (req, res) => {
  try {
    await initializeInvoiceTables();
    const invoice = await loadInvoice(req.params.id, req.user);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    res.type('application/pdf');
    const safeFilename = String(invoice.invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.pdf"`);
    const document = new PDFDocument({ margin: 48, size: 'A4' });
    document.pipe(res);
    const money = (value) => `${invoice.currency || 'INR'} ${Number(value || 0).toFixed(2)}`;
    const date = (value) => {
      const parsed = new Date(`${String(value || '').slice(0, 10)}T00:00:00Z`);
      return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(parsed);
    };
    const left = document.page.margins.left;
    const right = document.page.width - document.page.margins.right;
    const width = right - left;
    const balance = Math.max(0, Number(invoice.totalAmount || 0) - Number(invoice.amountPaid || 0));

    document.fillColor('#292929').font('Helvetica-Bold').fontSize(17).text('BizLeap Operations', left, 48);
    document.fillColor('#52524E').font('Helvetica').fontSize(9).text('Managed Agency Billing · BizTask Platform', left, 71);
    document.fillColor('#292929').font('Helvetica-Bold').fontSize(21).text('INVOICE', left, 48, { width, align: 'right' });
    document.fontSize(11).text(invoice.invoiceNumber || 'DRAFT (PENDING ID)', left, 76, { width, align: 'right' });
    document.moveTo(left, 101).lineTo(right, 101).strokeColor('#E4E1E0').stroke();

    let y = 119;
    document.fillColor('#6E6E6B').font('Helvetica-Bold').fontSize(8).text('BILL TO', left, y);
    document.fillColor('#292929').font('Helvetica-Bold').fontSize(11).text(invoice.billingName || invoice.clientName || 'Client', left, y + 14, { width: width * 0.55 });
    document.font('Helvetica').fontSize(9).fillColor('#52524E');
    let clientY = y + 30;
    if (invoice.billingEmail) { document.text(invoice.billingEmail, left, clientY, { width: width * 0.55 }); clientY += 13; }
    if (invoice.billingAddress) document.text(invoice.billingAddress, left, clientY, { width: width * 0.55 });
    if (invoice.projectName) document.text(`Project: ${invoice.projectName}`, left, clientY + (invoice.billingAddress ? 25 : 13), { width: width * 0.55 });

    const metaX = left + width * 0.62;
    const metaWidth = width * 0.38;
    document.fillColor('#6E6E6B').font('Helvetica').fontSize(8).text('ISSUE DATE', metaX, y, { width: metaWidth / 2 });
    document.text('DUE DATE', metaX + metaWidth / 2, y, { width: metaWidth / 2 });
    document.fillColor('#292929').font('Helvetica-Bold').fontSize(9).text(date(invoice.issueDate), metaX, y + 13, { width: metaWidth / 2 });
    document.text(date(invoice.dueDate), metaX + metaWidth / 2, y + 13, { width: metaWidth / 2 });
    document.fillColor('#6E6E6B').font('Helvetica').fontSize(8).text('PAYMENT TERMS', metaX, y + 37);
    document.fillColor('#292929').font('Helvetica').fontSize(9).text(invoice.paymentTerms || 'Net 15', metaX, y + 50);
    document.fillColor('#6E6E6B').fontSize(8).text('PAYMENT STATUS', metaX, y + 72);
    document.fillColor('#292929').font('Helvetica-Bold').fontSize(9).text(invoice.status || 'Draft', metaX, y + 85);

    y = Math.max(clientY + (invoice.projectName ? 28 : 12), y + 112) + 18;
    const col = { description: left, qty: right - 194, unit: right - 130, amount: right - 65 };
    const header = () => {
      document.rect(left, y, width, 25).fill('#F3F2F0');
      document.fillColor('#52524E').font('Helvetica-Bold').fontSize(8);
      document.text('SERVICE / ITEM DESCRIPTION', col.description + 9, y + 8, { width: col.qty - left - 15 });
      document.text('QTY', col.qty, y + 8, { width: 48, align: 'right' });
      document.text('UNIT PRICE', col.unit, y + 8, { width: 62, align: 'right' });
      document.text('AMOUNT', col.amount, y + 8, { width: 56, align: 'right' });
      y += 25;
    };
    header();
    for (const item of (invoice.lineItems || [])) {
      const description = String(item.description || '');
      const rowHeight = Math.max(30, document.heightOfString(description, { width: col.qty - left - 24, font: 'Helvetica', fontSize: 9 }) + 16);
      if (y + rowHeight > document.page.height - document.page.margins.bottom - 150) { document.addPage(); y = document.page.margins.top; header(); }
      document.fillColor('#292929').font('Helvetica').fontSize(9).text(description, left + 9, y + 9, { width: col.qty - left - 24 });
      document.text(String(item.quantity ?? 0), col.qty, y + 9, { width: 48, align: 'right' });
      document.text(money(item.unitPrice), col.unit, y + 9, { width: 62, align: 'right' });
      const amount = item.lineTotal !== undefined ? Number(item.lineTotal) : Number(item.quantity || 0) * Number(item.unitPrice || 0);
      document.font('Helvetica-Bold').text(money(amount), col.amount, y + 9, { width: 56, align: 'right' });
      y += rowHeight;
      document.moveTo(left, y).lineTo(right, y).strokeColor('#E4E1E0').stroke();
    }

    y += 18;
    if (invoice.notes) {
      document.fillColor('#292929').font('Helvetica-Bold').fontSize(9).text('Notes', left, y, { width: width * 0.52 });
      document.font('Helvetica').fontSize(9).fillColor('#52524E').text(invoice.notes, left, y + 14, { width: width * 0.52 });
    }
    const totalsX = left + width * 0.58;
    const totalsW = width * 0.42;
    const totalLine = (label, value, bold = false, gap = 19) => {
      document.fillColor(bold ? '#292929' : '#52524E').font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 9);
      document.text(label, totalsX, y, { width: totalsW * 0.58 });
      document.text(value, totalsX + totalsW * 0.58, y, { width: totalsW * 0.42, align: 'right' });
      y += gap;
    };
    totalLine('Subtotal', money(invoice.subtotal));
    if (Number(invoice.discountAmount) > 0) totalLine('Discount', `-${money(invoice.discountAmount)}`);
    totalLine(`${invoice.taxLabel || 'Tax'} (${Number(invoice.taxRate || 0)}%)`, money(invoice.taxAmount));
    document.moveTo(totalsX, y - 3).lineTo(right, y - 3).strokeColor('#E4E1E0').stroke();
    totalLine('Total', money(invoice.totalAmount), true, 22);
    totalLine('Amount Paid', money(invoice.amountPaid));
    totalLine('Outstanding Balance', money(balance), true);
    document.end();
  } catch (error) {
    console.error('Download invoice PDF error:', error);
    if (!res.headersSent) return res.status(500).json({ success: false, message: 'Failed to generate invoice PDF.' });
    res.end();
  }
};

export const queueInvoiceReminder = async (req, res) => {
  if (!requireWriter(req, res)) return;
  try {
    await initializeInvoiceTables();
    const invoice = await loadInvoice(req.params.id, req.user);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    if (!['Overdue','Partially Paid','Unpaid','Issued'].includes(invoice.status) || invoice.amountPaid >= invoice.totalAmount) return res.status(409).json({ success: false, message: 'Only invoices with an outstanding balance can receive a reminder.' });
    const reminder = { timestamp: new Date().toISOString(), note: `Overdue payment reminder queued by ${req.user.id}.` };
    const result = await pool.query(`UPDATE invoice_records SET reminder_history=reminder_history || $1::jsonb, timeline=timeline || $1::jsonb,updated_by=$2,updated_at=NOW() WHERE id=$3 AND deleted_at IS NULL RETURNING id`, [JSON.stringify([{ ...reminder, text: reminder.note }]),req.user.id,req.params.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    notifyUsersByEmail([invoice.billingEmail], {
      type: 'payment_overdue', title: `Payment overdue: ${invoice.invoiceNumber}`,
      body: `Invoice ${invoice.invoiceNumber} has an outstanding balance of ${Math.max(0, invoice.totalAmount - invoice.amountPaid)} ${invoice.currency}. Please review the payment details.`,
      module: 'Invoices', entityId: invoice.id, targetRoute: 'invoices-finance',
      dedupeKey: `invoice:${invoice.id}:overdue-reminder:${reminder.timestamp}`,
    }, req.user?.id);
    return res.json({ success: true, invoice: await loadInvoice(req.params.id, req.user) });
  } catch (error) {
    console.error('Queue invoice reminder error:', error);
    return res.status(500).json({ success: false, message: 'Failed to queue invoice reminder.' });
  }
};
