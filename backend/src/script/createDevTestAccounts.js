import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import pool from '../config/postgres.js';

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_SEED !== 'true') {
  console.error('Refusing to seed development test accounts in production without ALLOW_DEV_SEED=true.');
  process.exit(1);
}

const ACCOUNT_SPECS = [
  { key: 'superAdmin', email: 'biztask.dev.superadmin@example.test', name: 'BizTask Development Test Super Admin', role: 'super_admin' },
  { key: 'admin', email: 'biztask.dev.admin@example.test', name: 'BizTask Development Test Admin', role: 'admin' },
  { key: 'teamLead', email: 'biztask.dev.teamlead@example.test', name: 'BizTask Development Test Team Lead', role: 'team_lead', employeeCode: 'DEV-TEST-TEAM-LEAD', designation: 'Development Team Lead', department: 'Development Testing' },
  { key: 'employee', email: 'biztask.dev.employee@example.test', name: 'BizTask Development Test Employee', role: 'employee', employeeCode: 'DEV-TEST-EMPLOYEE', designation: 'Development Employee', department: 'Development Testing' },
  { key: 'client', email: 'biztask.dev.client@example.test', name: 'BizTask Development Test Client', role: 'client' },
];

const initials = (name) => name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
const today = () => new Date().toISOString().slice(0, 10);

async function ensureUser(client, spec, passwordHash) {
  const result = await client.query(
    'SELECT id, "fullName", role FROM users WHERE LOWER(email)=LOWER($1) FOR UPDATE',
    [spec.email],
  );
  const existing = result.rows[0];
  if (existing) {
    if (existing.fullName !== spec.name || existing.role !== spec.role) {
      throw new Error(`Refusing to modify non-test account at ${spec.email}.`);
    }
    await client.query(`UPDATE users SET "passwordHash"=$1, "accountStatus"='Active', "mustChangePassword"=TRUE WHERE id=$2`, [passwordHash, existing.id]);
    return existing.id;
  }
  const userId = randomUUID();
  await client.query(`INSERT INTO users
    (id, "fullName", email, "passwordHash", role, "accountStatus", "mustChangePassword", "isInitialSuperAdmin", "createdAt")
    VALUES ($1,$2,$3,$4,$5,'Active',TRUE,FALSE,NOW())`, [userId, spec.name, spec.email, passwordHash, spec.role]);
  return userId;
}

async function ensureEmployee(client, spec, userId) {
  const existing = await client.query(
    'SELECT id, user_id, employee_code, full_name FROM employees WHERE LOWER(email)=LOWER($1) OR employee_code=$2 FOR UPDATE',
    [spec.email, spec.employeeCode],
  );
  if (existing.rows.some((row) => row.user_id !== userId || row.full_name !== spec.name || row.employee_code !== spec.employeeCode)) {
    throw new Error(`Refusing to modify non-test employee record for ${spec.email}.`);
  }
  const values = [
    randomUUID(), spec.employeeCode, userId, spec.name, initials(spec.name), spec.email,
    spec.designation, spec.department, spec.role === 'team_lead' ? 'Dev Test Team' : 'Dev Test Team',
    JSON.stringify([`Development test ${spec.role.replace('_', ' ')} account`]),
  ];
  if (existing.rowCount) {
    await client.query(`UPDATE employees SET user_id=$1, full_name=$2, initials=$3, designation=$4, department=$5,
      team_name=$6, role=$7, status='Active', updated_at=NOW() WHERE employee_code=$8 AND email=$9`,
    [userId, spec.name, initials(spec.name), spec.designation, spec.department, values[8], spec.role, spec.employeeCode, spec.email]);
    return;
  }
  await client.query(`INSERT INTO employees
    (id, employee_code, user_id, full_name, initials, email, designation, department, team_name, role,
     reporting_manager_name, joining_date, status, responsibilities, task_metrics, monthly_attendance, recent_activity, created_at, updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Development Testing',$11,'Active',$12::jsonb,
      '{"totalAssigned":0,"completed":0,"pending":0,"overdue":0}'::jsonb,
      '{"present":0,"absent":0,"leave":0,"halfDay":0,"wfh":0}'::jsonb,
      '[]'::jsonb,NOW(),NOW())`, [values[0], values[1], values[2], values[3], values[4], values[5], values[6], values[7], values[8], spec.role, today(), values[9]]);
}

async function ensureClientRecord(client, spec) {
  await client.query(`CREATE TABLE IF NOT EXISTS client_management_records (
    id TEXT PRIMARY KEY,
    record_type TEXT NOT NULL CHECK (record_type IN ('client', 'onboarding')),
    payload JSONB NOT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  const id = 'DEV-TEST-CLIENT';
  const found = await client.query('SELECT record_type, payload FROM client_management_records WHERE id=$1 FOR UPDATE', [id]);
  if (found.rowCount && (found.rows[0].record_type !== 'client' || found.rows[0].payload?.email?.toLowerCase() !== spec.email)) {
    throw new Error('Refusing to modify an existing non-test client record at DEV-TEST-CLIENT.');
  }
  const payload = { id, companyName: 'BizTask Development Test Client', contactName: spec.name, email: spec.email, contactNumber: '', status: 'Approved', projects: [] };
  await client.query(`INSERT INTO client_management_records (id, record_type, payload, deleted)
    VALUES ($1,'client',$2::jsonb,FALSE)
    ON CONFLICT (id) DO UPDATE SET payload=EXCLUDED.payload, deleted=FALSE, updated_at=NOW()`, [id, JSON.stringify(payload)]);
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const passwords = new Map(ACCOUNT_SPECS.map((spec) => [spec.key, randomBytes(24).toString('base64url')]));
  const hashes = new Map(await Promise.all(ACCOUNT_SPECS.map(async (spec) => [spec.key, await bcrypt.hash(passwords.get(spec.key), 12)])));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('biztask-dev-test-accounts'))");
    const employeeTable = await client.query("SELECT to_regclass('public.employees') AS table_name");
    if (!employeeTable.rows[0].table_name) throw new Error('The existing employees table is missing. Run the project database setup before creating test accounts.');
    for (const spec of ACCOUNT_SPECS) {
      const userId = await ensureUser(client, spec, hashes.get(spec.key));
      if (spec.employeeCode) await ensureEmployee(client, spec, userId);
      if (spec.role === 'client') await ensureClientRecord(client, spec);
    }
    await client.query('COMMIT');
    const credentials = ACCOUNT_SPECS.map((spec) => ({ email: spec.email, role: spec.role, temporaryPassword: passwords.get(spec.key) }));
    process.stdout.write(`${JSON.stringify({ success: true, credentials }, null, 2)}\n`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  process.stderr.write(`Development test account setup failed: ${error.message}\n`);
  process.exitCode = 1;
});
