
import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import authRoutes from './routes/authRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import clientWorkRequestRoutes from './routes/clientWorkRequestRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import meetingRoutes from './routes/meetingRoutes.js';
import redisClient, { connectRedis } from './config/redis.js';
import pool from './config/postgres.js';
import { closeCassandra, connectCassandra, isCassandraConfigured } from './config/cassandra.js';
import { startMeetingReminderWorker } from './services/meetingRedisService.js';
import { attachRedisAdapterToSocket, getDomainEventsSince, getSocketServer, initializeSocketServer } from './services/socketService.js';
import { verifyToken } from './middleware/authMiddleware.js';
import projectRoutes from './routes/projectRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import reviewReportRoutes from './routes/reviewReportRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import growthAnalyticsRoutes from './routes/growthAnalyticsRoutes.js';
import activityLogRoutes from './routes/activityLogRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import dailyReportRoutes from './routes/dailyReportRoutes.js';
import performanceRoutes from './routes/performanceRoutes.js';
import { startSelfieCleanupWorker } from './services/selfieStorageService.js';
import { startAttendanceAbsenceWorker } from './services/attendanceAbsenceWorker.js';
import { startDailyWorkReportReminderWorker } from './services/dailyWorkReportReminderWorker.js';
import { startTaskDeadlineNotificationWorker } from './services/taskDeadlineNotificationWorker.js';
import { startInvoiceOverdueNotificationWorker } from './services/invoiceOverdueNotificationWorker.js';
import { getOrgClock } from './utils/orgDateTime.js';

const app = express();

const parseTrustProxy = (val) => {
  if (val === undefined || val === '') return false;
  if (val === 'true') return true;
  if (val === 'false') return false;
  const num = Number(val);
  return Number.isInteger(num) && num >= 0 ? num : val;
};
app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/', (req, res) => {
  res.json({
    message: 'BizTask Backend is running!',
  });
});

app.get('/api/clock', (req, res) => {
  res.json({
    success: true,
    ...getOrgClock(),
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({
      status: 'ready',
      postgres: 'connected',
      redis: redisClient?.isOpen ? 'connected' : 'unavailable',
      cassandra: isCassandraConfigured() ? 'configured' : 'not_configured',
    });
  } catch {
    return res.status(503).json({ status: 'not_ready', postgres: 'unavailable' });
  }
});

app.get('/api/events/since', verifyToken, async (req, res) => {
  try {
    const events = await getDomainEventsSince(req.query.cursor, req.user);
    return res.json({ success: true, events });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load missed events.' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/client-work-requests', clientWorkRequestRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/reviews', reviewReportRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/growth-analytics', growthAnalyticsRoutes);
app.use('/api/activity-logs', activityLogRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/daily-reports', dailyReportRoutes);
app.use('/api/performance', performanceRoutes);

startSelfieCleanupWorker();
startAttendanceAbsenceWorker();
startDailyWorkReportReminderWorker();
startTaskDeadlineNotificationWorker();
startInvoiceOverdueNotificationWorker();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`BizTask server running on port ${PORT}`);
});

initializeSocketServer(server);

connectRedis()
  .then(async () => {
    await attachRedisAdapterToSocket(redisClient);
    return startMeetingReminderWorker();
  })
  .catch((error) => console.error('Redis unavailable; meetings will use Neon without cache/reminders:', error.message));

if (isCassandraConfigured()) {
  connectCassandra()
    .then(() => console.log('Cassandra connected successfully.'))
    .catch((error) => console.error('Cassandra unavailable; the API will continue without Cassandra:', error.message));
}

const shutdown = async () => {
  try {
    getSocketServer()?.close();
  } catch {
    // ignore socket close errors on shutdown
  }
  server.close();
  try {
    await closeCassandra();
  } catch (error) {
    console.error('Cassandra shutdown failed:', error.message);
  }
  try {
    const redisClient = (await import('./config/redis.js')).default;
    if (redisClient.isOpen) await redisClient.quit();
  } catch (error) {
    console.error('Redis shutdown failed:', error.message);
  }
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
