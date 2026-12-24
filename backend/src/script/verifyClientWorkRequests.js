import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import pool from '../config/postgres.js';

const BASE_URL = process.env.VERIFY_BASE_URL || 'http://localhost:5057';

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
  const saRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'super_admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`,
  );
  const adminRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`,
  );
  const empRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'employee' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`,
  );
  const clientRes = await pool.query(
    `SELECT u.id, u.email, u."fullName", u.role, r.id AS client_id
     FROM users u
     JOIN client_management_records r ON LOWER(r.payload->>'email') = LOWER(u.email)
     WHERE u.role = 'client' AND u."accountStatus" = 'Active' AND COALESCE(u."mustChangePassword", FALSE) = FALSE
       AND r.record_type = 'client' AND r.deleted = FALSE
     LIMIT 1`,
  );

  assert.equal(saRes.rowCount > 0, true, 'Active super_admin required');
  assert.equal(empRes.rowCount > 0, true, 'Active employee required');
  assert.equal(clientRes.rowCount > 0, true, 'Active linked client user required');

  const saToken = signToken(saRes.rows[0]);
  const adminToken = adminRes.rowCount ? signToken(adminRes.rows[0]) : saToken;
  const empToken = signToken(empRes.rows[0]);
  const clientUser = clientRes.rows[0];
  const clientToken = signToken(clientUser);

  const createdIds = [];

  try {
    // 1. Client submits request 1 (even if body tries to spoof clientId)
    const create1 = await api('/api/client-work-requests', {
      method: 'POST',
      token: clientToken,
      body: {
        clientId: 'SPOOFED-CLIENT-ID',
        title: 'E2E Approval Test Request',
        description: 'Testing end-to-end client -> admin approval persistence.',
        requestedDeadline: '2028-09-15',
        priority: 'High',
      },
    });
    assert.equal(create1.status, 201, `Create failed: ${JSON.stringify(create1.data)}`);
    const req1 = create1.data.request;
    createdIds.push(req1.id);
    assert.equal(req1.status, 'Pending Approval');
    assert.equal(req1.clientId, clientUser.client_id, 'Must use server-resolved clientId');
    console.log('PASS: Client submitted work request:', req1.id);

    // 2. Client views own requests
    const clientList1 = await api('/api/client-work-requests', { token: clientToken });
    assert.equal(clientList1.status, 200);
    assert.equal(clientList1.data.requests.some((r) => r.id === req1.id), true);
    console.log('PASS: Client sees own submitted request');

    // 3. RBAC: Client and Employee cannot access admin queue or approve
    const clientAdminAttempt = await api('/api/client-work-requests/admin', { token: clientToken });
    assert.equal(clientAdminAttempt.status, 403);
    const clientApproveAttempt = await api(`/api/client-work-requests/${req1.id}/approve`, {
      method: 'PATCH',
      token: clientToken,
      body: {},
    });
    assert.equal(clientApproveAttempt.status, 403);
    const empApproveAttempt = await api(`/api/client-work-requests/${req1.id}/approve`, {
      method: 'PATCH',
      token: empToken,
      body: {},
    });
    assert.equal(empApproveAttempt.status, 403);
    console.log('PASS: Client & Employee blocked (403) from admin queue and approval');

    // 4. Admin & Super Admin see the pending request in /admin (both Pending Approval and legacy Pending filter)
    const adminQueue = await api('/api/client-work-requests/admin?status=Pending%20Approval', { token: adminToken });
    assert.equal(adminQueue.status, 200);
    assert.equal(adminQueue.data.requests.some((r) => r.id === req1.id), true);
    const saQueue = await api('/api/client-work-requests/admin', { token: saToken });
    assert.equal(saQueue.status, 200);
    assert.equal(saQueue.data.requests.some((r) => r.id === req1.id), true);
    const empScoped = await api('/api/client-work-requests/scoped', { token: empToken });
    assert.equal(empScoped.status, 200);
    assert.equal(Array.isArray(empScoped.data.requests), true);
    console.log('PASS: Admin, Super Admin, and Employee scoped endpoints return valid work requests');

    // 5. Admin approves request 1
    const approveRes = await api(`/api/client-work-requests/${req1.id}/approve`, {
      method: 'PATCH',
      token: adminToken,
      body: { reviewNote: 'Approved for Q3 sprint.' },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.request.status, 'Approved');
    assert.equal(approveRes.data.request.reviewNote, 'Approved for Q3 sprint.');

    // 6. Concurrent / duplicate review blocked (409)
    const doubleReview = await api(`/api/client-work-requests/${req1.id}/reject`, {
      method: 'PATCH',
      token: saToken,
      body: { reason: 'Duplicate review attempt' },
    });
    assert.equal(doubleReview.status, 409);
    console.log('PASS: Approval persisted and concurrent second review rejected (409)');

    // 7. Client re-fetches (simulating refresh / re-login) and sees Approved
    const clientList2 = await api('/api/client-work-requests', { token: clientToken });
    const updated1 = clientList2.data.requests.find((r) => r.id === req1.id);
    assert.equal(updated1?.status, 'Approved');
    assert.equal(updated1?.reviewNote, 'Approved for Q3 sprint.');
    console.log('PASS: Client sees Approved status after refresh');

    // 8. Client submits request 2, Super Admin rejects with mandatory reason
    const create2 = await api('/api/client-work-requests', {
      method: 'POST',
      token: clientToken,
      body: {
        title: 'E2E Rejection Test Request',
        description: 'Testing rejection reason persistence.',
        requestedDeadline: '2028-09-20',
        priority: 'Low',
      },
    });
    assert.equal(create2.status, 201);
    const req2 = create2.data.request;
    createdIds.push(req2.id);

    const rejectNoReason = await api(`/api/client-work-requests/${req2.id}/reject`, {
      method: 'PATCH',
      token: saToken,
      body: { reason: '' },
    });
    assert.equal(rejectNoReason.status, 400);

    const rejectRes = await api(`/api/client-work-requests/${req2.id}/reject`, {
      method: 'PATCH',
      token: saToken,
      body: { reason: 'Out of current retainer scope.' },
    });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.data.request.status, 'Rejected');

    const clientList3 = await api('/api/client-work-requests', { token: clientToken });
    const updated2 = clientList3.data.requests.find((r) => r.id === req2.id);
    assert.equal(updated2?.status, 'Rejected');
    assert.equal(updated2?.reviewNote, 'Out of current retainer scope.');
    console.log('PASS: Rejection reason persisted and visible in Client Portal');
  } finally {
    if (createdIds.length) {
      await pool.query('DELETE FROM client_work_requests WHERE id = ANY($1::text[])', [createdIds]).catch(() => {});
    }
    await pool.end().catch(() => {});
  }
}

run()
  .then(() => {
    console.log('ALL CLIENT WORK REQUEST E2E CHECKS PASSED');
    process.exit(0);
  })
  .catch((err) => {
    console.error('E2E VERIFICATION FAILED:', err);
    process.exit(1);
  });
