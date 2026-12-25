import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import pool from '../config/postgres.js';

export const SOCKET_EVENTS = {
  EMPLOYEE_CREATED: 'employee:created',
  EMPLOYEE_UPDATED: 'employee:updated',
  EMPLOYEE_DELETED: 'employee:deleted',
  TEAM_CREATED: 'team:created',
  TEAM_UPDATED: 'team:updated',
  TEAM_DELETED: 'team:deleted',
  TEAM_MEMBER_ADDED: 'team:member_added',
  TEAM_MEMBER_REMOVED: 'team:member_removed',
  TASK_CREATED: 'task:created',
  TASK_ASSIGNED: 'task:assigned',
  TASK_UPDATED: 'task:updated',
  TASK_STATUS_CHANGED: 'task:status_changed',
  TASK_APPROVED: 'task:approved',
  TASK_REJECTED: 'task:rejected',
  TASK_DELETED: 'task:deleted',
  ATTENDANCE_CHECKED_IN: 'attendance:checked_in',
  ATTENDANCE_CHECKED_OUT: 'attendance:checked_out',
  ATTENDANCE_UPDATED: 'attendance:updated',
  ATTENDANCE_MARKED_ABSENT: 'attendance:marked_absent',
  ATTENDANCE_CORRECTED: 'attendance:corrected',
  LEAVE_REQUESTED: 'leave:requested',
  LEAVE_APPROVED: 'leave:approved',
  LEAVE_REJECTED: 'leave:rejected',
  REPORT_SUBMITTED: 'report:submitted',
  REPORT_APPROVED: 'report:approved',
  REPORT_REJECTED: 'report:rejected',
  MEETING_CREATED: 'meeting:created',
  MEETING_UPDATED: 'meeting:updated',
  MEETING_RESCHEDULED: 'meeting:rescheduled',
  MEETING_CANCELLED: 'meeting:cancelled',
  CONTENT_CREATED: 'content:created',
  CONTENT_RESCHEDULED: 'content:rescheduled',
  CONTENT_PUBLISHED: 'content:published',
  TASK_DEADLINE_CHANGED: 'task:deadline_changed',
  INVOICE_CREATED: 'invoice:created',
  INVOICE_UPDATED: 'invoice:updated',
  INVOICE_PAID: 'invoice:paid',
  CALENDAR_EVENT_CREATED: 'calendar:event_created',
  CALENDAR_EVENT_UPDATED: 'calendar:event_updated',
  CALENDAR_EVENT_DELETED: 'calendar:event_deleted',
  CLIENT_CREATED: 'client:created',
  CLIENT_UPDATED: 'client:updated',
  CLIENT_DELETED: 'client:deleted',
  PROJECT_CREATED: 'project:created',
  PROJECT_UPDATED: 'project:updated',
  PROJECT_ARCHIVED: 'project:archived',
  PROJECT_STATUS_CHANGED: 'project:status_changed',
  USER_CREATED: 'user:created',
  USER_UPDATED: 'user:updated',
  USER_DEACTIVATED: 'user:deactivated',
  SETTINGS_UPDATED: 'settings:updated',
  LEAD_UPDATED: 'lead:updated',
  NOTIFICATION_CREATED: 'notification:created',
  ACTIVITY_LOG_CREATED: 'activity:created',
  PERFORMANCE_UPDATED: 'performance:updated',
};

let ioInstance = null;

