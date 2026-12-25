import crypto from 'node:crypto';
import pool from '../config/postgres.js';
import { sendClientOnboardingInvitationEmail } from './emailService.js';

let leadTableReady;
export const initializeLeadTable = () => (leadTableReady ||= pool.query(`
  CREATE TABLE IF NOT EXISTS sales_leads (
    id TEXT PRIMARY KEY,
    assigned_rep_code TEXT REFERENCES employees(employee_code) ON DELETE SET NULL,
    stage TEXT NOT NULL CHECK (stage IN ('New', 'Contacted', 'Interested', 'Converted', 'Lost')),
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='sales_leads_assigned_rep_code_fkey') THEN
      ALTER TABLE sales_leads ADD CONSTRAINT sales_leads_assigned_rep_code_fkey
        FOREIGN KEY (assigned_rep_code) REFERENCES employees(employee_code) ON DELETE SET NULL;
    END IF;
  END $$;
  ALTER TABLE sales_leads ADD COLUMN IF NOT EXISTS onboarding_invitation_status TEXT NOT NULL DEFAULT 'not_sent';
  ALTER TABLE sales_leads ADD COLUMN IF NOT EXISTS onboarding_invited_at TIMESTAMPTZ;
  ALTER TABLE sales_leads ADD COLUMN IF NOT EXISTS onboarding_submission_status TEXT NOT NULL DEFAULT 'not_submitted';
  ALTER TABLE sales_leads ADD COLUMN IF NOT EXISTS onboarding_submitted_at TIMESTAMPTZ;
  ALTER TABLE sales_leads ADD COLUMN IF NOT EXISTS onboarding_submission_id TEXT;
`));

const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
const onboardingUrl = (leadReference) => {
  const formUrl = String(process.env.GOOGLE_FORM_URL || '').trim();
  const entryId = String(process.env.GOOGLE_FORM_LEAD_REFERENCE_ENTRY_ID || '').trim().replace(/^entry\./i, '');
  if (!formUrl) throw Object.assign(new Error('GOOGLE_FORM_URL is not configured.'), { status: 503 });
  if (!/^\d+$/.test(entryId)) throw Object.assign(new Error('GOOGLE_FORM_LEAD_REFERENCE_ENTRY_ID must be the numeric entry id for the form question named Lead Reference.'), { status: 503 });
  let url;
  try { url = new URL(formUrl); } catch { throw Object.assign(new Error('GOOGLE_FORM_URL is invalid.'), { status: 503 }); }
  if (!['forms.gle', 'docs.google.com'].includes(url.hostname.toLowerCase()) || !url.pathname) {
    throw Object.assign(new Error('GOOGLE_FORM_URL must point to the configured Google Form.'), { status: 503 });
  }
  url.searchParams.set('usp', 'pp_url');
  url.searchParams.set(`entry.${entryId}`, leadReference);
  return url.toString();
};

