import pool from '../config/postgres.js';
import { createNotificationRecord, initializeNotificationTable, mapNotification } from '../services/notificationService.js';

const parseJson = (value) => {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return {}; }
};

export const listMyNotifications = async (req, res) => {
  const type = String(req.query.type || '').trim();
  const status = String(req.query.status || 'all').trim();
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  if (type.length > 80 || !['all', 'read', 'unread'].includes(status) || !Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ success: false, message: 'Use a valid type/status and page/limit values (limit 1–100).' });
  }
  const params = [req.user.id];
  const filters = ['recipient_user_id=$1', 'in_app_enabled=TRUE'];
  if (type) { params.push(type); filters.push(`notification_type=$${params.length}`); }
  if (status === 'read') filters.push('read_at IS NOT NULL');
  if (status === 'unread') filters.push('read_at IS NULL');
  const where = filters.join(' AND ');
  try {
    await initializeNotificationTable();
    const countResult = await pool.query(`SELECT COUNT(*)::int AS total FROM notifications WHERE ${where}`, params);
    const unreadResult = await pool.query('SELECT COUNT(*)::int AS total FROM notifications WHERE recipient_user_id=$1 AND in_app_enabled=TRUE AND read_at IS NULL', [req.user.id]);
    const listParams = [...params, limit, (page - 1) * limit];
    const result = await pool.query(`SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, listParams);
    return res.json({ success: true, notifications: result.rows.map(mapNotification), total: countResult.rows[0].total, page, limit, unreadCount: unreadResult.rows[0].total, hasMore: page * limit < countResult.rows[0].total });
  } catch (error) {
    console.error('List notifications error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load notifications.' });
  }
};

export const getUnreadNotificationCount = async (req, res) => {
  try {
    await initializeNotificationTable();
    const result = await pool.query('SELECT COUNT(*)::int AS count FROM notifications WHERE recipient_user_id=$1 AND in_app_enabled=TRUE AND read_at IS NULL', [req.user.id]);
    return res.json({ success: true, count: result.rows[0].count });
  } catch (error) {
    console.error('Unread notification count error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load unread notification count.' });
  }
};

export const getMyNotification = async (req, res) => {
  try {
    await initializeNotificationTable();
    const result = await pool.query('SELECT * FROM notifications WHERE id=$1 AND recipient_user_id=$2 AND in_app_enabled=TRUE', [req.params.id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Notification not found.' });
    return res.json({ success: true, notification: mapNotification(result.rows[0]) });
  } catch (error) {
    if (error.code === '22P02') return res.status(400).json({ success: false, message: 'Notification id must be a UUID.' });
    console.error('Get notification error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load notification.' });
  }
};

export const createMyNotification = async (req, res) => {
  const input = req.body || {};
  if (input.recipientUserId && input.recipientUserId !== req.user.id) return res.status(403).json({ success: false, message: 'Notifications can only be created for the authenticated user.' });
  try {
    const notification = await createNotificationRecord(req.user.id, {
      type: input.type, title: input.title, body: input.body, module: input.module,
      entityId: input.entityId, targetRoute: input.targetRoute, targetOptions: parseJson(input.targetOptions),
      metadata: parseJson(input.metadata), dedupeKey: input.dedupeKey,
    });
    return res.status(notification ? 201 : 200).json({ success: true, notification, duplicate: !notification });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ success: false, message: error.message });
    console.error('Create notification error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create notification.' });
  }
};

export const markMyNotificationRead = async (req, res) => {
  try {
    await initializeNotificationTable();
    const result = await pool.query('UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE id=$1 AND recipient_user_id=$2 AND in_app_enabled=TRUE RETURNING *', [req.params.id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Notification not found.' });
    return res.json({ success: true, notification: mapNotification(result.rows[0]) });
  } catch (error) {
    if (error.code === '22P02') return res.status(400).json({ success: false, message: 'Notification id must be a UUID.' });
    console.error('Mark notification read error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
};

export const markMyNotificationUnread = async (req, res) => {
  try {
    await initializeNotificationTable();
    const result = await pool.query('UPDATE notifications SET read_at=NULL WHERE id=$1 AND recipient_user_id=$2 AND in_app_enabled=TRUE RETURNING *', [req.params.id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Notification not found.' });
    return res.json({ success: true, notification: mapNotification(result.rows[0]) });
  } catch (error) {
    if (error.code === '22P02') return res.status(400).json({ success: false, message: 'Notification id must be a UUID.' });
    console.error('Mark notification unread error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
};

export const markAllMyNotificationsRead = async (req, res) => {
  try {
    await initializeNotificationTable();
    const result = await pool.query('UPDATE notifications SET read_at=NOW() WHERE recipient_user_id=$1 AND in_app_enabled=TRUE AND read_at IS NULL', [req.user.id]);
    return res.json({ success: true, updated: result.rowCount });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update notifications.' });
  }
};

export const deleteMyNotification = async (req, res) => {
  try {
    await initializeNotificationTable();
    const result = await pool.query('DELETE FROM notifications WHERE id=$1 AND recipient_user_id=$2 AND in_app_enabled=TRUE RETURNING id', [req.params.id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ success: false, message: 'Notification not found.' });
    return res.json({ success: true, id: result.rows[0].id });
  } catch (error) {
    if (error.code === '22P02') return res.status(400).json({ success: false, message: 'Notification id must be a UUID.' });
    console.error('Delete notification error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
};
