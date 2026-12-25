import redisClient, { isRedisReady } from '../config/redis.js';
import pool from '../config/postgres.js';
import { notifyMeetingRecipients } from './notificationService.js';

const REMINDER_SET = 'biztask:meetings:reminders';
const NOTIFICATION_QUEUE = 'biztask:notifications:queue';
const CACHE_PREFIX = 'biztask:meetings:cache:';
const reminderOffsets = {
  '15 minutes before': 15 * 60_000,
  '30 minutes before': 30 * 60_000,
  '1 hour before': 60 * 60_000,
  '1 day before': 24 * 60 * 60_000,
};

export const getMeetingCache = async (key) => {
  if (!isRedisReady()) return null;
  try {
    const value = await redisClient.get(`${CACHE_PREFIX}${key}`);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.error('Meeting cache read failed:', error.message);
    return null;
  }
};

export const setMeetingCache = async (key, value) => {
  if (!isRedisReady()) return;
  try { await redisClient.set(`${CACHE_PREFIX}${key}`, JSON.stringify(value), { EX: 30 }); }
  catch (error) { console.error('Meeting cache write failed:', error.message); }
};

export const invalidateMeetingCache = async () => {
  if (!isRedisReady()) return;
  try {
    const keys = await redisClient.keys(`${CACHE_PREFIX}*`);
    if (keys.length) await redisClient.del(keys);
  } catch (error) { console.error('Meeting cache invalidation failed:', error.message); }
};

export const acquireMeetingLock = async (date, value) => {
  if (!isRedisReady()) return true;
  try {
    const result = await redisClient.set(`biztask:meetings:lock:${date}`, value, { NX: true, PX: 10_000 });
    return result === 'OK';
  } catch (error) {
    console.error('Meeting lock unavailable; PostgreSQL advisory lock remains active:', error.message);
    return true;
  }
};

export const releaseMeetingLock = async (date, value) => {
  if (!isRedisReady()) return;
  try {
    await redisClient.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", {
      keys: [`biztask:meetings:lock:${date}`], arguments: [value],
    });
  } catch (error) { console.error('Meeting lock release failed:', error.message); }
};

export const scheduleMeetingReminder = async (meeting) => {
  if (!isRedisReady()) return;
  const offset = reminderOffsets[meeting.reminder];
  try {
    await redisClient.zRem(REMINDER_SET, meeting.id);
    if (!offset || meeting.status === 'Cancelled' || meeting.status === 'Completed') return;
    const runAt = new Date(`${meeting.date}T${meeting.startTime}:00`).getTime() - offset;
    if (runAt > Date.now()) await redisClient.zAdd(REMINDER_SET, [{ score: runAt, value: meeting.id }]);
  } catch (error) { console.error('Meeting reminder scheduling failed:', error.message); }
};

export const removeMeetingReminder = async (meetingId) => {
  if (!isRedisReady()) return;
  try { await redisClient.zRem(REMINDER_SET, meetingId); }
  catch (error) { console.error('Meeting reminder removal failed:', error.message); }
};

let worker;
export const startMeetingReminderWorker = () => {
  if (worker || !isRedisReady()) return;
  worker = setInterval(async () => {
    try {
      const dueIds = await redisClient.zRangeByScore(REMINDER_SET, '-inf', Date.now(), { LIMIT: { offset: 0, count: 100 } });
      for (const meetingId of dueIds) {
        const lockKey = `biztask:meetings:reminder-lock:${meetingId}`;
        const claimed = await redisClient.set(lockKey, '1', { NX: true, EX: 120 });
        if (claimed !== 'OK') continue;
        const removed = await redisClient.zRem(REMINDER_SET, meetingId);
        if (removed) await redisClient.rPush(NOTIFICATION_QUEUE, JSON.stringify({ id: `meeting-reminder:${meetingId}`, type: 'meeting_reminder', meetingId, createdAt: new Date().toISOString() }));
      }
      for (let index = 0; index < 100; index += 1) {
        const queued = await redisClient.lPop(NOTIFICATION_QUEUE);
        if (!queued) break;
        try {
          const item = JSON.parse(queued);
          if (item.type !== 'meeting_reminder' || !item.meetingId) continue;
          const result = await pool.query(`SELECT id,title,meeting_date AS date,start_time AS start_time,
            organizer_id,organizer_name,participant_ids,status FROM meetings WHERE id=$1`, [item.meetingId]);
          const meeting = result.rows[0];
          if (!meeting || ['Cancelled', 'Completed'].includes(meeting.status)) continue;
          const participantIds = Array.isArray(meeting.participant_ids) ? meeting.participant_ids : jsonArray(meeting.participant_ids);
          notifyMeetingRecipients({ ...meeting, participantIds, organizerId: meeting.organizer_id, organizerName: meeting.organizer_name }, {
            type: 'meeting_reminder', title: `Meeting reminder: ${meeting.title}`,
            body: `${meeting.title} starts at ${meeting.start_time}.`, module: 'Meetings', entityId: meeting.id,
            targetRoute: 'meetings', dedupeKey: `meeting:${meeting.id}:reminder:${item.id}`,
          });
        } catch (error) {
          console.error('Meeting reminder notification delivery failed:', error.message);
        }
      }
    } catch (error) { console.error('Meeting reminder worker error:', error.message); }
  }, 10_000);
  worker.unref?.();
};

const jsonArray = (value) => {
  if (Array.isArray(value)) return value;
  try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed : []; }
  catch { return []; }
};