function buildCorsOrigin() {
  const configured = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (configured.length === 0) return true;
  return (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      configured.includes(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  };
}

export function initializeSocketServer(httpServer) {
  if (ioInstance) return ioInstance;

  const io = new Server(httpServer, {
    cors: {
      origin: buildCorsOrigin(),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (typeof socket.handshake.headers?.authorization === 'string' &&
        socket.handshake.headers.authorization.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : '');

      if (!authToken) {
        return next(new Error('Authentication token is required.'));
      }

      const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
      if (!decoded?.id) {
        return next(new Error('Invalid authentication token.'));
      }

      const userRes = await pool.query(
        `SELECT u.id, u."fullName", u.email, u.role, u."accountStatus", u."mustChangePassword",
                e.employee_code, e.team_id, e.department
         FROM users u
         LEFT JOIN employees e ON e.user_id = u.id OR LOWER(e.email) = LOWER(u.email)
         WHERE u.id = $1
         LIMIT 1`,
        [decoded.id],
      );

      const user = userRes.rows[0];
      if (!user || user.accountStatus !== 'Active') {
        return next(new Error('Session is no longer active.'));
      }
      if (user.mustChangePassword) {
        return next(new Error('Password change required before connecting.'));
      }

      let clientId = null;
      if (user.role === 'client') {
        const clientRes = await pool.query(
          `SELECT id FROM client_management_records
           WHERE record_type = 'client' AND deleted = FALSE
             AND LOWER(payload->>'email') = LOWER($1)
           LIMIT 1`,
          [user.email],
        ).catch(() => ({ rows: [] }));
        clientId = clientRes.rows[0]?.id || null;
      }

      socket.user = {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        employeeCode: user.employee_code || null,
        teamId: user.team_id || null,
        department: user.department || null,
        clientId,
      };
      return next();
    } catch (error) {
      return next(new Error(error.message || 'Socket authentication failed.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    if (!user) return;

    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    socket.join('org:authenticated');

    if (user.role === 'super_admin' || user.role === 'admin') {
      socket.join('org:management');
    }
    if (user.teamId) {
      socket.join(`team:${user.teamId}`);
    }
    if (user.employeeCode) {
      socket.join(`employee:${user.employeeCode}`);
    }
    if (user.clientId) {
      socket.join(`client:${user.clientId}`);
    }

    socket.on('ping:sync', (ack) => {
      if (typeof ack === 'function') {
        ack({ ok: true, serverTime: new Date().toISOString(), role: user.role });
      }
    });
  });

  ioInstance = io;
  return io;
}

export async function attachRedisAdapterToSocket(redisClient) {
  if (!ioInstance || !redisClient?.isOpen) return false;
  try {
    const pubClient = redisClient.duplicate();
    const subClient = redisClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    ioInstance.adapter(createAdapter(pubClient, subClient));
    console.log('Socket.IO Redis adapter attached.');
    return true;
  } catch (error) {
    console.error('Socket.IO Redis adapter unavailable (using single-instance memory adapter):', error.message);
    return false;
  }
}

export function getSocketServer() {
  return ioInstance;
}

export function emitDomainEvent({
  eventType,
  entityId = null,
  actorUserId = null,
  rooms = ['org:management'],
  scope = {},
  summary = {},
}) {
  if (!eventType) return null;

  const uniqueRooms = [...new Set((Array.isArray(rooms) ? rooms : [rooms]).filter(Boolean))];
  if (uniqueRooms.length === 0) return null;

  const eventId = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  const payload = {
    eventId,
    eventType,
    entityId: entityId != null ? String(entityId) : null,
    actorUserId: actorUserId != null ? String(actorUserId) : null,
    timestamp,
    scope,
    summary,
  };

  if (ioInstance) {
    let emitter = ioInstance;
    for (const room of uniqueRooms) {
      emitter = emitter.to(room);
    }
    emitter.emit(eventType, payload);
    emitter.emit('domain:event', payload);
  }

  // Persist to transactional outbox for missed-event replay on reconnect
  pool
    .query(
      `INSERT INTO domain_event_outbox (
        id, event_type, entity_type, entity_id, actor_user_id, rooms, scope, summary, published_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
      [
        eventId,
        eventType,
        String(eventType.split(':')[0] || ''),
        payload.entityId || '',
        actorUserId || null,
        uniqueRooms,
        JSON.stringify(scope || {}),
        JSON.stringify(summary || {}),
        ioInstance ? new Date() : null,
      ],
    )
    .catch(() => {});

  return payload;
}

export async function getDomainEventsSince(sinceIsoOrSeq, user) {
  const isMgmt = user?.role === 'super_admin' || user?.role === 'admin';
  const seqNum = Number(sinceIsoOrSeq);
  const whereCursor = Number.isInteger(seqNum) && seqNum >= 0
    ? 'seq > $1'
    : 'created_at > $1::timestamptz';
  const cursorVal = Number.isInteger(seqNum) && seqNum >= 0
    ? seqNum
    : (sinceIsoOrSeq || new Date(Date.now() - 15 * 60 * 1000).toISOString());

  const result = await pool.query(
    `SELECT id, seq, event_type, entity_id, actor_user_id, rooms, scope, summary, created_at
     FROM domain_event_outbox
     WHERE ${whereCursor}
     ORDER BY seq ASC
     LIMIT 200`,
    [cursorVal],
  );

  return result.rows
    .filter((row) => {
      if (isMgmt) return true;
      const rooms = row.rooms || [];
      return (
        rooms.includes(`user:${user?.id}`) ||
        rooms.includes(`role:${user?.role}`) ||
        (user?.teamId && rooms.includes(`team:${user.teamId}`)) ||
        (user?.employeeCode && rooms.includes(`employee:${user.employeeCode}`)) ||
        (user?.clientId && rooms.includes(`client:${user.clientId}`))
      );
    })
    .map((row) => ({
      eventId: row.id,
      seq: Number(row.seq),
      eventType: row.event_type,
      entityId: row.entity_id,
      actorUserId: row.actor_user_id,
      timestamp: row.created_at,
      scope: row.scope || {},
      summary: row.summary || {},
    }));
}