export const inviteLeadToOnboarding = async (leadId, { allowConversion = false } = {}) => {
  const id = String(leadId || '').trim();
  if (!id) throw Object.assign(new Error('Lead id is required.'), { status: 400 });
  await initializeLeadTable();
  const client = await pool.connect();
  let lead;
  try {
    await client.query('BEGIN');
    const result = await client.query(`SELECT id,stage,payload,onboarding_invitation_status,
      onboarding_submission_status FROM sales_leads WHERE id=$1 FOR UPDATE`, [id]);
    if (!result.rowCount) throw Object.assign(new Error('Lead not found.'), { status: 404 });
    lead = result.rows[0];
    if (lead.stage === 'Lost') throw Object.assign(new Error('A Lost lead cannot be invited to client onboarding.'), { status: 409 });
    if (lead.stage !== 'Converted' && !allowConversion) throw Object.assign(new Error('Only a Converted lead can receive an onboarding invitation.'), { status: 409 });
    if (lead.onboarding_submission_status === 'submitted') throw Object.assign(new Error('This lead has already submitted onboarding details.'), { status: 409 });
    if (['sending', 'sent'].includes(lead.onboarding_invitation_status)) throw Object.assign(new Error('An onboarding invitation has already been sent for this lead.'), { status: 409 });
    const companyName = String(lead.payload?.companyName || '').trim();
    const contactPerson = String(lead.payload?.contactPerson || '').trim();
    const email = String(lead.payload?.email || '').trim();
    if (!companyName || !contactPerson || !validEmail(email)) throw Object.assign(new Error('The lead must have a company name, contact person, and valid registered email.'), { status: 422 });
    const referenceUrl = onboardingUrl(lead.id);
    await client.query(`UPDATE sales_leads SET stage='Converted',
      payload=jsonb_set(payload,'{stage}',to_jsonb('Converted'::text),TRUE),
      onboarding_invitation_status='sending',updated_at=NOW() WHERE id=$1`, [id]);
    await client.query('COMMIT');
    lead = { ...lead, companyName, contactPerson, email, referenceUrl };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  try {
    const emailResult = await sendClientOnboardingInvitationEmail({
      companyName: lead.companyName, contactPerson: lead.contactPerson, email: lead.email,
      leadReference: lead.id, formUrl: lead.referenceUrl,
    });
    await pool.query(`UPDATE sales_leads SET onboarding_invitation_status='sent',
      onboarding_invited_at=NOW(),updated_at=NOW() WHERE id=$1`, [id]);
    return { leadId: id, invitationStatus: 'sent', invitedAt: new Date().toISOString(), messageId: emailResult.messageId };
  } catch (error) {
    await pool.query(`UPDATE sales_leads SET onboarding_invitation_status='failed',updated_at=NOW() WHERE id=$1`, [id]).catch((updateError) => {
      console.error('Could not persist onboarding invitation failure.', { leadId: id, error: updateError.message });
    });
    console.error('Client onboarding invitation email failed.', { leadId: id, error: error.message });
    throw Object.assign(new Error(`Onboarding invitation email failed: ${error.message}`), { status: 502 });
  }
};

const valueFor = (answers, names) => {
  const wanted = new Set(names.map((name) => name.trim().toLowerCase()));
  for (const [key, value] of Object.entries(answers)) {
    if (wanted.has(String(key).trim().toLowerCase())) return Array.isArray(value) ? value.join(', ') : String(value ?? '').trim();
  }
  return '';
};

export const storeOnboardingFormResponse = async (body) => {
  const answers = body?.answers && typeof body.answers === 'object' && !Array.isArray(body.answers)
    ? body.answers
    : body?.values && typeof body.values === 'object' && !Array.isArray(body.values) ? body.values : null;
  if (!answers) throw Object.assign(new Error('Form response must include an answers object keyed by Google Form question titles.'), { status: 400 });
  const leadReference = valueFor(answers, ['Lead Reference']);
  const companyName = valueFor(answers, ['Company Name', 'Company / Organization Name']);
  const contactPerson = valueFor(answers, ['Contact Person', 'Primary Contact', 'Full Name']);
  const email = valueFor(answers, ['Email Address', 'Registered Email', 'Email']);
  if (!leadReference || !companyName || !contactPerson || !validEmail(email)) {
    throw Object.assign(new Error('Lead Reference, Company Name, Contact Person, and a valid Email Address are required.'), { status: 400 });
  }
  const responseId = String(body.responseId || body.formResponseId || '').trim();
  const stableResponseId = responseId || crypto.createHash('sha256').update(JSON.stringify(answers)).digest('hex');
  const recordId = `ONB-${crypto.randomUUID()}`;
  const payload = {
    id: recordId,
    leadId: leadReference,
    leadReference,
    companyName,
    contactPerson,
    email,
    phone: valueFor(answers, ['Phone Number', 'Phone', 'Contact Number']),
    industry: valueFor(answers, ['Industry']),
    requestedServices: valueFor(answers, ['Requested Services', 'Services']).split(/\s*,\s*/).filter(Boolean),
    website: valueFor(answers, ['Website', 'Company Website']),
    notes: valueFor(answers, ['Submission Notes', 'Additional Information', 'Notes']),
    submittedDate: String(body.submittedAt || body.timestamp || new Date().toISOString()),
    approvalStatus: 'Pending',
    submissionStatus: 'submitted',
    invitationStatus: 'sent',
    source: `Google Forms · Lead ${leadReference}`,
    submittedAnswers: answers,
    formResponseId: stableResponseId,
  };

  await initializeLeadTable();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const leadResult = await client.query(`SELECT id,stage,onboarding_submission_status,onboarding_submission_id
      FROM sales_leads WHERE id=$1 FOR UPDATE`, [leadReference]);
    if (!leadResult.rowCount) throw Object.assign(new Error('Lead Reference does not match a BizTask lead.'), { status: 422 });
    const lead = leadResult.rows[0];
    if (lead.stage !== 'Converted') throw Object.assign(new Error('Onboarding responses are accepted only for Converted leads.'), { status: 422 });
    if (lead.onboarding_submission_status === 'submitted') {
      if (lead.onboarding_submission_id === stableResponseId) {
        await client.query('COMMIT');
        return { duplicate: true, record: null, leadReference };
      }
      throw Object.assign(new Error('An onboarding response was already submitted for this lead.'), { status: 409 });
    }
    const existing = await client.query(`SELECT id FROM client_management_records
      WHERE record_type='onboarding' AND payload->>'leadReference'=$1 AND deleted=FALSE LIMIT 1 FOR UPDATE`, [leadReference]);
    if (existing.rowCount) throw Object.assign(new Error('An onboarding request already exists for this lead.'), { status: 409 });
    const invitationStatus = await client.query(`SELECT onboarding_invitation_status FROM sales_leads WHERE id=$1`, [leadReference]);
    payload.invitationStatus = invitationStatus.rows[0]?.onboarding_invitation_status || 'not_sent';
    await client.query(`INSERT INTO client_management_records (id,record_type,payload,deleted)
      VALUES ($1,'onboarding',$2::jsonb,FALSE)`, [recordId, JSON.stringify(payload)]);
    await client.query(`UPDATE sales_leads SET onboarding_submission_status='submitted',
      onboarding_submitted_at=NOW(),onboarding_submission_id=$2,updated_at=NOW() WHERE id=$1`, [leadReference, stableResponseId]);
    await client.query('COMMIT');
    return { duplicate: false, record: { id: recordId, type: 'onboarding', payload, deleted: false }, leadReference };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error.code === '23505') throw Object.assign(new Error('A duplicate onboarding response was received.'), { status: 409 });
    throw error;
  } finally {
    client.release();
  }
};
