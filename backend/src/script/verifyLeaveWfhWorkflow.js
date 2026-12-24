import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import pool from '../config/postgres.js';

const BASE_URL = process.env.VERIFY_BASE_URL || 'http://localhost:5053';

async function api(path, { method = 'GET', token = '', body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.fullName },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );
}

async function run() {
  const [saRes, adminRes, tlRes, empRes] = await Promise.all([
    pool.query(`SELECT id, email, "fullName", role FROM users WHERE role = 'super_admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`),
    pool.query(`SELECT id, email, "fullName", role FROM users WHERE role = 'admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`),
    pool.query(`
      SELECT u.id, u.email, u."fullName", u.role, e.employee_code, e.team_id
      FROM users u
      JOIN employees e ON e.user_id = u.id
      WHERE u.role = 'team_lead' AND u."accountStatus" = 'Active' AND COALESCE(u."mustChangePassword", FALSE) = FALSE
      LIMIT 1
    `),
    pool.query(`
      SELECT u.id, u.email, u."fullName", u.role, e.employee_code, e.team_id
      FROM users u
      JOIN employees e ON e.user_id = u.id
      WHERE u.role = 'employee' AND u."accountStatus" = 'Active' AND COALESCE(u."mustChangePassword", FALSE) = FALSE
      LIMIT 1
    `),
  ]);

  assert.equal(saRes.rowCount > 0, true, 'Active super_admin required');
  assert.equal(empRes.rowCount > 0, true, 'Active linked employee required');

  const saToken = signToken(saRes.rows[0]);
  const adminToken = adminRes.rowCount ? signToken(adminRes.rows[0]) : saToken;
  const tlUser = tlRes.rows[0] || null;
  const tlToken = tlUser ? signToken(tlUser) : null;
  const empUser = empRes.rows[0];
  const empToken = signToken(empUser);

  const createdRequestIds = [];
  const testDates = ['2028-10-10', '2028-10-11', '2028-10-12'];

  await pool.query(
    `DELETE FROM leave_wfh_requests WHERE employee_code = $1 AND start_date = ANY($2::date[])`,
    [empUser.employee_code, testDates],
  ).catch(() => {});

  try {
    // 1. Employee submits Leave, Half-Day, and WFH
    const leaveRes = await api('/api/attendance/leave-requests', {
      method: 'POST',
      token: empToken,
      body: { type: 'Leave', startDate: '2028-10-10', endDate: '2028-10-10', reason: 'Annual family event' },
    });
    assert.equal(leaveRes.status, 201, `Leave failed: ${JSON.stringify(leaveRes.data)}`);
    createdRequestIds.push(leaveRes.data.request.id);
    assert.equal(leaveRes.data.request.requestType, 'Leave');
    assert.equal(leaveRes.data.request.status, 'Pending');

    const halfDayRes = await api('/api/attendance/leave-requests', {
      method: 'POST',
      token: empToken,
      body: { type: 'Half-Day', startDate: '2028-10-11', endDate: '2028-10-11', reason: 'Medical checkup morning' },
    });
    assert.equal(halfDayRes.status, 201, `Half-Day failed: ${JSON.stringify(halfDayRes.data)}`);
    createdRequestIds.push(halfDayRes.data.request.id);
    assert.equal(halfDayRes.data.request.requestType, 'Half-Day');

    const wfhRes = await api('/api/attendance/leave-requests', {
      method: 'POST',
      token: empToken,
      body: { type: 'WFH', startDate: '2028-10-12', endDate: '2028-10-12', reason: 'Focused deep-work day' },
    });
    assert.equal(wfhRes.status, 201, `WFH failed: ${JSON.stringify(wfhRes.data)}`);
    createdRequestIds.push(wfhRes.data.request.id);
    assert.equal(wfhRes.data.request.requestType, 'WFH');
    console.log('PASS: Employee submitted Leave, Half-Day, and WFH requests to PostgreSQL');

    // 2. Overlap rejected
    const overlapRes = await api('/api/attendance/leave-requests', {
      method: 'POST',
      token: empToken,
      body: { type: 'Leave', startDate: '2028-10-10', endDate: '2028-10-10', reason: 'Duplicate date test' },
    });
    assert.equal(overlapRes.status, 409);
    console.log('PASS: Overlapping request rejected (409)');

    // 3. Employee /me returns all 3 requests
    const meRes = await api('/api/attendance/me', { token: empToken });
    assert.equal(meRes.status, 200);
    for (const id of createdRequestIds) {
      assert.equal(meRes.data.leaveRequests.some((r) => r.id === id), true, `Missing ${id} in /me`);
    }
    console.log('PASS: Employee /me returns persisted requests');

    // 4. RBAC: Employee blocked from /attendance and PATCH review
    const empAdminList = await api('/api/attendance', { token: empToken });
    assert.equal(empAdminList.status, 403);
    const empSelfApprove = await api(`/api/attendance/leave-requests/${leaveRes.data.request.id}`, {
      method: 'PATCH',
      token: empToken,
      body: { status: 'Approved' },
    });
    assert.equal(empSelfApprove.status, 403);
    console.log('PASS: Employee blocked (403) from organization queue and self-approval');

    // 5. Admin & Super Admin see all 3 Pending requests
    const adminQueue = await api('/api/attendance', { token: adminToken });
    assert.equal(adminQueue.status, 200);
    assert.equal(adminQueue.data.leaveRequests.some((r) => r.id === leaveRes.data.request.id), true);
    const saQueue = await api('/api/attendance', { token: saToken });
    assert.equal(saQueue.status, 200);
    assert.equal(saQueue.data.leaveRequests.some((r) => r.id === wfhRes.data.request.id), true);
    console.log('PASS: Admin and Super Admin see pending requests in /api/attendance');

    // 6. Team Lead queue & self-approval block
    if (tlToken) {
      const tlQueue = await api('/api/attendance', { token: tlToken });
      assert.equal(tlQueue.status, 200);
      // Team Lead submits own request and tries to self-approve -> 403
      const tlSelfReq = await api('/api/attendance/leave-requests', {
        method: 'POST',
        token: tlToken,
        body: { type: 'WFH', startDate: '2028-10-15', endDate: '2028-10-15', reason: 'Team Lead WFH test' },
      });
      if (tlSelfReq.status === 201) {
        createdRequestIds.push(tlSelfReq.data.request.id);
        const tlSelfApprove = await api(`/api/attendance/leave-requests/${tlSelfReq.data.request.id}`, {
          method: 'PATCH',
          token: tlToken,
          body: { status: 'Approved' },
        });
        assert.equal(tlSelfApprove.status, 403);
        console.log('PASS: Team Lead self-approval blocked (403)');
      }
    }

    // 7. Admin approves Leave, Super Admin rejects WFH with reason
    const approveLeave = await api(`/api/attendance/leave-requests/${leaveRes.data.request.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'Approved', reviewNote: 'Approved by Admin' },
    });
    assert.equal(approveLeave.status, 200);
    assert.equal(approveLeave.data.request.status, 'Approved');

    const rejectWfh = await api(`/api/attendance/leave-requests/${wfhRes.data.request.id}`, {
      method: 'PATCH',
      token: saToken,
      body: { status: 'Rejected', reviewNote: 'In-office sprint demo scheduled' },
    });
    assert.equal(rejectWfh.status, 200);
    assert.equal(rejectWfh.data.request.status, 'Rejected');

    // 8. Verify attendance_records updated for Approved Leave & Employee /me reflects final decisions
    const attRow = await pool.query(
      `SELECT status FROM attendance_records WHERE employee_code = $1 AND attendance_date = '2028-10-10'::date`,
      [empUser.employee_code],
    );
    assert.equal(attRow.rows[0]?.status, 'Leave');

    const meAfter = await api('/api/attendance/me', { token: empToken });
    const leaveAfter = meAfter.data.leaveRequests.find((r) => r.id === leaveRes.data.request.id);
    const wfhAfter = meAfter.data.leaveRequests.find((r) => r.id === wfhRes.data.request.id);
    assert.equal(leaveAfter?.status, 'Approved');
    assert.equal(wfhAfter?.status, 'Rejected');
    assert.equal(wfhAfter?.reviewNote, 'In-office sprint demo scheduled');
    console.log('PASS: Employee sees updated Approved/Rejected statuses and attendance record synced');
  } finally {
    await pool.query(
      `DELETE FROM attendance_records WHERE employee_code = $1 AND attendance_date = ANY($2::date[])`,
      [empUser.employee_code, testDates],
    ).catch(() => {});
    if (createdRequestIds.length) {
      await pool.query(`DELETE FROM leave_wfh_requests WHERE request_code = ANY($1::text[])`, [createdRequestIds]).catch(() => {});
    }
    await pool.end().catch(() => {});
  }
}

run()
  .then(() => {
    console.log('ALL LEAVE & WFH E2E CHECKS PASSED');
    process.exit(0);
  })
  .catch((err) => {
    console.error('LEAVE/WFH E2E FAILED:', err);
    process.exit(1);
  });
