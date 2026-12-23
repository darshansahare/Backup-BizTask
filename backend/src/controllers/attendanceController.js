import crypto from 'node:crypto';
import pool from '../config/postgres.js';
import { recordActivity } from '../services/activityLogService.js';
import { awardPerformancePoints } from '../services/performanceService.js';
import { getTemporarySelfie, saveTemporarySelfie } from '../services/selfieStorageService.js';
import { emitDomainEvent, SOCKET_EVENTS } from '../services/socketService.js';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

let initialized;

export const initializeAttendanceTables = () =>
  (initialized ||= pool.query(`
    CREATE TABLE IF NOT EXISTS attendance_records (
      id UUID PRIMARY KEY,
      employee_code TEXT NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      account_role TEXT NOT NULL DEFAULT 'employee',
      attendance_date DATE NOT NULL,
      work_mode TEXT NOT NULL DEFAULT 'Present',
      status TEXT NOT NULL DEFAULT 'Present',
      check_in_at TIMESTAMPTZ,
      check_out_at TIMESTAMPTZ,
      check_in_time TEXT,
      check_out_time TEXT,
      gps_lat DOUBLE PRECISION,
      gps_lng DOUBLE PRECISION,
      gps_accuracy DOUBLE PRECISION,
      distance_meters DOUBLE PRECISION,
      geofence_verified BOOLEAN NOT NULL DEFAULT FALSE,
      network_verified BOOLEAN NOT NULL DEFAULT FALSE,
      network_ip TEXT,
      network_note TEXT,
      selfie_id TEXT,
      selfie_expires_at TIMESTAMPTZ,
      report_submitted BOOLEAN NOT NULL DEFAULT FALSE,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (employee_code, attendance_date)
    );
    CREATE INDEX IF NOT EXISTS attendance_records_date_idx ON attendance_records (attendance_date DESC);
    ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS account_role TEXT NOT NULL DEFAULT 'employee';
    UPDATE attendance_records a SET account_role = u.role
      FROM users u WHERE a.user_id = u.id AND a.account_role = 'employee' AND u.role <> 'employee';

    CREATE TABLE IF NOT EXISTS leave_wfh_requests (
      id UUID PRIMARY KEY,
      request_code TEXT NOT NULL UNIQUE,
      employee_code TEXT NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      employee_name TEXT NOT NULL,
      department TEXT,
      team_name TEXT,
      request_type TEXT NOT NULL CHECK (request_type IN ('Leave', 'WFH', 'Half-Day')),
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
      reviewed_by TEXT,
      review_note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS leave_wfh_requests_emp_idx ON leave_wfh_requests (employee_code, created_at DESC);
    ALTER TABLE leave_wfh_requests DROP CONSTRAINT IF EXISTS leave_wfh_requests_request_type_check;
    ALTER TABLE leave_wfh_requests ADD CONSTRAINT leave_wfh_requests_request_type_check
      CHECK (request_type IN ('Leave', 'WFH', 'Half-Day'));
  `));

const getServerDateStr = (date = new Date()) => {
  // Format in Asia/Kolkata or server local date YYYY-MM-DD consistently
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.ATTENDANCE_TIMEZONE || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
};

