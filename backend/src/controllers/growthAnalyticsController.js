import 'dotenv/config';
import pool from '../config/postgres.js';
import { getOrgToday } from '../utils/orgDateTime.js';
const BUSINESS_ROLES = new Set(['super_admin', 'admin', 'team_lead']);
const TASK_STATUS_LABELS = {
  pending: 'Pending', in_progress: 'In Progress', submitted: 'Submitted',
  internal_review: 'Internal Review', changes_requested: 'Changes Requested',
  client_review: 'Client Review', completed: 'Completed',
};
const leadTaskScope = (alias) => `(${alias}."teamLeadId"=$2::uuid OR EXISTS (
  SELECT 1 FROM employees lead JOIN employees member
    ON member.team_id=lead.team_id OR member.reporting_manager_id=lead.employee_code
  WHERE lead.user_id=$2::uuid
    AND LOWER(member.full_name)=LOWER(${alias}."assignedEmployee")
))`;

const mapInvoice = (row) => ({
  id: row.id,
  invoiceNumber: row.invoice_number,
  clientId: row.client_id,
  clientName: row.client_name,
  projectId: row.project_id,
  projectName: row.project_name,
  currency: row.currency,
  issueDate: String(row.issue_date).slice(0, 10),
  dueDate: String(row.due_date).slice(0, 10),
  totalAmount: Number(row.total_amount),
  amountPaid: Number(row.amount_paid),
  status: row.status,
  paymentHistory: row.payment_history || [],
});

