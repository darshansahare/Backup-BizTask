import pool from '../config/postgres.js';
import { getOrgToday } from '../utils/orgDateTime.js';
import { notifyTaskRecipients } from './notificationService.js';

const runTaskDeadlineNotifications = async () => {
  const today = getOrgToday();
  const upcoming = await pool.query(`SELECT id, "taskId" AS task_id, title, "assignedEmployee" AS assigned_employee,
      "teamLeadId" AS team_lead_id, "teamLeadCode" AS team_lead_code, "teamLeadName" AS team_lead_name,
      "dueDate"::date AS due_date, "projectName" AS project_name
    FROM tasks WHERE COALESCE("isPersonal", FALSE)=FALSE AND "dueDate"::date=$1::date + 1
      AND LOWER(status) NOT IN ('completed','cancelled','deleted')`, [today]);
  const overdue = await pool.query(`SELECT id, "taskId" AS task_id, title, "assignedEmployee" AS assigned_employee,
      "teamLeadId" AS team_lead_id, "teamLeadCode" AS team_lead_code, "teamLeadName" AS team_lead_name,
      "dueDate"::date AS due_date, "projectName" AS project_name
    FROM tasks WHERE COALESCE("isPersonal", FALSE)=FALSE AND "dueDate"::date < $1::date
      AND LOWER(status) NOT IN ('completed','cancelled','deleted')`, [today]);

  for (const task of upcoming.rows) notifyTaskRecipients({
    id: task.task_id || task.id, title: task.title, assignedEmployee: task.assigned_employee,
    teamLeadId: task.team_lead_id, teamLeadCode: task.team_lead_code, teamLeadName: task.team_lead_name,
  }, {
    type: 'task_deadline_upcoming', preferenceId: 'pref-deadlines', title: `Task due tomorrow: ${task.title}`,
    body: `${task.title} is due on ${String(task.due_date).slice(0, 10)}${task.project_name ? ` in ${task.project_name}` : ''}.`,
    module: 'Tasks', entityId: task.id, targetRoute: 'tasks',
    dedupeKey: `task:${task.id}:deadline:upcoming:${today}`,
  });
  for (const task of overdue.rows) notifyTaskRecipients({
    id: task.task_id || task.id, title: task.title, assignedEmployee: task.assigned_employee,
    teamLeadId: task.team_lead_id, teamLeadCode: task.team_lead_code, teamLeadName: task.team_lead_name,
  }, {
    type: 'task_deadline_overdue', preferenceId: 'pref-deadlines', title: `Overdue task: ${task.title}`,
    body: `${task.title} was due on ${String(task.due_date).slice(0, 10)} and is still incomplete.`,
    module: 'Tasks', entityId: task.id, targetRoute: 'tasks',
    dedupeKey: `task:${task.id}:deadline:overdue:${today}`,
  });
  if (upcoming.rowCount || overdue.rowCount) console.info('Task deadline notifications processed.', { today, upcoming: upcoming.rowCount, overdue: overdue.rowCount });
};

let timer;
let running = false;
export const startTaskDeadlineNotificationWorker = () => {
  if (timer) return;
  const run = async () => {
    if (running) return;
    running = true;
    try { await runTaskDeadlineNotifications(); }
    catch (error) { console.error('Task deadline notification worker failed:', error.message); }
    finally { running = false; }
  };
  void run();
  timer = setInterval(run, 60 * 60 * 1000);
  timer.unref?.();
};