const getServerHHMM = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: process.env.ATTENDANCE_TIMEZONE || 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const h = parts.find((p) => p.type === 'hour')?.value || '09';
  const min = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${h}:${min}`;
};

const toDateOnly = (val) => {
  if (!(val instanceof Date)) return String(val || '').slice(0, 10);
  const y = val.getFullYear();
  const m = String(val.getMonth() + 1).padStart(2, '0');
  const d = String(val.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const verifyGeofence = (lat, lng, workMode) => {
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  if (!hasCoords) {
    return { valid: false, verified: false, distanceMeters: null, reason: 'Valid GPS coordinates are required for check-in.' };
  }

  const officeLat = Number(process.env.OFFICE_LAT);
  const officeLng = Number(process.env.OFFICE_LNG);
  const radius = Number(process.env.OFFICE_GEOFENCE_RADIUS_METERS || 500);

  if (!Number.isFinite(officeLat) || !Number.isFinite(officeLng)) {
    return { valid: true, verified: true, distanceMeters: null, reason: 'GPS captured (no office geofence coordinates configured).' };
  }

  const distanceMeters = Math.round(haversineMeters(lat, lng, officeLat, officeLng));
  if (workMode === 'WFH') {
    return { valid: true, verified: true, distanceMeters, reason: 'WFH location recorded.' };
  }

  if (distanceMeters > radius) {
    return {
      valid: false,
      verified: false,
      distanceMeters,
      reason: `You are ${distanceMeters}m away from the office geofence (allowed: ${radius}m). Switch to WFH if working remotely.`,
    };
  }

  return { valid: true, verified: true, distanceMeters, reason: `Within office geofence (${distanceMeters}m).` };
};

const verifyOfficeNetwork = (req, workMode) => {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket?.remoteAddress || req.ip || '';
  const clientIp = rawIp.replace(/^::ffff:/, '');

  const configured = (process.env.OFFICE_TRUSTED_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (workMode === 'WFH') {
    return {
      verified: true,
      ip: clientIp,
      note: 'Remote WFH network session recorded by server.',
    };
  }

  if (configured.length === 0) {
    return {
      verified: true,
      ip: clientIp,
      note: `Server network check recorded (${clientIp || 'unknown IP'}). Configure OFFICE_TRUSTED_IPS for strict subnet enforcement.`,
    };
  }

  const matched = configured.some((prefix) => clientIp === prefix || clientIp.startsWith(prefix));
  return {
    verified: matched,
    ip: clientIp,
    note: matched
      ? `Verified trusted office network (${clientIp}).`
      : `Client IP (${clientIp}) is outside configured office network ranges.`,
  };
};

const resolveEmployeeContext = async (userId) => {
  const userRes = await pool.query(
    `SELECT u.id, u."fullName", u.email, u.role, e.employee_code, e.department, e.team_id, e.team_name
     FROM users u
     LEFT JOIN employees e ON e.user_id = u.id OR LOWER(e.email) = LOWER(u.email)
     WHERE u.id = $1
     LIMIT 1`,
    [userId],
  );
  const row = userRes.rows[0];
  if (!row) return null;
  return {
    userId: row.id,
    fullName: row.fullName,
    email: row.email,
    role: row.role,
    employeeCode: row.employee_code || `USR-${String(row.id).slice(0, 8).toUpperCase()}`,
    attendanceCode: row.role === 'team_lead'
      ? `TEAMLEAD-${String(row.id).replaceAll('-', '').slice(0, 12).toUpperCase()}`
      : row.employee_code || `USR-${String(row.id).slice(0, 8).toUpperCase()}`,
    department: row.department || 'Operations',
    teamId: row.team_id || '',
    teamName: row.team_name || '',
  };
};

<<<<<<< HEAD
const mapAttendanceRow = (row) => ({
  id: row.id,
  employeeId: row.employee_code,
  key: `${row.employee_code}_${toDateOnly(row.attendance_date)}`,
  accountRole: row.account_role || null,
  date: toDateOnly(row.attendance_date),
  workMode: row.work_mode,
  status: row.status,
  checkIn: row.check_in_time || null,
  checkOut: row.check_out_time || null,
  checkInAt: row.check_in_at ? new Date(row.check_in_at).toISOString() : null,
  checkOutAt: row.check_out_at ? new Date(row.check_out_at).toISOString() : null,
  gps:
    row.gps_lat != null && row.gps_lng != null
      ? {
          lat: row.gps_lat,
          lng: row.gps_lng,
          accuracy: row.gps_accuracy,
          distanceMeters: row.distance_meters,
          geofenceVerified: row.geofence_verified,
        }
      : null,
  networkVerified: row.network_verified,
  networkNote: row.network_note || '',
  photoVerified: Boolean(row.selfie_id),
  selfieId: row.selfie_id || null,
  selfieExpiresAt: row.selfie_expires_at ? new Date(row.selfie_expires_at).toISOString() : null,
  reportStatus: row.report_submitted ? 'Submitted' : 'Pending',
  photoStatus: !row.selfie_id
    ? 'not_required'
    : row.selfie_expires_at && new Date(row.selfie_expires_at) <= new Date()
      ? 'expired'
      : 'available',
  photoNote: !row.selfie_id
    ? 'No check-in photo is available for this record.'
    : row.selfie_expires_at && new Date(row.selfie_expires_at) <= new Date()
      ? 'Photo expired under the 24-hour retention policy.'
      : 'Check-in photo is available under the 24-hour retention policy.',
  gpsZone: row.work_mode === 'WFH'
    ? 'Authorized remote work location'
    : row.geofence_verified
      ? `Office geofence verified${row.distance_meters == null ? '' : ` (${Math.round(row.distance_meters)}m)`}`
      : 'Not applicable',
  confirmedPolicy: ['Present', 'Late', 'Half-Day', 'Absent', 'Leave', 'WFH'].includes(row.status),
  sourceNote: row.notes || 'Attendance record saved by the backend.',
  workingHours: row.check_in_at && row.check_out_at
    ? Math.max(0, Math.round((new Date(row.check_out_at) - new Date(row.check_in_at)) / 36000) / 100)
    : null,
  notes: row.notes || '',
  source: 'backend',
});
=======
const mapAttendanceRow = (row) => {
  const hasSelfie = Boolean(row.selfie_id);
  const expiresMs = row.selfie_expires_at ? new Date(row.selfie_expires_at).getTime() : 0;
  const isExpired = hasSelfie && expiresMs > 0 && expiresMs <= Date.now();
  const photoStatus = !hasSelfie ? 'none' : isExpired ? 'expired' : 'available';
  const photoNote = !hasSelfie
    ? 'No check-in photo captured.'
    : isExpired
      ? 'Check-in selfie automatically expired after 24 hours.'
      : 'Selfie retained for 24 hours from check-in.';

  const gpsZone =
    row.work_mode === 'WFH'
      ? `Remote WFH${row.gps_accuracy != null ? ` (±${Math.round(row.gps_accuracy)}m)` : ''}`
      : row.distance_meters != null
        ? `Office Geofence (${Math.round(row.distance_meters)}m)`
        : row.notes || 'Office Check-In';

  return {
    id: row.id,
    employeeId: row.employee_code,
    date: toDateOnly(row.attendance_date),
    workMode: row.work_mode,
    status: row.status,
    checkIn: row.check_in_time || null,
    checkOut: row.check_out_time || null,
    checkInAt: row.check_in_at ? new Date(row.check_in_at).toISOString() : null,
    checkOutAt: row.check_out_at ? new Date(row.check_out_at).toISOString() : null,
    gps:
      row.gps_lat != null && row.gps_lng != null
        ? {
            lat: row.gps_lat,
            lng: row.gps_lng,
            accuracy: row.gps_accuracy,
            distanceMeters: row.distance_meters,
            geofenceVerified: row.geofence_verified,
          }
        : null,
    gpsZone,
    networkVerified: row.network_verified,
    networkNote: row.network_note || '',
    photoVerified: photoStatus === 'available',
    photoStatus,
    photoNote,
    selfieId: row.selfie_id || null,
    selfieExpiresAt: row.selfie_expires_at ? new Date(row.selfie_expires_at).toISOString() : null,
    reportStatus: row.report_submitted ? 'Submitted' : 'Pending',
    workingHours:
      row.check_in_at && row.check_out_at
        ? Math.max(0, Math.round((new Date(row.check_out_at) - new Date(row.check_in_at)) / 36000) / 100)
        : null,
    notes: row.notes || '',
    source: 'backend',
  };
};
>>>>>>> c484cfde99003f521df4621dff0eb6f83245f109

const mapLeaveRow = (row) => ({
  id: row.request_code,
  dbId: row.id,
  employeeId: row.employee_code,
  employeeName: row.employee_name,
  department: row.department || '',
  teamName: row.team_name || '',
  type: row.request_type,
  requestType: row.request_type,
  startDate: toDateOnly(row.start_date),
  endDate: toDateOnly(row.end_date),
  reason: row.reason,
  status: row.status,
  reviewedBy: row.reviewed_by || null,
  reviewNote: row.review_note || '',
  decisionReason: row.review_note || (row.status === 'Approved' ? `Approved by ${row.reviewed_by || 'reviewer'}.` : ''),
  createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  reviewedAt: row.status === 'Pending' ? null : (row.updated_at ? new Date(row.updated_at).toISOString() : null),
});

export const getMyAttendance = async (req, res) => {
  try {
    await initializeAttendanceTables();
    const ctx = await resolveEmployeeContext(req.user.id);
    if (!ctx) return res.status(404).json({ success: false, message: 'User not found.' });

    const serverDate = getServerDateStr();
    const recordsRes = await pool.query(
      `SELECT * FROM attendance_records
       WHERE (user_id = $1 AND account_role = $2)
          OR (user_id = $1 AND employee_code = $3)
       ORDER BY attendance_date DESC
       LIMIT 90`,
      [ctx.userId, ctx.role, ctx.employeeCode],
    );

    const leavesRes = await pool.query(
      `SELECT * FROM leave_wfh_requests
       WHERE employee_code = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [ctx.employeeCode],
    );

    const records = recordsRes.rows.map((row) => ({
      ...mapAttendanceRow(row),
      ...(ctx.role === 'team_lead' ? { employeeId: ctx.attendanceCode } : {}),
    }));
    const todayRecord = records.find((r) => r.date === serverDate) || null;

    return res.json({
      success: true,
      serverDate,
      employeeId: ctx.attendanceCode,
      todayRecord,
      records,
      leaveRequests: leavesRes.rows.map(mapLeaveRow),
    });
  } catch (error) {
    console.error('Get my attendance error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load attendance.' });
  }
};

