import pool from '../config/postgres.js';
import { getPerformanceLeaderboard, SCORE_WEIGHTS } from '../services/performanceService.js';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

const safeCell = (value) => (value == null || value === '' ? '—' : String(value));

export const exportTeamAnalytics = async (req, res) => {
  if (req.user?.role !== 'team_lead') {
    return res.status(403).json({ success: false, message: 'Only Team Leads can export team analytics.' });
  }

  try {
    const format = req.body?.format;
    if (!['xlsx', 'pdf'].includes(format)) {
      return res.status(400).json({ success: false, message: 'Format must be xlsx or pdf.' });
    }

    const teamResult = await pool.query(
      `SELECT t.id::text AS id, t."teamName" AS name, t.department
       FROM teams t WHERE t."teamLeadId" = $1 ORDER BY t."teamName" LIMIT 1`,
      [req.user.id],
    );
    const leadResult = await pool.query(
      `SELECT employee_code, team_id FROM employees WHERE user_id = $1 LIMIT 1`,
      [req.user.id],
    );
    const leadEmployee = leadResult.rows[0] || {};
    const teamIdsResult = await pool.query(
      `SELECT id::text AS id FROM teams WHERE "teamLeadId" = $1
       UNION SELECT team_id AS id FROM employees WHERE user_id = $1 AND team_id IS NOT NULL AND team_id <> ''`,
      [req.user.id],
    );
    const teamIds = teamIdsResult.rows.map((row) => row.id);
    const teamEmployeesResult = await pool.query(
      `SELECT e.employee_code, e.user_id, e.full_name, e.department, e.team_name, e.team_id
       FROM employees e
       WHERE e.user_id = $1 OR e.reporting_manager_id = $2
          OR e.team_id = ANY($3::text[])
       ORDER BY e.full_name`,
      [req.user.id, leadEmployee.employee_code || '', teamIds],
    );
    const teamEmployees = teamEmployeesResult.rows;
    const employeeCodes = teamEmployees.map((employee) => employee.employee_code);
    const employeeUserIds = teamEmployees.map((employee) => employee.user_id).filter(Boolean);

    const taskResult = await pool.query(
      `SELECT t."taskId" AS task_id, t.title, t.status, t.department,
              t."startDate" AS start_date, t."dueDate" AS due_date,
              t."assignedEmployee" AS assigned_employee, e.employee_code
       FROM tasks t
       LEFT JOIN employees e ON e.user_id = t."employeeId"
       WHERE COALESCE(t."isPersonal", FALSE) = FALSE AND (
         t."teamLeadId" = $1 OR t."teamId"::text = ANY($2::text[])
         OR t."employeeId"::text = ANY($3::text[])
       )
       ORDER BY t."dueDate", t.title`,
      [req.user.id, teamIds, employeeUserIds],
    );
    const taskRows = taskResult.rows;
    const isComplete = (status) => String(status || '').toLowerCase() === 'completed';
    const isOverdue = (task) => ['pending', 'in_progress'].includes(String(task.status || '').toLowerCase()) && task.due_date && new Date(task.due_date) < new Date();
    const completedTasks = taskRows.filter((task) => isComplete(task.status)).length;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: process.env.ATTENDANCE_TIMEZONE || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const attendanceResult = employeeCodes.length
      ? await pool.query(
          `SELECT employee_code, status FROM attendance_records
           WHERE attendance_date = $1 AND employee_code = ANY($2::text[])`,
          [today, employeeCodes],
        )
      : { rows: [] };
    const attendanceByEmployee = new Map(attendanceResult.rows.map((row) => [row.employee_code, row.status]));
    const reportResult = employeeCodes.length
      ? await pool.query(
          `SELECT employee_code FROM daily_work_reports WHERE report_date = $1 AND employee_code = ANY($2::text[])`,
          [today, employeeCodes],
        ).catch((error) => {
          if (error.code === '42P01') return { rows: [] };
          throw error;
        })
      : { rows: [] };
    const submittedReportCodes = new Set(reportResult.rows.map((row) => row.employee_code));
    const employees = teamEmployees.map((employee) => {
      const assigned = taskRows.filter((task) => task.employee_code === employee.employee_code || task.assigned_employee === employee.full_name);
      const done = assigned.filter((task) => isComplete(task.status)).length;
      const status = attendanceByEmployee.get(employee.employee_code) || 'Not Checked In';
      return {
        name: employee.full_name,
        employeeId: employee.employee_code,
        department: employee.department,
        team: employee.team_name,
        assigned: assigned.length,
        completed: done,
        pending: assigned.length - done,
        overdue: assigned.filter(isOverdue).length,
        completionRate: assigned.length ? Math.round((done / assigned.length) * 100) : null,
        todayAttendance: status,
        reportStatus: submittedReportCodes.has(employee.employee_code) ? 'Submitted' : 'Pending',
      };
    });
    const attendanceCounts = attendanceResult.rows.reduce((counts, row) => {
      if (row.status === 'Present' || row.status === 'Late') counts.present += 1;
      if (row.status === 'WFH') counts.wfh += 1;
      if (row.status === 'Half-Day') counts.halfDay += 1;
      return counts;
    }, { present: 0, wfh: 0, halfDay: 0 });
    const submittedReports = submittedReportCodes.size;
    const summary = {
      total: taskRows.length,
      completed: completedTasks,
      pending: taskRows.length - completedTasks,
      overdue: taskRows.filter(isOverdue).length,
      completionRate: taskRows.length ? Math.round((completedTasks / taskRows.length) * 100) : null,
      employeeCount: teamEmployees.length,
      present: attendanceCounts.present,
      wfh: attendanceCounts.wfh,
      halfDay: attendanceCounts.halfDay,
      attendanceRate: teamEmployees.length ? Math.round(((attendanceCounts.present + attendanceCounts.wfh + attendanceCounts.halfDay) / teamEmployees.length) * 100) : 0,
      reportsSubmitted: submittedReports,
      reportsExpected: teamEmployees.length,
      reportRate: teamEmployees.length ? Math.round((submittedReports / teamEmployees.length) * 100) : 0,
      pendingReviews: taskRows.filter((task) => ['submitted', 'internal_review'].includes(String(task.status || '').toLowerCase())).length,
    };
    const statusCounts = taskRows.reduce((counts, task) => {
      const label = String(task.status || 'unknown').replaceAll('_', ' ');
      counts[label] = (counts[label] || 0) + 1;
      return counts;
    }, {});
    const teamName = safeCell(teamResult.rows[0]?.name || leadEmployee.team_id || 'Team Analytics');
    const periodLabel = `Database snapshot · ${today}`;
    const filename = `team-analytics-${teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${format}`;
    const metrics = [
      ['Task Completion Rate', summary.completionRate == null ? 'N/A' : `${summary.completionRate}%`],
      ['Total Tasks', summary.total], ['Completed Tasks', summary.completed],
      ['Pending Tasks', summary.pending], ['Overdue Tasks', summary.overdue],
      ['Team Attendance Rate', summary.attendanceRate == null ? 'N/A' : `${summary.attendanceRate}%`],
      ['Employees', summary.employeeCount], ['Present Today', summary.present],
      ['WFH Today', summary.wfh], ['Half-Day Today', summary.halfDay],
      ['Daily Report Rate', summary.reportRate == null ? 'N/A' : `${summary.reportRate}%`],
      ['Reports Submitted', summary.reportsSubmitted], ['Reports Expected', summary.reportsExpected],
      ['Pending Reviews', summary.pendingReviews],
    ];

    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'BizTask';
      const overview = workbook.addWorksheet('Team Summary');
      overview.columns = [{ header: 'Metric', key: 'metric', width: 30 }, { header: 'Value', key: 'value', width: 24 }];
      overview.addRow({ metric: 'Team', value: teamName });
      overview.addRow({ metric: 'Period', value: periodLabel });
      overview.addRow({});
      metrics.forEach(([metric, value]) => overview.addRow({ metric, value: safeCell(value) }));
      overview.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      overview.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF292929' } };
      overview.views = [{ state: 'frozen', ySplit: 1 }];

      const employeeSheet = workbook.addWorksheet('Employee Performance');
      employeeSheet.columns = [
        { header: 'Employee', key: 'name', width: 26 }, { header: 'Employee ID', key: 'id', width: 16 },
        { header: 'Department', key: 'department', width: 22 }, { header: 'Assigned', key: 'assigned', width: 12 },
        { header: 'Completed', key: 'completed', width: 12 }, { header: 'Pending', key: 'pending', width: 12 },
        { header: 'Overdue', key: 'overdue', width: 12 }, { header: 'Completion Rate', key: 'completionRate', width: 18 },
        { header: 'Today Attendance', key: 'attendance', width: 20 }, { header: 'Monthly Attendance', key: 'attendancePct', width: 20 },
        { header: 'Daily Report', key: 'report', width: 16 },
      ];
      employees.forEach((row) => employeeSheet.addRow({
        name: row.name, id: row.employeeId, department: row.department, assigned: row.assigned,
        completed: row.completed, pending: row.pending, overdue: row.overdue,
        completionRate: row.completionRate == null ? 'N/A' : `${row.completionRate}%`,
        attendance: row.todayAttendance, attendancePct: row.attendancePct == null ? 'N/A' : `${row.attendancePct}%`, report: row.reportStatus,
      }));
      employeeSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      employeeSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF292929' } };
      employeeSheet.views = [{ state: 'frozen', ySplit: 1 }];

      const tasksSheet = workbook.addWorksheet('Task Details');
      tasksSheet.columns = [
        { header: 'Task ID', key: 'id', width: 18 }, { header: 'Title', key: 'title', width: 38 },
        { header: 'Employee', key: 'employee', width: 26 }, { header: 'Department', key: 'department', width: 22 },
        { header: 'Status', key: 'status', width: 18 }, { header: 'Start Date', key: 'start', width: 15 },
        { header: 'Due Date', key: 'due', width: 15 }, { header: 'Overdue', key: 'overdue', width: 12 },
      ];
      taskRows.forEach((task) => tasksSheet.addRow({ id: task.task_id, title: task.title, employee: task.assigned_employee, department: task.department, status: task.status, start: task.start_date, due: task.due_date, overdue: isOverdue(task) ? 'Yes' : 'No' }));
      for (const sheet of [tasksSheet]) {
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF292929' } };
        sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } };
        sheet.views = [{ state: 'frozen', ySplit: 1 }];
      }
      const statusSheet = workbook.addWorksheet('Task Status');
      statusSheet.columns = [{ header: 'Status', key: 'status', width: 25 }, { header: 'Count', key: 'count', width: 12 }];
      Object.entries(statusCounts).forEach(([status, count]) => statusSheet.addRow({ status, count }));
      const workbookBuffer = await workbook.xlsx.writeBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.end(Buffer.from(workbookBuffer));
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    const doc = new PDFDocument({ size: 'A4', margin: 42, bufferPages: true });
    doc.pipe(res);
    doc.fontSize(18).fillColor('#292929').text(`${teamName} Analytics`, { align: 'center' });
    doc.moveDown(0.3).fontSize(9).fillColor('#666662').text(`Period: ${periodLabel}`, { align: 'center' });
    doc.moveDown().fontSize(13).fillColor('#292929').text('Team Summary');
    metrics.forEach(([label, value]) => doc.fontSize(9).fillColor('#292929').text(`${label}: ${safeCell(value)}`, { continued: false }));
    doc.moveDown().fontSize(13).fillColor('#292929').text('Employee Performance');
    const headers = ['Employee', 'ID', 'Tasks', 'Done', 'Late', 'Completion', 'Attendance', 'Report'];
    const widths = [112, 58, 34, 34, 34, 62, 82, 65];
    const drawHeader = () => {
      let x = doc.page.margins.left;
      const y = doc.y;
      doc.rect(x, y - 2, widths.reduce((a, b) => a + b, 0), 18).fill('#292929');
      doc.fillColor('#ffffff').fontSize(7);
      headers.forEach((header, i) => { doc.text(header, x + 3, y + 3, { width: widths[i] - 6, lineBreak: false }); x += widths[i]; });
      doc.y = y + 22;
      doc.fillColor('#292929');
    };
    drawHeader();
    employees.forEach((row) => {
      if (doc.y > doc.page.height - doc.page.margins.bottom - 34) { doc.addPage(); drawHeader(); }
      const values = [row.name, row.employeeId, row.assigned, row.completed, row.overdue,
        row.completionRate == null ? 'N/A' : `${row.completionRate}%`, row.todayAttendance,
        row.reportStatus];
      let x = doc.page.margins.left;
      const y = doc.y;
      values.forEach((value, i) => { doc.fontSize(7).text(safeCell(value), x + 3, y, { width: widths[i] - 6, height: 24, ellipsis: true }); x += widths[i]; });
      doc.y = y + 22;
      doc.moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.margins.left + widths.reduce((a, b) => a + b, 0), doc.y).strokeColor('#e4e1e0').stroke();
      doc.y += 4;
    });
    doc.addPage().fontSize(13).fillColor('#292929').text('Task Details');
    taskRows.forEach((task) => doc.fontSize(8).text(`${safeCell(task.task_id)} · ${safeCell(task.title)} · ${safeCell(task.assigned_employee)} · ${safeCell(task.status)} · due ${safeCell(task.due_date)}${isOverdue(task) ? ' · OVERDUE' : ''}`));
    doc.moveDown().fontSize(13).text('Task Status Breakdown');
    Object.entries(statusCounts).forEach(([status, count]) => doc.fontSize(9).text(`${status}: ${count}`));
    doc.end();
  } catch (error) {
    console.error('Export team analytics error:', error);
    if (!res.headersSent) return res.status(500).json({ success: false, message: 'Failed to export team analytics.' });
  }
};

