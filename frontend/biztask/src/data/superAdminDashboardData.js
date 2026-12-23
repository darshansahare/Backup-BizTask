/**
 * Internally consistent mock data for the Super Admin Dashboard (Task 1.2).
 * Separated from UI components so real API responses can replace it cleanly.
 */

import { getTodayDateStr } from '../utils/dateTime';

export const DASHBOARD_REFERENCE_DATE = getTodayDateStr();

export const DATE_RANGE_OPTIONS = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'This Quarter' },
];

export const KPI_DATA_BY_RANGE = {
  '7d': {
    totalEmployees: { value: 48, note: '43 active today · 5 teams' },
    activeProjects: { value: 12, note: '3 deadlines within 7 days' },
    pendingTasks: { value: 19, note: '5 high priority · 4 in review' },
    totalClients: { value: 18, note: '2 onboarding awaiting approval' },
  },
  '30d': {
    totalEmployees: { value: 48, note: '43 active today · 5 teams' },
    activeProjects: { value: 12, note: '3 deadlines within 7 days' },
    pendingTasks: { value: 27, note: '6 high priority · 7 in review' },
    totalClients: { value: 18, note: '2 onboarding awaiting approval' },
  },
  '90d': {
    totalEmployees: { value: 48, note: '+4 hired this quarter' },
    activeProjects: { value: 15, note: '3 deadlines within 7 days' },
    pendingTasks: { value: 34, note: '8 high priority · 9 in review' },
    totalClients: { value: 18, note: '+3 onboarded this quarter' },
  },
};

export const TASK_PERFORMANCE_SERIES = {
  weekly: [
    { label: 'Mon', assigned: 14, completed: 11 },
    { label: 'Tue', assigned: 18, completed: 15 },
    { label: 'Wed', assigned: 16, completed: 14 },
    { label: 'Thu', assigned: 21, completed: 17 },
    { label: 'Fri', assigned: 19, completed: 16 },
    { label: 'Sat', assigned: 9, completed: 8 },
  ],
  monthly: [
    { label: 'Jul', assigned: 112, completed: 98 },
    { label: 'Aug', assigned: 126, completed: 114 },
    { label: 'Sep', assigned: 134, completed: 119 },
    { label: 'Oct', assigned: 148, completed: 135 },
    { label: 'Nov', assigned: 142, completed: 131 },
    { label: 'Dec', assigned: 156, completed: 129 },
  ],
};

/**
 * Sums strictly to 48 (matching Total Employees KPI).
 */
export const TODAY_ATTENDANCE_RECORDS = [
  { key: 'present', label: 'Present', count: 34, color: '#292929', badgeBg: '#E4E1E0' },
  { key: 'wfh', label: 'WFH', count: 6, color: '#7FA3C7', badgeBg: '#CBD9E6' },
  { key: 'halfDay', label: 'Half-Day', count: 3, color: '#D8B342', badgeBg: '#F5D66F' },
  { key: 'leave', label: 'Leave', count: 3, color: '#B49BC4', badgeBg: '#E5D9E9' },
  { key: 'absent', label: 'Absent', count: 2, color: '#C9B896', badgeBg: '#E7DDC5' },
];

export function calculateAttendanceSummary(records) {
  const totalEmployees = records.reduce((sum, item) => sum + item.count, 0);
  const workingCount = records
    .filter((item) => item.key === 'present' || item.key === 'wfh' || item.key === 'halfDay')
    .reduce((sum, item) => sum + item.count, 0);
  const attendancePercentage =
    totalEmployees > 0 ? Math.round((workingCount / totalEmployees) * 1000) / 10 : 0;

  return {
    totalEmployees,
    workingCount,
    attendancePercentage,
  };
}

export const ACTIVE_PROJECTS = [
  {
    id: 'prj-1',
    name: 'Q4 Brand Campaign Rollout',
    client: 'Northstar Retail',
    team: 'Creative & Content',
    progress: 82,
    deadline: '2026-12-21',
    deadlineLabel: 'Dec 21, 2026',
    daysLeft: 3,
    approachingDeadline: true,
  },
  {
    id: 'prj-2',
    name: 'Client Portal Onboarding Sync',
    client: 'Verve Logistics',
    team: 'Platform Ops',
    progress: 68,
    deadline: '2026-12-23',
    deadlineLabel: 'Dec 23, 2026',
    daysLeft: 5,
    approachingDeadline: true,
  },
  {
    id: 'prj-3',
    name: 'SEO & Growth Retainer',
    client: 'Harbor Health',
    team: 'Growth Marketing',
    progress: 54,
    deadline: '2026-12-25',
    deadlineLabel: 'Dec 25, 2026',
    daysLeft: 7,
    approachingDeadline: true,
  },
  {
    id: 'prj-4',
    name: 'Annual Finance & Invoice Audit',
    client: 'BizLeap Internal',
    team: 'Finance & Admin',
    progress: 45,
    deadline: '2027-01-08',
    deadlineLabel: 'Jan 08, 2027',
    daysLeft: 21,
    approachingDeadline: false,
  },
];