export const checkIn = async (req, res) => {
  try {
    await initializeAttendanceTables();
    const ctx = await resolveEmployeeContext(req.user.id);
    if (!ctx) return res.status(404).json({ success: false, message: 'User not found.' });

    const now = new Date();
    const serverDate = getServerDateStr(now);
    const serverTime = getServerHHMM(now);
    const workMode = req.body?.workMode === 'WFH' ? 'WFH' : 'Present';
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const accuracy = req.body?.accuracy != null ? Number(req.body.accuracy) : null;
    const selfieDataUrl = req.body?.selfieDataUrl;

    const existingRes = await pool.query(
      `SELECT id, check_in_at FROM attendance_records
       WHERE user_id = $1 AND account_role = $2 AND attendance_date = $3 LIMIT 1`,
      [ctx.userId, ctx.role, serverDate],
    );
    if (existingRes.rows[0]?.check_in_at) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate check-in prevented: you have already checked in today.',
      });
    }

    const geo = verifyGeofence(lat, lng, workMode);
    if (!geo.valid) {
      return res.status(403).json({ success: false, message: geo.reason });
    }

    const net = verifyOfficeNetwork(req, workMode);
    if (!net.verified && process.env.OFFICE_TRUSTED_IPS) {
      return res.status(403).json({ success: false, message: net.note });
    }

    const selfie = await saveTemporarySelfie({
      employeeCode: ctx.attendanceCode,
      userId: ctx.userId,
      attendanceDate: serverDate,
      dataUrl: selfieDataUrl,
    });

    const lateCutoff = process.env.OFFICE_LATE_CUTOFF || '09:30';
    const status =
      workMode === 'WFH' ? 'WFH' : serverTime > lateCutoff ? 'Late' : 'Present';

    const reportCheck = await pool.query(
      `SELECT 1 FROM daily_work_reports WHERE employee_code = $1 AND report_date = $2 LIMIT 1`,
      [ctx.employeeCode, serverDate],
    ).catch(() => ({ rowCount: 0 }));

    const insertRes = await pool.query(
      `INSERT INTO attendance_records (
        id, employee_code, user_id, account_role, attendance_date, work_mode, status,
        check_in_at, check_in_time, gps_lat, gps_lng, gps_accuracy, distance_meters,
        geofence_verified, network_verified, network_ip, network_note,
        selfie_id, selfie_expires_at, report_submitted, notes
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17,
        $18, $19, $20, $21
      )
      RETURNING *`,
      [
        crypto.randomUUID(),
        ctx.attendanceCode,
        ctx.userId,
        ctx.role,
        serverDate,
        workMode,
        status,
        now,
        serverTime,
        lat,
        lng,
        accuracy,
        geo.distanceMeters,
        geo.verified,
        net.verified,
        net.ip,
        net.note,
        selfie.selfieId,
        selfie.expiresAt,
        reportCheck.rowCount > 0,
        geo.reason,
      ],
    );

    await awardPerformancePoints({
      employeeCode: ctx.attendanceCode,
      userId: ctx.userId,
      category: 'attendance',
      eventKey: `attendance:${ctx.employeeCode}:${serverDate}`,
      description: `Marked attendance (${status}) on ${serverDate}`,
    }).catch(() => {});

    recordActivity(req, {
      module: 'Attendance',
      action: 'check_in',
      entityId: ctx.attendanceCode,
      description: `Checked in (${status}) at ${serverTime}.`,
    });

    const createdRecord = mapAttendanceRow(insertRes.rows[0]);
    emitDomainEvent({
      eventType: SOCKET_EVENTS.ATTENDANCE_CHECKED_IN,
      entityId: createdRecord.id,
      actorUserId: ctx.userId,
      rooms: [
        'org:management',
        'role:team_lead',
        `user:${ctx.userId}`,
        `employee:${ctx.employeeCode}`,
        ...(ctx.teamId ? [`team:${ctx.teamId}`] : []),
      ],
      scope: { employeeId: ctx.employeeCode, date: serverDate, teamId: ctx.teamId || null },
      summary: { employeeId: ctx.employeeCode, status: createdRecord.status, checkIn: createdRecord.checkIn },
    });
    emitDomainEvent({
      eventType: SOCKET_EVENTS.PERFORMANCE_UPDATED,
      entityId: ctx.employeeCode,
      actorUserId: ctx.userId,
      rooms: ['org:authenticated'],
      summary: { reason: 'attendance' },
    });

    return res.status(201).json({
      success: true,
      message: `Check-in recorded at ${serverTime} (${status}).`,
      record: createdRecord,
      selfieStorage: {
        expiresAt: selfie.expiresAt,
        cassandraTtlEnabled: selfie.storedInCassandra,
      },
    });
  } catch (error) {
    console.error('Check-in error:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Check-in failed.',
    });
  }
};

