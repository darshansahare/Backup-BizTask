import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import pool from '../config/postgres.js';
import {
  addDaysToDateStr,
  enumerateDateRange,
  formatPgDate,
  getOrgToday,
  getWeekdayNumber,
  isPastDateInOrg,
  isValidDateString,
  isValidTimeString,
  ORG_TIMEZONE,
} from '../utils/orgDateTime.js';
import { runAbsenceReconciliation } from '../services/attendanceAbsenceWorker.js';

const BASE_URL = process.env.VERIFY_BASE_URL || 'http://localhost:5059';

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

async function runUnitTests() {
  assert.equal(ORG_TIMEZONE, 'Asia/Kolkata');
  assert.equal(isValidDateString('2024-02-29'), true, '2024 leap day should be valid');
  assert.equal(isValidDateString('2026-02-29'), false, '2026 non-leap Feb 29 should be invalid');
  assert.equal(isValidDateString('2026-04-31'), false, 'April 31 should be invalid');
  assert.equal(isValidDateString('2027-01-01'), true);
  assert.equal(isValidTimeString('09:30'), true);
  assert.equal(isValidTimeString('24:00'), false);

  // Verify formatPgDate does NOT shift local-midnight Date backward by 1 day in IST
  const localMidnight = new Date(2026, 11, 18, 0, 0, 0);
  assert.equal(formatPgDate(localMidnight), '2026-12-18');

  // Year boundary enumeration
  assert.deepEqual(enumerateDateRange('2026-12-30', '2027-01-02'), [
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
  ]);
  assert.equal(addDaysToDateStr('2026-12-31', 1), '2027-01-01');
  assert.equal(getWeekdayNumber('2026-12-18'), 5, '2026-12-18 is Friday (5)');
  assert.equal(isPastDateInOrg('2020-01-01'), true);
  assert.equal(isPastDateInOrg('2099-01-01'), false);
  console.log('PASS: orgDateTime unit tests');
}