export const UPCOMING_MEETINGS = [
  {
    id: 'mtg-1',
    title: 'Northstar Q4 Campaign Sign-off',
    date: 'Today · Dec 18',
    time: '03:00 PM',
    type: 'Client Meeting',
    team: 'Creative & Content',
  },
  {
    id: 'mtg-2',
    title: 'Weekly Team Lead Sync',
    date: 'Tomorrow · Dec 19',
    time: '10:30 AM',
    type: 'Team Meeting',
    team: 'All Team Leads',
  },
  {
    id: 'mtg-3',
    title: 'Verve Onboarding Review',
    date: 'Mon · Dec 21',
    time: '02:00 PM',
    type: 'Client Meeting',
    team: 'Platform Ops',
  },
  {
    id: 'mtg-4',
    title: 'Monthly Payroll & Attendance Close',
    date: 'Tue · Dec 22',
    time: '11:30 AM',
    type: 'Internal Review',
    team: 'Finance & Admin',
  },
];

export const RECENT_TASKS = [
  {
    id: 'tsk-101',
    name: 'Finalize December Content Calendar creatives',
    team: 'Creative & Content',
    priority: 'High',
    deadline: 'Dec 19, 2026',
    status: 'Client Review',
    rangeBucket: '7d',
  },
  {
    id: 'tsk-102',
    name: 'Verify Verve Logistics Google Form onboarding',
    team: 'Platform Ops',
    priority: 'High',
    deadline: 'Dec 20, 2026',
    status: 'In Review',
    rangeBucket: '7d',
  },
  {
    id: 'tsk-103',
    name: 'Prepare weekly attendance export (PDF & Excel)',
    team: 'People Ops',
    priority: 'Medium',
    deadline: 'Dec 21, 2026',
    status: 'In Progress',
    rangeBucket: '7d',
  },
  {
    id: 'tsk-104',
    name: 'Follow up on overdue invoice #BT-2041',
    team: 'Finance & Admin',
    priority: 'High',
    deadline: 'Dec 22, 2026',
    status: 'Assigned',
    rangeBucket: '30d',
  },
  {
    id: 'tsk-105',
    name: 'Publish Harbor Health November growth summary',
    team: 'Growth Marketing',
    priority: 'Low',
    deadline: 'Dec 17, 2026',
    status: 'Completed',
    rangeBucket: '30d',
  },
  {
    id: 'tsk-106',
    name: 'Update Q4 sales pipeline lead conversion tags',
    team: 'Sales & BD',
    priority: 'Medium',
    deadline: 'Dec 24, 2026',
    status: 'In Progress',
    rangeBucket: '90d',
  },
];

export const RECENT_ACTIVITY = [
  {
    id: 'act-1',
    actor: 'Northstar Retail',
    action: 'approved Q4 Brand Campaign milestone deliverables.',
    category: 'Client Approval',
    timestamp: '12 mins ago',
  },
  {
    id: 'act-2',
    actor: 'Riya Kulkarni (Team Lead)',
    action: 'submitted daily team review for Creative & Content.',
    category: 'Team Review',
    timestamp: '42 mins ago',
  },
  {
    id: 'act-3',
    actor: 'Karan Nair',
    action: 'uploaded deliverable for Verve Logistics onboarding check.',
    category: 'Submission',
    timestamp: '1 hr ago',
  },
  {
    id: 'act-4',
    actor: 'Finance Desk',
    action: 'flagged Invoice #BT-2041 as overdue and queued reminder.',
    category: 'Finance',
    timestamp: '2 hrs ago',
  },
  {
    id: 'act-5',
    actor: 'Aarav Mehta',
    action: 'assigned 4 tasks across Platform Ops and Growth teams.',
    category: 'Task Update',
    timestamp: '3 hrs ago',
  },
];
