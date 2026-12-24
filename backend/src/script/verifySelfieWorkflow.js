import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/postgres.js';
import { closeCassandra } from '../config/cassandra.js';
import attendanceRoutes from '../routes/attendanceRoutes.js';
import {
  deleteTemporarySelfie,
  ensureCassandraSelfieTable,
  getTemporarySelfie,
  MAX_SELFIE_BYTES,
  saveTemporarySelfie,
} from '../services/selfieStorageService.js';

const PORT = 5052;

// 1x1 transparent PNG
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const SAMPLE_DATA_URL = `data:image/png;base64,${SAMPLE_PNG_BASE64}`;
const SAMPLE_BUFFER = Buffer.from(SAMPLE_PNG_BASE64, 'base64');

function signUserToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );
}

async function run() {
  const createdAttendanceIds = [];
  const createdSelfieIds = [];

  const app = express();
  app.use(express.json({ limit: '6mb' }));
  app.use('/api/attendance', attendanceRoutes);

  const server = await new Promise((resolve) => {
    const srv = app.listen(PORT, () => resolve(srv));
  });

  try {
    console.log('1. Testing Cassandra blob storage & TTL 86400...');
    const client = await ensureCassandraSelfieTable();
    const saved = await saveTemporarySelfie({
      employeeCode: 'TEST-EMP-001',
      userId: crypto.randomUUID(),
      attendanceDate: '2026-12-24',
      dataUrl: SAMPLE_DATA_URL,
    });
    createdSelfieIds.push(saved.selfieId);
    assert.equal(saved.storedInCassandra, true);

    const cassRowRes = await client.execute(
      `SELECT TTL(image_data) AS ttl_sec, mime_type, image_data FROM attendance_selfies WHERE selfie_id = ? LIMIT 1`,
      [saved.selfieId],
      { prepare: true },
    );
    assert.equal(cassRowRes.rowLength, 1, 'Selfie row should exist in Cassandra');
    const cassRow = cassRowRes.first();
    assert.ok(cassRow.ttl_sec > 86000 && cassRow.ttl_sec <= 86400, `Expected TTL <= 86400, got ${cassRow.ttl_sec}`);
    assert.equal(cassRow.mime_type, 'image/png');
    assert.equal(Buffer.compare(Buffer.from(cassRow.image_data), SAMPLE_BUFFER), 0, 'Cassandra blob bytes must match uploaded image');

    const retrieved = await getTemporarySelfie(saved.selfieId);
    assert.equal(retrieved.expired, false);
    assert.equal(Buffer.compare(retrieved.buffer, SAMPLE_BUFFER), 0);
    console.log('   OK: Cassandra blob stored with TTL =', cassRow.ttl_sec, 's');

    console.log('2. Testing oversized & invalid selfie rejection...');
    const bigBase64 = Buffer.alloc(MAX_SELFIE_BYTES + 100, 1).toString('base64');
    await assert.rejects(
      () =>
        saveTemporarySelfie({
          employeeCode: 'TEST-EMP-001',
          userId: 'u1',
          attendanceDate: '2026-12-24',
          dataUrl: `data:image/png;base64,${bigBase64}`,
        }),
      (err) => err.statusCode === 413,
    );
    await assert.rejects(
      () =>
        saveTemporarySelfie({
          employeeCode: 'TEST-EMP-001',
          userId: 'u1',
          attendanceDate: '2026-12-24',
          dataUrl: 'invalid-data-url',
        }),
      (err) => err.statusCode === 400,
    );
    console.log('   OK: Oversized (413) & invalid (400) selfies rejected');

    console.log('3. Testing RBAC selfie retrieval across Employee, Team Lead, Admin, Super Admin...');
    const usersRes = await pool.query(
      `SELECT u.id, u.email, u.role, e.employee_code, e.team_id, e.reporting_manager_id
       FROM users u
       LEFT JOIN employees e ON LOWER(e.email) = LOWER(u.email)`,
    );
    const byRole = {
      employee: usersRes.rows.filter((r) => r.role === 'employee' && r.employee_code),
      team_lead: usersRes.rows.filter((r) => r.role === 'team_lead' && r.employee_code),
      admin: usersRes.rows.filter((r) => r.role === 'admin'),
      super_admin: usersRes.rows.filter((r) => r.role === 'super_admin'),
    };

    const targetEmp = byRole.employee[0];
    assert.ok(targetEmp, 'Need at least one active employee in DB for RBAC test');

    const testAttendanceId = crypto.randomUUID();
    const testDate = '2099-12-31';
    await pool.query(
      `INSERT INTO attendance_records (
        id, employee_code, user_id, account_role, attendance_date, work_mode, status,
        check_in_at, check_in_time, selfie_id, selfie_expires_at
      ) VALUES ($1, $2, $3, 'employee', $4, 'Present', 'Present', NOW(), '09:15', $5, NOW() + INTERVAL '24 hours')`,
      [testAttendanceId, targetEmp.employee_code, targetEmp.id, testDate, saved.selfieId],
    );
    createdAttendanceIds.push(testAttendanceId);

    const fetchSelfie = async (user) => {
      const res = await fetch(`http://127.0.0.1:${PORT}/api/attendance/selfie/${saved.selfieId}`, {
        headers: { Authorization: `Bearer ${signUserToken(user)}` },
      });
      return { status: res.status, body: await res.json() };
    };

    // Owner employee -> 200
    const empOwn = await fetchSelfie(targetEmp);
    assert.equal(empOwn.status, 200, `Owner employee expected 200, got ${empOwn.status}`);
    assert.equal(empOwn.body.dataUrl, SAMPLE_DATA_URL);

    // Other employee -> 403
    const otherEmp = byRole.employee.find((e) => e.id !== targetEmp.id);
    if (otherEmp) {
      const empOther = await fetchSelfie(otherEmp);
      assert.equal(empOther.status, 403, `Other employee expected 403, got ${empOther.status}`);
    }

    // Team lead: check matching vs non-matching
    const matchingLead = byRole.team_lead.find(
      (tl) =>
        tl.employee_code === targetEmp.reporting_manager_id ||
        (tl.team_id && tl.team_id === targetEmp.team_id),
    );
    if (matchingLead) {
      const tlOk = await fetchSelfie(matchingLead);
      assert.equal(tlOk.status, 200, `Matching team lead expected 200, got ${tlOk.status}`);
    }
    const nonMatchingLead = byRole.team_lead.find(
      (tl) =>
        tl.employee_code !== targetEmp.reporting_manager_id &&
        (!tl.team_id || tl.team_id !== targetEmp.team_id) &&
        tl.id !== targetEmp.id,
    );
    if (nonMatchingLead) {
      const tlDeny = await fetchSelfie(nonMatchingLead);
      assert.equal(tlDeny.status, 403, `Non-matching team lead expected 403, got ${tlDeny.status}`);
    }

    // Admin -> 200
    if (byRole.admin[0]) {
      const admRes = await fetchSelfie(byRole.admin[0]);
      assert.equal(admRes.status, 200, `Admin expected 200, got ${admRes.status}`);
    }

    // Super Admin -> 200
    if (byRole.super_admin[0]) {
      const saRes = await fetchSelfie(byRole.super_admin[0]);
      assert.equal(saRes.status, 200, `Super Admin expected 200, got ${saRes.status}`);
    }
    console.log('   OK: RBAC checks passed for all available roles');

    console.log('4. Testing deletion / TTL expiry response (410)...');
    const deleted = await deleteTemporarySelfie(saved.selfieId);
    assert.equal(deleted, true);
    const expiredRes = await fetchSelfie(targetEmp);
    assert.equal(expiredRes.status, 410, `Deleted/expired selfie expected 410, got ${expiredRes.status}`);
    assert.equal(expiredRes.body.expired, true);
    console.log('   OK: Expired/deleted selfie returns HTTP 410');

    console.log('ALL SELFIE WORKFLOW CHECKS PASSED!');
  } finally {
    if (createdAttendanceIds.length) {
      await pool.query(`DELETE FROM attendance_records WHERE id = ANY($1::uuid[])`, [createdAttendanceIds]).catch(() => {});
    }
    for (const sid of createdSelfieIds) {
      await deleteTemporarySelfie(sid).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await closeCassandra().catch(() => {});
    await pool.end().catch(() => {});
  }
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