export const checkOut = async (req, res) => {
  try {
    await initializeAttendanceTables();
    const ctx = await resolveEmployeeContext(req.user.id);
    if (!ctx) return res.status(404).json({ success: false, message: 'User not found.' });

    const now = new Date();
    const serverDate = getServerDateStr(now);
    const serverTime = getServerHHMM(now);

    const existingRes = await pool.query(
      `SELECT * FROM attendance_records
       WHERE user_id = $1 AND account_role = $2 AND attendance_date = $3 LIMIT 1`,
      [ctx.userId, ctx.role, serverDate],
    );
    const record = existingRes.rows[0];

    if (!record || !record.check_in_at) {
      return res.status(400).json({
        success: false,
        message: 'You must check in before checking out.',
      });
    }

    if (record.check_out_at) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate check-out prevented: you have already checked out today.',
      });
    }

    const reportRes = await pool.query(
      `SELECT 1 FROM daily_work_reports WHERE employee_code = $1 AND report_date = $2 LIMIT 1`,
      [ctx.employeeCode, serverDate],
    ).catch(() => ({ rowCount: 0 }));

    if (!record.report_submitted && reportRes.rowCount === 0) {
      return res.status(400).json({
        success: false,
        code: 'DAILY_REPORT_REQUIRED',
        message: 'Please submit your Daily Work Report before checking out.',
      });
    }

    const updatedRes = await pool.query(
      `UPDATE attendance_records
       SET check_out_at = $1,
           check_out_time = $2,
           report_submitted = TRUE,
           updated_at = NOW()
       WHERE id = $3 AND check_out_at IS NULL
       RETURNING *`,
      [now, serverTime, record.id],
    );
    if (!updatedRes.rowCount) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate check-out prevented: you have already checked out today.',
      });
    }

    recordActivity(req, {
      module: 'Attendance',
      action: 'check_out',
      entityId: ctx.attendanceCode,
      description: `Checked out at ${serverTime}.`,
    });

    const updatedRecord = mapAttendanceRow(updatedRes.rows[0]);
    emitDomainEvent({
      eventType: SOCKET_EVENTS.ATTENDANCE_CHECKED_OUT,
      entityId: updatedRecord.id,
      actorUserId: ctx.userId,
      rooms: [
        'org:management',
        'role:team_lead',
        `user:${ctx.userId}`,
        `employee:${ctx.employeeCode}`,
        ...(ctx.teamId ? [`team:${ctx.teamId}`] : []),
      ],
      scope: { employeeId: ctx.employeeCode, date: serverDate, teamId: ctx.teamId || null },
      summary: { employeeId: ctx.employeeCode, checkOut: updatedRecord.checkOut },
    });

    return res.json({
      success: true,
      message: `Checked out at ${serverTime}.`,
      record: updatedRecord,
    });
  } catch (error) {
    console.error('Check-out error:', error);
    return res.status(500).json({ success: false, message: 'Check-out failed.' });
  }
};

