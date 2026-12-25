import pool from '../config/postgres.js';
import { createNotificationRecord } from './notificationService.js';
import { sendDailyWorkReportReminderEmail } from './emailService.js';
import { getOrgNowTime, getOrgToday } from '../utils/orgDateTime.js';

const TIMEZONE = 'Asia/Kolkata';
const REMINDER_TIME = '19:00';
const TITLE = 'Daily Work Report reminder';
const BODY = 'Please submit your Daily Work Report for today.';

export async function sendDailyWorkReportReminders(date = getOrgToday(TIMEZONE)) {
  const recipients = await pool.query(`
    SELECT id, "fullName" AS full_name, email
    FROM users
    WHERE role IN ('employee', 'team_lead')
      AND "accountStatus" = 'Active'
      AND NOT EXISTS (
        SELECT 1 FROM employees employee
        WHERE employee.user_id = users.id AND COALESCE(employee.status, 'Active') = 'Inactive'
      )
  `);

  let createdCount = 0;
  let emailFailureCount = 0;
  for (const recipient of recipients.rows) {
    const notification = await createNotificationRecord(recipient.id, {
      type: 'daily_report_reminder',
      title: TITLE,
      body: BODY,
      module: 'Daily Work Reports',
      targetRoute: 'daily-reports',
      dedupeKey: `daily-work-report-reminder:${date}`,
      metadata: { reminderDate: date, timezone: TIMEZONE, mandatory: true },
    });
    if (!notification) continue;
    createdCount += 1;
    if (!String(recipient.email || '').trim()) continue;
    try {
      await sendDailyWorkReportReminderEmail({ fullName: recipient.full_name, email: recipient.email });
    } catch (error) {
      emailFailureCount += 1;
      console.error('Daily Work Report reminder email failed.', {
        userId: recipient.id,
        date,
        message: error.message,
      });
    }
  }
  return { createdCount, emailFailureCount };
}

let workerInterval;
let lastCheckedDate;

export function startDailyWorkReportReminderWorker() {
  if (workerInterval) return;
  const check = async () => {
    const date = getOrgToday(TIMEZONE);
    if (getOrgNowTime(TIMEZONE) < REMINDER_TIME || lastCheckedDate === date) return;
    lastCheckedDate = date;
    try {
      const result = await sendDailyWorkReportReminders(date);
      console.info('Daily Work Report reminders processed.', { date, ...result });
    } catch (error) {
      lastCheckedDate = null;
      console.error('Daily Work Report reminder worker failed:', error.message);
    }
  };
  void check();
  workerInterval = setInterval(() => { void check(); }, 15_000);
  workerInterval.unref?.();
}