export const getGrowthAnalytics = async (req, res) => {
  if (req.user?.role === 'client') {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS client_management_records (
        id TEXT PRIMARY KEY, record_type TEXT NOT NULL CHECK (record_type IN ('client','onboarding')),
        payload JSONB NOT NULL, deleted BOOLEAN NOT NULL DEFAULT FALSE, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      const clientResult = await pool.query(`SELECT record.id,record.payload FROM client_management_records record
        JOIN users ON LOWER(record.payload->>'email')=LOWER(users.email)
        WHERE users.id=$1 AND record.record_type='client' AND record.deleted=FALSE LIMIT 1`, [req.user.id]);
      if (!clientResult.rowCount) return res.status(403).json({ success: false, message: 'No client account is linked to this user.' });
      const { id: clientId, payload } = clientResult.rows[0];
      const taskResult = await pool.query(`SELECT task."taskId" AS id,task.title,task."projectId"::text AS "projectId",task."projectCode" AS "projectCode",task."projectName",task.status,task.progress,task."createdAt" AS "createdAt",task."dueDate" AS "dueDate"
        FROM tasks task WHERE COALESCE(task."isPersonal",FALSE)=FALSE AND (task."clientCode"=$1 OR task."clientId"::text=$1 OR LOWER(task."clientName")=LOWER($2)) ORDER BY task."createdAt" DESC`, [clientId, payload.companyName || '']);
      const projectMap = new Map();
      taskResult.rows.forEach((task) => {
        const projectId = task.projectId || task.projectCode || `unassigned:${task.projectName || ''}`;
        if (!projectMap.has(projectId)) projectMap.set(projectId, { id: projectId, name: task.projectName || 'General Project', clientId, clientName: payload.companyName || '', tasks: [], totalTasks: 0, completedTasks: 0, progress: 0 });
        const project = projectMap.get(projectId);
        project.tasks.push({ ...task, status: TASK_STATUS_LABELS[task.status] || task.status });
        project.totalTasks += 1;
        if (task.status === 'completed') project.completedTasks += 1;
      });
      const projects = [...projectMap.values()].map((project) => ({ ...project, progress: project.totalTasks ? Math.round(project.completedTasks / project.totalTasks * 100) : 0, status: project.totalTasks && project.completedTasks === project.totalTasks ? 'Completed' : 'In Progress' }));
      const tasks = taskResult.rows.map((task) => ({ ...task, status: TASK_STATUS_LABELS[task.status] || task.status }));
      const completedTasks = tasks.filter((task) => task.status === 'Completed').length;
      return res.json({ success: true, source: 'neon', analytics: {
        clients: [{ id: clientId, companyName: payload.companyName || '', status: payload.status || 'Active' }],
        tasks, projects, invoices: [], leads: [], teams: [],
        summary: { totalTasks: tasks.length, completedTasks, taskCompletionRate: tasks.length ? Number((completedTasks * 100 / tasks.length).toFixed(1)) : 0, totalProjects: projects.length },
      } });
    } catch (error) {
      console.error('Client growth analytics query error:', error);
      return res.status(500).json({ success: false, message: 'Failed to load client growth analytics.' });
    }
  }
  if (!BUSINESS_ROLES.has(req.user?.role)) return res.status(403).json({ success: false, message: 'Business growth analytics are not available to this role.' });
  const isTeamLead = req.user.role === 'team_lead';
  try {
    const optionalTables = await pool.query(`SELECT
      to_regclass('public.invoice_records') IS NOT NULL AS has_invoices,
      to_regclass('public.invoice_payments') IS NOT NULL AS has_payments,
      to_regclass('public.sales_leads') IS NOT NULL AS has_leads,
      to_regclass('public.client_management_records') IS NOT NULL AS has_client_records,
      to_regclass('public.daily_work_reports') IS NOT NULL AS has_daily_reports`);
    const availability = optionalTables.rows[0];
    const paymentJoin = availability.has_invoices && availability.has_payments
      ? `LEFT JOIN LATERAL (
          SELECT SUM(invoice.total_amount) billed_amount FROM invoice_records invoice
          WHERE invoice.deleted_at IS NULL AND (invoice.project_id=project.id::text OR (invoice.project_id IS NULL AND invoice.project_name=project."projectName"))
        ) revenue ON TRUE`
      : 'LEFT JOIN LATERAL (SELECT 0::numeric billed_amount) revenue ON TRUE';

    const [tasksResult, clientsResult, projectsResult, teamsResult] = await Promise.all([
      pool.query(`SELECT task."taskId" AS id, task.title, task.department,
        COALESCE(task."clientId"::text,task."clientCode") AS "clientId", task."clientName",
        COALESCE(task."projectId"::text,task."projectCode") AS "projectId", task."projectName",
        task."teamId"::text AS "teamId", task.status, task."createdAt" AS "createdAt",
        task."updatedAt" AS "updatedAt", task."dueDate" AS "dueDate"
        FROM tasks task WHERE ($1::boolean=FALSE OR ${leadTaskScope('task')})
        ORDER BY task."createdAt" DESC`, [isTeamLead,req.user.id]),
      pool.query(`SELECT client.id::text AS id, client.company_name AS "companyName", client.status,
        client.onboarding_date AS "onboardedDate", client.assigned_team_id AS "assignedTeamId",
        client.email, client.primary_contact AS "contactName"
        FROM clients client
        WHERE ($1::boolean=FALSE OR EXISTS (SELECT 1 FROM tasks task WHERE task."clientId"=client.id AND ${leadTaskScope('task')}))
        ORDER BY client.company_name`, [isTeamLead,req.user.id]),
      pool.query(`SELECT project.id::text AS id, project."projectName" AS "projectName", project.status,
        project."startDate" AS "startDate", project."dueDate" AS "dueDate", project."clientId"::text AS "clientId",
        client.company_name AS "clientName", COUNT(task.id)::int AS "taskCount",
        COUNT(task.id) FILTER (WHERE task.status='completed')::int AS "completedTasks",
        COALESCE(ROUND(100.0 * COUNT(task.id) FILTER (WHERE task.status='completed') / NULLIF(COUNT(task.id),0),1),0)::float AS progress,
        COALESCE(revenue.billed_amount,0)::float AS "billedRevenue"
        FROM projects project
        LEFT JOIN clients client ON client.id=project."clientId"
        LEFT JOIN tasks task ON task."projectId"=project.id AND ($1::boolean=FALSE OR ${leadTaskScope('task')})
        ${paymentJoin}
        WHERE ($1::boolean=FALSE OR EXISTS (SELECT 1 FROM tasks lead_task WHERE lead_task."projectId"=project.id AND ${leadTaskScope('lead_task')}))
        GROUP BY project.id,client.company_name,revenue.billed_amount ORDER BY project."projectName"`, [isTeamLead,req.user.id]),
      pool.query(`SELECT team.id::text AS id, team."teamName" AS name, team.department,
        COUNT(task.id)::int AS "taskCount", COUNT(task.id) FILTER (WHERE task.status='completed')::int AS "completedTasks",
        COUNT(task.id) FILTER (WHERE task.status <> 'completed')::int AS "pendingTasks",
        COUNT(task.id) FILTER (WHERE task.status <> 'completed' AND task."dueDate"::date < CURRENT_DATE)::int AS "overdueTasks",
        COALESCE(ROUND(100.0 * COUNT(task.id) FILTER (WHERE task.status='completed') / NULLIF(COUNT(task.id),0),1),0)::float AS "completionRate"
        FROM teams team LEFT JOIN tasks task ON task."teamId"=team.id
        WHERE ($1::boolean=FALSE OR team."teamLeadId"=$2::uuid)
        GROUP BY team.id ORDER BY team."teamName"`, [isTeamLead,req.user.id]),
    ]);

    let invoices = [];
    let revenue = { billed: 0, collected: 0, outstanding: 0, overdue: 0 };
    if (availability.has_invoices) {
      const invoiceResult = await pool.query(`SELECT invoice.id,invoice.invoice_number,invoice.client_id,invoice.client_name,
        invoice.project_id,invoice.project_name,invoice.currency,invoice.issue_date,invoice.due_date,invoice.total_amount,invoice.status,
        COALESCE(payment_summary.amount_paid,0) amount_paid,COALESCE(payment_summary.payment_history,'[]'::jsonb) payment_history
        FROM invoice_records invoice
        ${availability.has_payments ? `LEFT JOIN LATERAL (SELECT SUM(payment.amount) amount_paid,
          jsonb_agg(jsonb_build_object('id',payment.id,'amount',payment.amount,'date',payment.payment_date,'method',payment.method,'reference',payment.reference,'notes',payment.notes,'isMock',false) ORDER BY payment.payment_date,payment.created_at) payment_history
          FROM invoice_payments payment WHERE payment.invoice_id=invoice.id AND payment.deleted_at IS NULL) payment_summary ON TRUE` : 'LEFT JOIN LATERAL (SELECT 0::numeric amount_paid, NULL::jsonb payment_history) payment_summary ON TRUE'}
        WHERE invoice.deleted_at IS NULL
          AND ($1::boolean=FALSE OR EXISTS (SELECT 1 FROM tasks scoped WHERE ${leadTaskScope('scoped')} AND (scoped."projectId"::text=invoice.project_id OR scoped."projectName"=invoice.project_name OR scoped."clientId"::text=invoice.client_id)))
        ORDER BY invoice.issue_date`, [isTeamLead,req.user.id]);
      invoices = invoiceResult.rows.map(mapInvoice);
      for (const invoice of invoices) {
        if (!['Draft','Cancelled'].includes(invoice.status)) revenue.billed += invoice.totalAmount;
        revenue.collected += invoice.amountPaid;
        const balance = Math.max(0,invoice.totalAmount-invoice.amountPaid);
        revenue.outstanding += balance;
        if (balance > 0 && invoice.dueDate < getOrgToday()) revenue.overdue += balance;
      }
    }

    let leads = [];
    if (availability.has_leads) {
      const leadResult = await pool.query(`SELECT lead.id,lead.stage,lead.payload,lead.created_at AS "createdAt"
        FROM sales_leads lead WHERE ($1::boolean=FALSE OR lead.assigned_rep_code IN (SELECT employee.employee_code FROM employees employee WHERE employee.user_id=$2::uuid))`, [isTeamLead,req.user.id]);
      leads = leadResult.rows.map((row) => ({ ...row.payload, id: row.id, stage: row.stage, createdAt: row.createdAt }));
    }

    const clients = clientsResult.rows;
    if (availability.has_client_records) {
      const records = await pool.query(`SELECT id,payload FROM client_management_records WHERE record_type='client' AND deleted=FALSE
        AND ($1::boolean=FALSE OR id IN (SELECT DISTINCT COALESCE(task."clientCode",task."clientId"::text) FROM tasks task WHERE ${leadTaskScope('task')}))`, [isTeamLead,req.user.id]);
      const knownIds = new Set(clients.map((client) => client.id));
      records.rows.forEach(({ id, payload }) => {
        if (knownIds.has(id)) return;
        clients.push({ id, companyName: payload.companyName || '', status: payload.status || 'Active', onboardedDate: payload.onboardedDate || payload.createdAt || null, assignedTeamId: payload.assignedTeamId || '' });
      });
    }

    const tasks = tasksResult.rows.map((task) => ({ ...task, status: TASK_STATUS_LABELS[task.status] || task.status }));
    const projects = projectsResult.rows.map((project) => ({
      ...project,
      status: project.taskCount > 0 && project.completedTasks === project.taskCount ? 'Completed' : project.status,
    }));
    const completionRate = tasks.length
      ? Number((100 * tasks.filter((task) => task.status === 'Completed').length / tasks.length).toFixed(1)) : 0;
    let teamAnalytics;
    if (isTeamLead) {
      const [employeesResult, monthlyTasksResult, monthlyReportsResult] = await Promise.all([
        pool.query(`SELECT employee.employee_code AS "employeeId", employee.full_name AS "employeeName",
          employee.department, COUNT(task.id)::int AS "totalTasks",
          COUNT(task.id) FILTER (WHERE task.status='completed')::int AS "completedTasks",
          COUNT(task.id) FILTER (WHERE task.status<>'completed')::int AS "pendingTasks",
          COUNT(task.id) FILTER (WHERE task.status IN ('submitted','internal_review','client_review'))::int AS "submittedTasks",
          COALESCE(ROUND(100.0 * COUNT(task.id) FILTER (WHERE task.status='completed') / NULLIF(COUNT(task.id),0),1),0)::float AS "completionRate"
          FROM employees employee
          JOIN employees lead ON lead.user_id=$1 AND (employee.team_id=lead.team_id OR employee.reporting_manager_id=lead.employee_code)
          LEFT JOIN tasks task ON task."teamLeadId"=$1 AND LOWER(task."assignedEmployee")=LOWER(employee.full_name)
          GROUP BY employee.employee_code,employee.full_name,employee.department ORDER BY employee.full_name`, [req.user.id]),
        pool.query(`SELECT TO_CHAR(task."createdAt"::date,'YYYY-MM') AS month,
          COUNT(*)::int AS "totalTasks", COUNT(*) FILTER (WHERE task.status='completed')::int AS "completedTasks",
          COUNT(*) FILTER (WHERE task.status<>'completed')::int AS "pendingTasks"
          FROM tasks task WHERE ${leadTaskScope('task').replaceAll('$2::uuid', '$1::uuid')}
          GROUP BY TO_CHAR(task."createdAt"::date,'YYYY-MM') ORDER BY month`, [req.user.id]),
        availability.has_daily_reports
          ? pool.query(`SELECT TO_CHAR(report.report_date,'YYYY-MM') AS month, COUNT(*)::int AS "submittedReports",
              COUNT(DISTINCT report.employee_code)::int AS "reportingEmployees"
              FROM daily_work_reports report
              WHERE report.employee_code IN (SELECT member.employee_code FROM employees lead
                JOIN employees member ON member.team_id=lead.team_id OR member.reporting_manager_id=lead.employee_code
                WHERE lead.user_id=$1)
              GROUP BY TO_CHAR(report.report_date,'YYYY-MM') ORDER BY month`, [req.user.id])
          : Promise.resolve({ rows: [] }),
      ]);
      const monthly = new Map(monthlyTasksResult.rows.map((row) => [row.month, { ...row, submittedReports: 0, reportingEmployees: 0 }]));
      monthlyReportsResult.rows.forEach((row) => {
        const current = monthly.get(row.month) || { month: row.month, totalTasks: 0, completedTasks: 0, pendingTasks: 0 };
        monthly.set(row.month, { ...current, submittedReports: row.submittedReports, reportingEmployees: row.reportingEmployees });
      });
      teamAnalytics = {
        employees: employeesResult.rows,
        monthlyReports: [...monthly.values()].sort((a, b) => a.month.localeCompare(b.month)),
      };
    }
    return res.json({ success: true, source: 'neon', analytics: {
      clients, tasks, leads, invoices,
      projects,
      teams: teamsResult.rows,
      revenue: Object.fromEntries(Object.entries(revenue).map(([key,value]) => [key,Number(value.toFixed(2))])),
      summary: { activeClients: clients.filter((client) => client.status === 'Active').length, totalClients: clients.length, taskCompletionRate: completionRate, totalTasks: tasks.length, completedTasks: tasks.filter((task) => task.status === 'Completed').length, totalProjects: projects.length, totalTeams: teamsResult.rows.length },
      ...(teamAnalytics ? { teamAnalytics } : {}),
    } });
  } catch (error) {
    console.error('Growth analytics query error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load growth analytics from Neon.' });
  }
};