export const getAttendanceSelfie = async (req, res) => {
  try {
    await initializeAttendanceTables();
    const selfieId = String(req.params.selfieId || '').trim();
    if (!selfieId) {
      return res.status(400).json({ success: false, message: 'Selfie ID is required.' });
    }

    const recRes = await pool.query(
      `SELECT a.employee_code, a.user_id, a.selfie_expires_at,
              e.reporting_manager_id, e.team_id, e.role AS emp_role
       FROM attendance_records a
       LEFT JOIN employees e ON e.employee_code = a.employee_code
       WHERE a.selfie_id = $1
       LIMIT 1`,
      [selfieId],
    );

    if (recRes.rowCount === 0) {
      return res.status(404).json({ success: false, expired: true, message: 'Attendance selfie not found.' });
    }

    const target = recRes.rows[0];
    const role = req.user?.role;

    if (role === 'employee') {
      const ctx = await resolveEmployeeContext(req.user.id);
      if (target.user_id !== req.user.id && target.employee_code !== ctx?.employeeCode) {
        return res.status(403).json({ success: false, message: 'You can only view your own attendance photos.' });
      }
    } else if (role === 'team_lead') {
      const leadRes = await pool.query(
        `SELECT employee_code, team_id FROM employees WHERE user_id = $1 LIMIT 1`,
        [req.user.id],
      );
      const lead = leadRes.rows[0];
      const isSelf = target.user_id === req.user.id || target.employee_code === lead?.employee_code;
      const isReport =
        lead &&
        (target.reporting_manager_id === lead.employee_code ||
          (lead.team_id && target.team_id === lead.team_id));
      if (!isSelf && !isReport) {
        return res.status(403).json({ success: false, message: 'Team leads can only view selfies for their team members.' });
      }
    } else if (role === 'admin') {
      if (target.emp_role === 'Super Admin') {
        return res.status(403).json({ success: false, message: 'Access denied for Super Admin attendance photo.' });
      }
    } else if (role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view attendance photos.' });
    }

    const selfie = await getTemporarySelfie(selfieId);
    if (selfie.expired || !selfie.buffer) {
      return res.status(410).json({
        success: false,
        expired: true,
        message: 'Check-in selfie has expired after 24 hours.',
      });
    }

    return res.json({
      success: true,
      selfieId,
      mimeType: selfie.mimeType,
      expiresAt: selfie.expiresAt,
      dataUrl: `data:${selfie.mimeType};base64,${selfie.buffer.toString('base64')}`,
    });
  } catch (error) {
    console.error('Get attendance selfie error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load attendance selfie.' });
  }
};

