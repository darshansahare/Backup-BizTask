import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import pool from '../config/postgres.js';

const BASE_URL = process.env.VERIFY_BASE_URL || 'http://localhost:5054';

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
  const [saRes, adminRes, tlRes, empRes, clientRes] = await Promise.all([
    pool.query(`SELECT id, email, "fullName", role FROM users WHERE role = 'super_admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`),
    pool.query(`SELECT id, email, "fullName", role FROM users WHERE role = 'admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`),
    pool.query(`SELECT id, email, "fullName", role FROM users WHERE role = 'team_lead' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`),
    pool.query(`SELECT id, email, "fullName", role FROM users WHERE role = 'employee' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`),
    pool.query(`
      SELECT u.id, u.email, u."fullName", u.role, r.id AS client_id
      FROM users u
      JOIN client_management_records r ON LOWER(r.payload->>'email') = LOWER(u.email)
      WHERE u.role = 'client' AND u."accountStatus" = 'Active' AND COALESCE(u."mustChangePassword", FALSE) = FALSE
        AND r.record_type = 'client' AND r.deleted = FALSE
      LIMIT 1
    `),
  ]);

  assert.equal(saRes.rowCount > 0, true, 'Active super_admin required');
  assert.equal(empRes.rowCount > 0, true, 'Active employee required');
  assert.equal(clientRes.rowCount > 0, true, 'Active linked client required');

  const saToken = signToken(saRes.rows[0]);
  const adminToken = adminRes.rowCount ? signToken(adminRes.rows[0]) : saToken;
  const tlToken = tlRes.rowCount ? signToken(tlRes.rows[0]) : null;
  const empToken = signToken(empRes.rows[0]);
  const clientUser = clientRes.rows[0];
  const clientToken = signToken(clientUser);

  const createdMetricIds = [];
  const createdFeedbackIds = [];

  try {
    // 1. Projects endpoint role checks
    for (const [label, tok] of [['super_admin', saToken], ['admin', adminToken], ['employee', empToken], ['client', clientToken], ...(tlToken ? [['team_lead', tlToken]] : [])]) {
      const prjRes = await api('/api/projects', { token: tok });
      assert.equal(prjRes.status, 200, `${label} /api/projects failed`);
      assert.equal(Array.isArray(prjRes.data.projects), true);
    }
    console.log('PASS: /api/projects works across all authenticated roles');

    // 2. Growth Metrics persistence & RBAC
    const badMetric = await api('/api/growth-analytics/metrics', {
      method: 'POST',
      token: saToken,
      body: {
        clientId: clientUser.client_id,
        metricName: 'Bad Dates',
        category: 'Traffic',
        unit: 'Visits',
        baselineValue: 100,
        currentValue: 150,
        baselineStart: '2026-12-10',
        baselineEnd: '2026-12-01',
      },
    });
    assert.equal(badMetric.status, 400);

    const empCreateMetric = await api('/api/growth-analytics/metrics', {
      method: 'POST',
      token: empToken,
      body: {
        clientId: clientUser.client_id,
        metricName: 'Unauthorized',
        category: 'Traffic',
        unit: 'Visits',
        baselineValue: 10,
        currentValue: 20,
      },
    });
    assert.equal(empCreateMetric.status, 403);

    const clientCreateMetric = await api('/api/growth-analytics/metrics', {
      method: 'POST',
      token: clientToken,
      body: {
        clientId: clientUser.client_id,
        metricName: 'Unauthorized Client Write',
        category: 'Traffic',
        unit: 'Visits',
        baselineValue: 10,
        currentValue: 20,
      },
    });
    assert.equal(clientCreateMetric.status, 403);

    const empListMetrics = await api('/api/growth-analytics/metrics', { token: empToken });
    assert.equal(empListMetrics.status, 403);

    const createMetric = await api('/api/growth-analytics/metrics', {
      method: 'POST',
      token: saToken,
      body: {
        clientId: clientUser.client_id,
        metricName: 'Organic Leads E2E',
        category: 'Lead Generation',
        unit: 'Leads',
        baselineValue: 120,
        currentValue: 195,
        baselineStart: '2026-11-01',
        baselineEnd: '2026-11-30',
        currentStart: '2026-12-01',
        currentEnd: '2026-12-24',
        dataSource: 'GA4 + CRM',
      },
    });
    assert.equal(createMetric.status, 201, `Create metric failed: ${JSON.stringify(createMetric.data)}`);
    const metric = createMetric.data.metric;
    createdMetricIds.push(metric.id);

    const updateMetric = await api(`/api/growth-analytics/metrics/${metric.id}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        ...metric,
        currentValue: 210,
      },
    });
    assert.equal(updateMetric.status, 200);
    assert.equal(updateMetric.data.metric.currentValue, 210);
    assert.equal(updateMetric.data.metric.changeHistory.length, 2);

    const clientMetrics = await api('/api/growth-analytics/metrics', { token: clientToken });
    assert.equal(clientMetrics.status, 200);
    const foundMetric = clientMetrics.data.metrics.find((m) => m.id === metric.id);
    assert.equal(foundMetric?.currentValue, 210);
    console.log('PASS: Client growth metrics persisted in PostgreSQL, updated, and scoped by role');

    // 3. Client Feedback persistence & RBAC
    const empFeedback = await api('/api/reviews/client-feedback', { token: empToken });
    assert.equal(empFeedback.status, 403);

    const createFb = await api('/api/reviews/client-feedback', {
      method: 'POST',
      token: clientToken,
      body: {
        rating: 5,
        comment: 'Great delivery on Q4 campaign!',
      },
    });
    assert.equal(createFb.status, 201, `Create feedback failed: ${JSON.stringify(createFb.data)}`);
    const fb = createFb.data.feedback;
    createdFeedbackIds.push(fb.id);
    assert.equal(fb.clientId, clientUser.client_id);

    const ackFb = await api(`/api/reviews/client-feedback/${fb.id}/acknowledge`, {
      method: 'PATCH',
      token: adminToken,
      body: { internalNote: 'Shared with creative team.' },
    });
    assert.equal(ackFb.status, 200);
    assert.equal(ackFb.data.feedback.acknowledged, true);

    const clientFbList = await api('/api/reviews/client-feedback', { token: clientToken });
    assert.equal(clientFbList.status, 200);
    assert.equal(clientFbList.data.feedback.find((f) => f.id === fb.id)?.acknowledged, true);
    console.log('PASS: Client feedback persisted in PostgreSQL and acknowledged by Admin');
  } finally {
    if (createdMetricIds.length) {
      await pool.query('DELETE FROM client_growth_metrics WHERE id = ANY($1::text[])', [createdMetricIds]).catch(() => {});
    }
    if (createdFeedbackIds.length) {
      await pool.query('DELETE FROM client_feedback WHERE id = ANY($1::text[])', [createdFeedbackIds]).catch(() => {});
    }
    await pool.end().catch(() => {});
  }
}

run()
  .then(() => {
    console.log('ALL METRICS, FEEDBACK, AND PROJECT RBAC CHECKS PASSED');
    process.exit(0);
  })
  .catch((err) => {
    console.error('VERIFICATION FAILED:', err);
    process.exit(1);
  });