export const getLeaderboard = async (req, res) => {
  try {
    const period = String(req.query?.period || 'monthly').toLowerCase();
    const empRes = await pool.query(
      `SELECT employee_code FROM employees WHERE user_id = $1 LIMIT 1`,
      [req.user.id],
    );
    const currentEmployeeCode = empRes.rows[0]?.employee_code || null;

    const data = await getPerformanceLeaderboard({ period, currentEmployeeCode });
    return res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error('Get performance leaderboard error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load performance leaderboard.',
    });
  }
};

export const getMyPerformance = async (req, res) => {
  try {
    const empRes = await pool.query(
      `SELECT employee_code FROM employees WHERE user_id = $1 LIMIT 1`,
      [req.user.id],
    );
    const employeeCode = empRes.rows[0]?.employee_code;
    if (!employeeCode) {
      return res.json({
        success: true,
        totalPoints: 0,
        weights: SCORE_WEIGHTS,
        history: [],
      });
    }

    const histRes = await pool.query(
      `SELECT category, points, description, awarded_at
       FROM performance_points
       WHERE employee_code = $1
       ORDER BY awarded_at DESC
       LIMIT 30`,
      [employeeCode],
    );

    const totalRes = await pool.query(
      `SELECT COALESCE(SUM(points), 0)::int AS total FROM performance_points WHERE employee_code = $1`,
      [employeeCode],
    );

    return res.json({
      success: true,
      employeeId: employeeCode,
      totalPoints: totalRes.rows[0]?.total || 0,
      weights: SCORE_WEIGHTS,
      history: histRes.rows,
    });
  } catch (error) {
    console.error('Get my performance error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load performance points.' });
  }
};