export const listAuthorizedAttendance = async (req, res) => {
  const role = req.user?.role;
  if (!['super_admin', 'admin', 'team_lead'].includes(role)) {
    return res.status(403).json({
      success: false,
      message: 'Only Team Leads, Admins, and Super Admins can view organization attendance.',
    });
  }

  try {
    await initializeAttendanceTables();
    const { date, employeeId } = req.query;
    const conditions = [];
    const params = [];

    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({ success: false, message: 'Date must use YYYY-MM-DD format.' });
    }
    if (date) {
      params.push(String(date));
      conditions.push(`a.attendance_date = $${params.length}`);
    }
    if (employeeId) {
      params.push(String(employeeId).trim());
      conditions.push(`a.employee_code = $${params.length}`);
    }

    if (role === 'admin') {
      conditions.push(`COALESCE(e.role, 'Employee') <> 'Super Admin'`);
    } else if (role === 'team_lead') {
      params.push(req.user.id);
      conditions.push(`(e.reporting_manager_id = (SELECT employee_code FROM employees WHERE user_id = $${params.length} LIMIT 1)
        OR e.team_id IN (SELECT t.id::text FROM teams t WHERE t.team_lead_id = $${params.length}))`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const recordsRes = await pool.query(
      `SELECT a.*, e.full_name, e.department, e.team_name, e.role AS emp_role
       FROM attendance_records a
       LEFT JOIN employees e ON e.employee_code = a.employee_code
       ${whereClause}
       ORDER BY a.attendance_date DESC, a.check_in_at DESC NULLS LAST
       LIMIT 5000`,
      params,
    );

    const leavesRes = await pool.query(
      `SELECT l.* FROM leave_wfh_requests l
       LEFT JOIN employees e ON e.employee_code = l.employee_code
       ${role === 'team_lead' ? 'WHERE e.reporting_manager_id = (SELECT employee_code FROM employees WHERE user_id = $1 LIMIT 1) OR e.team_id IN (SELECT t.id::text FROM teams t WHERE t.team_lead_id = $1)' : ''}
       ORDER BY l.created_at DESC
       LIMIT 1000`,
      role === 'team_lead' ? [req.user.id] : [],
    );

    return res.json({
      success: true,
      serverDate: getServerDateStr(),
      records: recordsRes.rows.map((row) => ({
        ...mapAttendanceRow(row),
        employeeName: row.full_name || row.employee_code,
        department: row.department || '',
        teamName: row.team_name || '',
      })),
      leaveRequests: leavesRes.rows.map(mapLeaveRow),
    });
  } catch (error) {
    console.error('List authorized attendance error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load attendance records.' });
  }
};