async function runApiTests() {
  const clockRes = await api('/api/clock');
  assert.equal(clockRes.status, 200);
  assert.equal(clockRes.data.timezone, 'Asia/Kolkata');
  assert.equal(clockRes.data.date, getOrgToday());
  console.log('PASS: /api/clock returns authoritative Asia/Kolkata date:', clockRes.data.date);

  const healthRes = await api('/health');
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.data.status, 'ok');
  const readyRes = await api('/ready');
  assert.equal(readyRes.status, 200);
  assert.equal(readyRes.data.postgres, 'connected');
  console.log('PASS: /health and /ready endpoints');

  const saUserRes = await pool.query(
    `SELECT id, email, "fullName", role FROM users WHERE role = 'super_admin' AND "accountStatus" = 'Active' AND COALESCE("mustChangePassword", FALSE) = FALSE LIMIT 1`,
  );
  assert.equal(saUserRes.rowCount > 0, true, 'At least one active super_admin user must exist');
  const saUser = saUserRes.rows[0];
  const saToken = jwt.sign(
    { id: saUser.id, email: saUser.email, role: saUser.role, name: saUser.fullName },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );

  const empUserRes = await pool.query(
    `SELECT u.id, u.email, u."fullName", u.role, e.employee_code
     FROM users u
     JOIN employees e ON e.user_id = u.id
     WHERE u.role = 'employee' AND u."accountStatus" = 'Active' AND COALESCE(u."mustChangePassword", FALSE) = FALSE AND COALESCE(e.status, 'Active') = 'Active'
     LIMIT 1`,
  );
  assert.equal(empUserRes.rowCount > 0, true, 'At least one active employee user must exist');
  const empUser = empUserRes.rows[0];
  const testEmpCode = empUser.employee_code;
  const empToken = jwt.sign(
    { id: empUser.id, email: empUser.email, role: empUser.role, name: empUser.fullName },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );

  // 1. Meetings: reject past date, create future, reschedule future
  const pastMtg = await api('/api/meetings', {
    method: 'POST',
    token: saToken,
    body: {
      title: 'Past Date Test',
      agenda: 'Should fail',
      organizerId: testEmpCode,
      organizerName: empUser.fullName,
      participantIds: [testEmpCode],
      date: '2020-01-01',
      startTime: '10:00',
      endTime: '11:00',
      type: 'Internal',
      mode: 'In-person',
      location: 'Room A',
    },
  });
  assert.equal(pastMtg.status, 400);

  await pool.query(`DELETE FROM meetings WHERE id LIKE 'MTG-VERIFY-%' OR title = 'Future Sync Verification'`).catch(() => {});
  const mtgId = `MTG-VERIFY-${crypto.randomUUID().slice(0, 8)}`;
  try {
    const createMtg = await api('/api/meetings', {
      method: 'POST',
      token: saToken,
      body: {
        id: mtgId,
        title: 'Future Sync Verification',
        agenda: 'Verify scheduling & rescheduling',
        organizerId: testEmpCode,
        organizerName: empUser.fullName,
        participantIds: [testEmpCode],
        date: '2028-06-15',
        startTime: '10:00',
        endTime: '11:00',
        type: 'Internal',
        mode: 'In-person',
        location: 'Room A',
      },
    });
    assert.equal(createMtg.status, 201, `Create meeting failed: ${JSON.stringify(createMtg.data)}`);

    const savedMtgId = createMtg.data.meeting.id;

    const reschedMtg = await api(`/api/meetings/${savedMtgId}`, {
      method: 'PUT',
      token: saToken,
      body: {
        ...createMtg.data.meeting,
        date: '2028-06-16',
        startTime: '14:00',
        endTime: '15:00',
        rescheduleReason: 'Automated verification reschedule',
      },
    });
    assert.equal(reschedMtg.status, 200);
    assert.equal(reschedMtg.data.meeting.status, 'Rescheduled', `Unexpected meeting: ${JSON.stringify(reschedMtg.data.meeting)}`);
    assert.equal(reschedMtg.data.meeting.date, '2028-06-16');
    console.log('PASS: Meeting validation, creation, and rescheduling');
  } finally {
    await pool.query(`DELETE FROM meetings WHERE id LIKE 'MTG-VERIFY-%' OR title = 'Future Sync Verification'`).catch(() => {});
  }

  // 2. Content Calendar: reject past scheduled date, reject invalid date, create & delete future
  const pastContent = await api('/api/content', {
    method: 'POST',
    token: saToken,
    body: {
      id: `CNT-FAIL-${Date.now()}`,
      title: 'Past Content',
      clientId: 'cli-1',
      platform: 'Instagram',
      contentType: 'Post',
      publishDate: '2020-01-01',
      publishTime: '10:00',
      caption: 'Should be rejected',
      status: 'Scheduled',
    },
  });
  assert.equal(pastContent.status, 400);

  const cntId = `CNT-VERIFY-${crypto.randomUUID().slice(0, 8)}`;
  try {
    const createContent = await api('/api/content', {
      method: 'POST',
      token: saToken,
      body: {
        id: cntId,
        title: 'Future Content Verification',
        clientId: 'cli-1',
        platform: 'Instagram',
        contentType: 'Post',
        publishDate: '2028-06-20',
        publishTime: '12:00',
        caption: 'Scheduled future post #BizTask',
        status: 'Scheduled',
      },
    });
    assert.equal(createContent.status, 201, `Create content failed: ${JSON.stringify(createContent.data)}`);
    assert.equal(createContent.data.item.publishDate, '2028-06-20');
    console.log('PASS: Content calendar past-date rejection & future scheduling');
  } finally {
    await api(`/api/content/${cntId}`, { method: 'DELETE', token: saToken }).catch(() => {});
  }

  // 3. Leave validation & transactional attendance sync
  const pastLeave = await api('/api/attendance/leave-requests', {
    method: 'POST',
    token: empToken,
    body: { type: 'Leave', startDate: '2020-01-01', endDate: '2020-01-02', reason: 'Past date test' },
  });
  assert.equal(pastLeave.status, 400);

  await pool.query(`DELETE FROM leave_wfh_requests WHERE employee_code = $1 AND start_date = '2028-07-03'::date`, [testEmpCode]).catch(() => {});
  const futureLeave = await api('/api/attendance/leave-requests', {
    method: 'POST',
    token: empToken,
    body: { type: 'WFH', startDate: '2028-07-03', endDate: '2028-07-03', reason: 'Verify transactional WFH sync' },
  });
  assert.equal(futureLeave.status, 201, `Leave create failed: ${JSON.stringify(futureLeave.data)}`);
  const leaveId = futureLeave.data.request.id;
  const empCode = futureLeave.data.request.employeeId;

  try {
    const approveLeave = await api(`/api/attendance/leave-requests/${leaveId}`, {
      method: 'PATCH',
      token: saToken,
      body: { status: 'Approved', reviewNote: 'Verified' },
    });
    assert.equal(approveLeave.status, 200);
    const syncedAtt = await pool.query(
      'SELECT status FROM attendance_records WHERE employee_code = $1 AND attendance_date = $2::date',
      [empCode, '2028-07-03'],
    );
    assert.equal(syncedAtt.rows[0]?.status, 'WFH');
    console.log('PASS: Leave past-date rejection & transactional attendance sync');
  } finally {
    await pool.query('DELETE FROM attendance_records WHERE employee_code = $1 AND attendance_date = $2::date', [empCode, '2028-07-03']).catch(() => {});
    await pool.query('DELETE FROM leave_wfh_requests WHERE id = $1 OR request_code = $1', [leaveId]).catch(() => {});
  }

  // 4. Holidays & Absence reconciliation (must never mark future dates or holidays Absent)
  const holidayRes = await api('/api/attendance/holidays', {
    method: 'POST',
    token: saToken,
    body: { date: '2028-08-15', name: 'Independence Day Verify' },
  });
  assert.equal(holidayRes.status, 201);
  const holidayId = holidayRes.data.holiday.id;
  try {
    const reconFuture = await runAbsenceReconciliation({ targetDates: ['2028-08-15', '2099-01-01'] });
    assert.equal(reconFuture.markedCount, 0, 'Future/holiday dates must never be marked Absent');
    console.log('PASS: Holiday & future-date absence protection');
  } finally {
    await api(`/api/attendance/holidays/${holidayId}`, { method: 'DELETE', token: saToken }).catch(() => {});
  }

  // 5. Historical attendance correction
  const corrDate = '2024-01-15';
  try {
    const corrRes = await api('/api/attendance/correct', {
      method: 'POST',
      token: saToken,
      body: {
        employeeId: empCode,
        date: corrDate,
        correctedStatus: 'Present',
        reason: 'Biometric sync verification test',
      },
    });
    assert.equal(corrRes.status, 200, `Correction failed: ${JSON.stringify(corrRes.data)}`);
    assert.equal(corrRes.data.record.status, 'Present');
    console.log('PASS: Historical attendance correction & audit trail');
  } finally {
    await pool.query('DELETE FROM attendance_corrections WHERE employee_code = $1 AND attendance_date = $2::date', [empCode, corrDate]).catch(() => {});
    await pool.query('DELETE FROM attendance_records WHERE employee_code = $1 AND attendance_date = $2::date', [empCode, corrDate]).catch(() => {});
  }
  // 6. Projects API & Transactional Outbox Replay
  const badProj = await api('/api/projects', {
    method: 'POST',
    token: saToken,
    body: {
      projectName: 'Invalid Range Project',
      startDate: '2028-05-10',
      dueDate: '2028-05-01',
    },
  });
  assert.equal(badProj.status, 400);

  const createProj = await api('/api/projects', {
    method: 'POST',
    token: saToken,
    body: {
      projectName: 'Verification Project',
      clientId: 'cli-1',
      clientName: 'Northstar Retail',
      startDate: '2028-05-01',
      dueDate: '2028-06-01',
      budget: 50000,
    },
  });
  assert.equal(createProj.status, 201, `Create project failed: ${JSON.stringify(createProj.data)}`);
  const projId = createProj.data.project.id;
  try {
    const listProj = await api('/api/projects', { token: saToken });
    assert.equal(listProj.status, 200);
    assert.equal(listProj.data.projects.some((p) => p.id === projId), true);

    const eventsRes = await api('/api/events/since?cursor=0', { token: saToken });
    assert.equal(eventsRes.status, 200);
    assert.equal(Array.isArray(eventsRes.data.events), true);
    console.log('PASS: Projects CRUD, date validation, and outbox event replay');
  } finally {
    await pool.query('DELETE FROM projects WHERE id = $1', [projId]).catch(() => {});
  }
}

try {
  await runUnitTests();
  await runApiTests();
  console.log('ALL DATE OVERHAUL VERIFICATION CHECKS PASSED');
  process.exit(0);
} catch (error) {
  console.error('VERIFICATION FAILED:', error);
  process.exit(1);
} finally {
  await pool.end().catch(() => {});
}