export const createLeaveRequest = async (req, res) => {
  try {
    await initializeAttendanceTables();
    const ctx = await resolveEmployeeContext(req.user.id);
    if (!ctx) return res.status(404).json({ success: false, message: 'User not found.' });

    const type = req.body?.requestType || req.body?.type || 'Leave';
    if (!['Leave', 'WFH', 'Half-Day'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Request type must be Leave, WFH, or Half-Day.' });
    }
    const startDate = String(req.body?.startDate || '').trim();
    const endDate = String(req.body?.endDate || startDate).trim();
    const reason = String(req.body?.reason || '').trim();

    const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
    if (!validDate(startDate) || !validDate(endDate) || endDate < startDate || !reason || reason.length > 2000 ||
        Math.ceil((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000) > 365) {
      return res.status(400).json({
        success: false,
        message: 'Valid start date, end date, and reason are required.',
      });
    }

    const overlap = await pool.query(
      `SELECT 1 FROM leave_wfh_requests WHERE employee_code = $1 AND status <> 'Rejected'
       AND start_date <= $3 AND end_date >= $2 LIMIT 1`,
      [ctx.employeeCode, startDate, endDate],
    );
    if (overlap.rowCount) {
      return res.status(409).json({ success: false, message: 'An active leave/WFH request already overlaps those dates.' });
    }

    const requestCode = `LR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const result = await pool.query(
      `INSERT INTO leave_wfh_requests (
        id, request_code, employee_code, user_id, employee_name, department, team_name,
        request_type, start_date, end_date, reason, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Pending')
      RETURNING *`,
      [
        crypto.randomUUID(),
        requestCode,
        ctx.employeeCode,
        ctx.userId,
        ctx.fullName,
        ctx.department,
        ctx.teamName,
        type,
        startDate,
        endDate,
        reason,
      ],
    );

    const createdLeave = mapLeaveRow(result.rows[0]);
    emitDomainEvent({
      eventType: SOCKET_EVENTS.LEAVE_REQUESTED,
      entityId: createdLeave.id,
      actorUserId: ctx.userId,
      rooms: [
        'org:management',
        'role:team_lead',
        `user:${ctx.userId}`,
        `employee:${ctx.employeeCode}`,
        ...(ctx.teamId ? [`team:${ctx.teamId}`] : []),
      ],
      scope: { employeeId: ctx.employeeCode, teamId: ctx.teamId || null },
      summary: { id: createdLeave.id, type: createdLeave.type, status: createdLeave.status },
    });

    return res.status(201).json({
      success: true,
      message: `${type} request submitted.`,
      request: createdLeave,
    });
  } catch (error) {
    console.error('Create leave request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit request.' });
  }
};

export const updateLeaveRequestStatus = async (req, res) => {
  if (!['super_admin', 'admin', 'team_lead'].includes(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Not authorized to review requests.' });
  }

  try {
    await initializeAttendanceTables();
    const lookup = String(req.params.id || '').trim();
    const status = req.body?.status;
    const reviewNote = String(req.body?.reviewNote || '').trim();

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Approved or Rejected.' });
    }

    const client = await pool.connect();
    let result;
    try {
      await client.query('BEGIN');
      const existingRes = await client.query(
        `SELECT l.*, e.reporting_manager_id, e.team_id FROM leave_wfh_requests l
         LEFT JOIN employees e ON e.employee_code = l.employee_code
         WHERE l.request_code = $1 OR l.id::text = $1 FOR UPDATE OF l`, [lookup]);
      const existing = existingRes.rows[0];
      if (!existing) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, message: 'Request not found.' });
      }
      if (existing.status !== 'Pending') {
        await client.query('ROLLBACK');
        return res.status(409).json({ success: false, message: 'This request has already been reviewed.' });
      }
      if (req.user.role === 'team_lead') {
        const scopeRes = await client.query(
          `SELECT 1 FROM employees e WHERE e.employee_code = $1 AND (
            e.reporting_manager_id = (SELECT employee_code FROM employees WHERE user_id = $2 LIMIT 1)
            OR e.team_id IN (SELECT t.id::text FROM teams t WHERE t.team_lead_id = $2)) LIMIT 1`,
          [existing.employee_code, req.user.id]);
        if (!scopeRes.rowCount || existing.user_id === req.user.id) {
          await client.query('ROLLBACK');
          return res.status(403).json({ success: false, message: 'You may review requests only for employees in your team.' });
        }
      }
      result = await client.query(
      `UPDATE leave_wfh_requests
       SET status = $1,
           review_note = $2,
           reviewed_by = $3,
           updated_at = NOW()
       WHERE request_code = $4 OR id::text = $4
       RETURNING *`,
      [status, reviewNote, req.user.fullName || req.user.username || 'Reviewer', lookup]);
      if (status === 'Approved') {
        const dates = [];
        const cursor = new Date(`${toDateOnly(existing.start_date)}T00:00:00Z`);
        const end = new Date(`${toDateOnly(existing.end_date)}T00:00:00Z`);
        while (cursor <= end && dates.length < 366) {
          dates.push(cursor.toISOString().slice(0, 10));
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
        for (const date of dates) {
          await client.query(
            `INSERT INTO attendance_records (id, employee_code, user_id, attendance_date, work_mode, status, notes)
             VALUES ($1, $2, $3, $4, $5, $5, $6)
             ON CONFLICT (employee_code, attendance_date) DO UPDATE SET
               work_mode = EXCLUDED.work_mode, status = EXCLUDED.status, notes = EXCLUDED.notes, updated_at = NOW()
             WHERE attendance_records.check_in_at IS NULL
               AND attendance_records.status NOT IN ('Present', 'Late', 'Half-Day', 'Absent')`,
            [crypto.randomUUID(), existing.employee_code, existing.user_id, date, existing.request_type,
              `Approved ${existing.request_type} request ${existing.request_code}.`],
          );
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }

    const updatedLeave = mapLeaveRow(result.rows[0]);
    emitDomainEvent({
      eventType: status === 'Approved' ? SOCKET_EVENTS.LEAVE_APPROVED : SOCKET_EVENTS.LEAVE_REJECTED,
      entityId: updatedLeave.id,
      actorUserId: req.user?.id,
      rooms: [
        'org:management',
        'role:team_lead',
        `employee:${updatedLeave.employeeId}`,
      ],
      scope: { employeeId: updatedLeave.employeeId },
      summary: { id: updatedLeave.id, status: updatedLeave.status },
    });

    return res.json({
      success: true,
      request: updatedLeave,
    });
  } catch (error) {
    console.error('Update leave request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update request.' });
  }
};

export const exportAttendanceReport = async (req, res) => {
  if (!['super_admin', 'admin', 'team_lead'].includes(req.user?.role)) {
    return res.status(403).json({ success: false, message: 'Not authorized to export attendance.' });
  }
  try {
    await initializeAttendanceTables();
    const { startDate, endDate, department, teamId, employeeId, format } = req.query;
    const validDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
    if (!validDate(startDate) || !validDate(endDate) || endDate < startDate || !['xlsx', 'pdf'].includes(format)) {
      return res.status(400).json({ success: false, message: 'A valid date range and xlsx or pdf format are required.' });
    }
    const params = [startDate, endDate];
    const filters = ['a.attendance_date BETWEEN $1 AND $2'];
    const add = (clause, value) => { params.push(value); filters.push(clause.replace('?', `$${params.length}`)); };
    if (department && department !== 'all') add('e.department = ?', department);
    if (teamId && teamId !== 'all') add('e.team_id = ?', teamId);
    if (employeeId && employeeId !== 'all') add('a.employee_code = ?', employeeId);
    if (req.user.role === 'team_lead') {
      params.push(req.user.id);
      filters.push(`(e.reporting_manager_id = (SELECT employee_code FROM employees WHERE user_id = $${params.length} LIMIT 1) OR e.team_id IN (SELECT id::text FROM teams WHERE team_lead_id = $${params.length}))`);
    } else if (req.user.role === 'admin') filters.push(`COALESCE(e.role, 'Employee') <> 'Super Admin'`);
    const result = await pool.query(
      `SELECT a.*, e.full_name, e.department, e.team_name FROM attendance_records a
       LEFT JOIN employees e ON e.employee_code = a.employee_code WHERE ${filters.join(' AND ')}
       ORDER BY a.attendance_date, e.full_name`, params);
    const rows = result.rows.map((r) => ({
      Employee: r.full_name || r.employee_code, Code: r.employee_code, Department: r.department || '',
      Team: r.team_name || '', Date: toDateOnly(r.attendance_date), Status: r.status,
      'Check-in': r.check_in_time || '', 'Check-out': r.check_out_time || '',
      'Working Hours': r.check_in_at && r.check_out_at ? ((new Date(r.check_out_at) - new Date(r.check_in_at)) / 3600000).toFixed(2) : '',
    }));
    const filename = `attendance-${startDate}-to-${endDate}.${format}`;
    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Attendance');
      sheet.columns = Object.keys(rows[0] || { Employee: '', Code: '', Department: '', Team: '', Date: '', Status: '', 'Check-in': '', 'Check-out': '', 'Working Hours': '' }).map((header) => ({ header, key: header, width: Math.max(14, header.length + 3) }));
      rows.forEach((row) => sheet.addRow(row));
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      await workbook.xlsx.write(res);
      return res.end();
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    doc.pipe(res);
    doc.fontSize(16).text('Attendance Report', { align: 'center' }).moveDown(0.5);
    doc.fontSize(9).text(`Period: ${startDate} to ${endDate} | Records: ${rows.length}`).moveDown();
    rows.forEach((row) => doc.fontSize(8).text(`${row.Date}  ${row.Employee} (${row.Code})  ${row.Department} / ${row.Team}  ${row.Status}  ${row['Check-in']} - ${row['Check-out']}  ${row['Working Hours']}h`));
    doc.end();
  } catch (error) {
    console.error('Export attendance error:', error);
    if (!res.headersSent) return res.status(500).json({ success: false, message: 'Failed to export attendance report.' });
  }
};
