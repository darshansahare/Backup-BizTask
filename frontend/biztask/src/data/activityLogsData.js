/**
 * Centralized Read-Only Activity Logs mock data & audit sanitization helpers (Task 1.14).
 *
 * IMPORTANT SECURITY & ARCHITECTURE NOTES:
 * - Frontend activity logs are strictly read-only demonstration snapshots.
 * - Production audit logs are generated server-side, stored immutably in Cassandra,
 *   retrieved via authenticated REST APIs, and streamed via Socket.IO.
 * - Never store or render passwords, temporary credentials, JWTs, auth headers,
 *   raw GPS coordinates, attendance photos, or private file contents in activity logs.
 */

import { getTodayDateStr } from '../utils/dateTime';

export const ACTIVITY_REFERENCE_TODAY = getTodayDateStr();

export const ACTIVITY_MODULES = [
  'Authentication',
  'Employee Management',
  'Team Management',
  'Task Management',
  'Client Management',
  'Sales Pipeline',
  'Meetings',
  'Content Calendar',
  'Attendance & Leave',
  'Reviews & Reports',
  'Invoices & Finance',
  'Growth Analytics',
  'Settings & Authorization',
];

export const ACTIVITY_TYPES = [
  'Login & Auth',
  'Account & Role',
  'Assignment & Workflow',
  'Approval & Decision',
  'Financial & Billing',
  'Schedule & Content',
  'Security & Access',
];

export const ACTIVITY_OUTCOMES = ['Success', 'Updated', 'Warning', 'Security Alert'];

export const ACTIVITY_ROLES = [
  'Super Admin',
  'Admin',
  'Team Lead',
  'Employee',
  'Client',
  'System',
];

export const OUTCOME_ACCENT_BARS = {
  Success: 'bg-[#5FA878]',
  Updated: 'bg-[#6F96BD]',
  Warning: 'bg-[#E08A3C]',
  'Security Alert': 'bg-[#D95353]',
};

const FORBIDDEN_AUDIT_KEYS = new Set([
  'password',
  'tempPassword',
  'temporaryPassword',
  'token',
  'accessToken',
  'refreshToken',
  'authorization',
  'authorizationHeader',
  'secret',
  'gpsCoordinates',
  'latitude',
  'longitude',
  'photoUrl',
  'attendancePhoto',
  'privateFileUrl',
]);

/**
 * Strips any accidental sensitive keys before rendering audit field diffs or metadata.
 */
export function sanitizeAuditRecord(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const clean = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (!FORBIDDEN_AUDIT_KEYS.has(k)) {
      clean[k] = v;
    }
  });
  return Object.keys(clean).length > 0 ? clean : null;
}

export function formatActivityGroupDate(dateStr, todayStr = ACTIVITY_REFERENCE_TODAY) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const label = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
  return dateStr === todayStr ? `Today · ${label}` : label;
}

export function computeActivitySummary(logs = [], todayStr = ACTIVITY_REFERENCE_TODAY) {
  let todayCount = 0;
  let successfulLogins = 0;
  let systemUpdates = 0;
  let securityAlerts = 0;

  logs.forEach((entry) => {
    if (entry.date === todayStr) todayCount += 1;
    if (entry.module === 'Authentication' && entry.outcome === 'Success') {
      successfulLogins += 1;
    }
    if (entry.outcome === 'Updated') {
      systemUpdates += 1;
    }
    if (entry.outcome === 'Security Alert' || entry.outcome === 'Warning') {
      securityAlerts += 1;
    }
  });

  return {
    todayCount,
    successfulLogins,
    systemUpdates,
    securityAlerts,
  };
}

/**
 * Checks whether the current presentation role can follow a shortcut link to the related module.
 */
export function canNavigateRelatedModule(role, moduleRouteId) {
  if (!moduleRouteId) return false;
  if (role === 'super_admin' || role === 'admin') return true;
  if (role === 'team_lead') {
    return moduleRouteId !== 'invoices-finance';
  }
  if (role === 'employee') {
    return ['dashboard', 'my-tasks', 'task-submissions', 'meetings', 'content-calendar', 'attendance', 'settings'].includes(
      moduleRouteId,
    );
  }
  if (role === 'client') {
    return [
      'dashboard',
      'work-requests',
      'reviews-notes',
      'invoices',
      'content-calendar',
      'growth',
      'meetings',
      'settings',
    ].includes(moduleRouteId);
  }
  return false;
}

export function createMockActivityEntry({
  idSuffix,
  user,
  module,
  moduleRouteId,
  activityType,
  actionDescription,
  relatedEntityId,
  outcome = 'Updated',
  previousValues = null,
  updatedValues = null,
}) {
  const now = new Date();
  const timeLabel = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);
  return {
    id: `ACT-${idSuffix}`,
    userId: user?.id || 'EMP-1001',
    userName: user?.name || 'Aarav Mehta',
    userRole: user?.roleTitle || 'Super Admin',
    module,
    moduleRouteId,
    activityType,
    actionDescription,
    relatedEntityId,
    date: ACTIVITY_REFERENCE_TODAY,
    timeLabel,
    timestampISO: `${ACTIVITY_REFERENCE_TODAY}T23:59:${String(now.getSeconds()).padStart(2, '0')}Z`,
    outcome,
    previousValues,
    updatedValues,
    sessionMeta: {
      clientOrigin: 'Web App · Demo Session Event',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  };
}

export const INITIAL_ACTIVITY_LOGS = [
  {
    id: 'ACT-9016',
    userId: 'EMP-1001',
    userName: 'Aarav Mehta',
    userRole: 'Super Admin',
    module: 'Authentication',
    moduleRouteId: 'dashboard',
    activityType: 'Login & Auth',
    actionDescription: 'Signed in to Super Admin portal session.',
    relatedEntityId: 'SES-20261218-01',
    date: '2026-12-18',
    timeLabel: '04:30 PM',
    timestampISO: '2026-12-18T16:30:00Z',
    outcome: 'Success',
    previousValues: null,
    updatedValues: { sessionState: 'Authenticated (Portal 01)' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Chrome',
      sessionStatus: 'Active (Token managed server-side)',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9015',
    userId: 'EMP-1002',
    userName: 'Kavya Nair',
    userRole: 'Admin',
    module: 'Settings & Authorization',
    moduleRouteId: 'settings',
    activityType: 'Security & Access',
    actionDescription: 'Attempted unauthorized modification of Super Admin account policy (blocked).',
    relatedEntityId: 'EMP-1001',
    date: '2026-12-18',
    timeLabel: '03:55 PM',
    timestampISO: '2026-12-18T15:55:00Z',
    outcome: 'Security Alert',
    previousValues: { accountStatus: 'Active', protectionRule: 'Super Admin / Admin Protected' },
    updatedValues: { actionOutcome: 'Blocked by Backend RBAC Guard' },
    sessionMeta: {
      clientOrigin: 'Web App · macOS Safari',
      policyGuard: 'Section 10 Account Protection Enforced',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9014',
    userId: 'EMP-1015',
    userName: 'Neha Verma',
    userRole: 'Team Lead',
    module: 'Sales Pipeline',
    moduleRouteId: 'sales-pipeline',
    activityType: 'Assignment & Workflow',
    actionDescription: 'Updated lead LD-504 follow-up date and logged discovery call notes.',
    relatedEntityId: 'LD-504',
    date: '2026-12-18',
    timeLabel: '02:40 PM',
    timestampISO: '2026-12-18T14:40:00Z',
    outcome: 'Updated',
    previousValues: { stage: 'Contacted', followUpDate: '2026-12-17' },
    updatedValues: { stage: 'Interested', followUpDate: '2026-12-21' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Edge',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9013',
    userId: 'EMP-1025',
    userName: 'Arjun Kapoor',
    userRole: 'Employee',
    module: 'Task Management',
    moduleRouteId: 'tasks',
    activityType: 'Assignment & Workflow',
    actionDescription: 'Submitted deliverable q1-pipeline-stage-spec.pdf for Team Lead review.',
    relatedEntityId: 'TSK-1046',
    date: '2026-12-18',
    timeLabel: '11:20 AM',
    timestampISO: '2026-12-18T11:20:00Z',
    outcome: 'Success',
    previousValues: { taskStatus: 'In Progress' },
    updatedValues: { taskStatus: 'Submitted', deliverable: 'q1-pipeline-stage-spec.pdf' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9012',
    userId: 'EMP-1022',
    userName: 'Meera Iyer',
    userRole: 'Employee',
    module: 'Attendance & Leave',
    moduleRouteId: 'attendance',
    activityType: 'Login & Auth',
    actionDescription: 'Completed approved remote WFH check-in (geofence & photo verified).',
    relatedEntityId: 'ATT-EMP-1022-1218',
    date: '2026-12-18',
    timeLabel: '09:28 AM',
    timestampISO: '2026-12-18T09:28:00Z',
    outcome: 'Success',
    previousValues: { status: 'Not Checked In' },
    updatedValues: { status: 'WFH', photoRetention: '24-hour auto-expiry scheduled' },
    sessionMeta: {
      clientOrigin: 'Mobile Check-in · Authorized Zone',
      privacyNote: 'Raw coordinates & photo excluded from general logs',
    },
    isMock: true,
  },
  {
    id: 'ACT-9011',
    userId: 'EMP-1001',
    userName: 'Aarav Mehta',
    userRole: 'Super Admin',
    module: 'Invoices & Finance',
    moduleRouteId: 'invoices-finance',
    activityType: 'Financial & Billing',
    actionDescription: 'Prepared draft invoice DRAFT-109 for Northstar Retail Holiday Lookbook Launch.',
    relatedEntityId: 'DRAFT-109',
    date: '2026-12-18',
    timeLabel: '10:15 AM',
    timestampISO: '2026-12-18T10:15:00Z',
    outcome: 'Updated',
    previousValues: null,
    updatedValues: { status: 'Draft', currency: 'INR', totalAmount: '₹1,03,132' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9010',
    userId: 'SYS-AUTH',
    userName: 'Security Monitor',
    userRole: 'System',
    module: 'Authentication',
    moduleRouteId: 'settings',
    activityType: 'Security & Access',
    actionDescription: 'Detected 3 failed login attempts before rate-limit cooldown.',
    relatedEntityId: 'AUTH-RL-409',
    date: '2026-12-17',
    timeLabel: '08:12 PM',
    timestampISO: '2026-12-17T20:12:00Z',
    outcome: 'Security Alert',
    previousValues: { failedAttempts: 0 },
    updatedValues: { failedAttempts: 3, rateLimitAction: 'Temporary 15m lockout applied' },
    sessionMeta: {
      clientOrigin: 'Login Gateway · External IP Masked',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9009',
    userId: 'EMP-1012',
    userName: 'Siddharth Rao',
    userRole: 'Team Lead',
    module: 'Meetings',
    moduleRouteId: 'meetings',
    activityType: 'Schedule & Content',
    actionDescription: 'Rescheduled Verve Onboarding Review from Dec 19 to Dec 21, 02:00 PM.',
    relatedEntityId: 'MTG-804',
    date: '2026-12-17',
    timeLabel: '05:45 PM',
    timestampISO: '2026-12-17T17:45:00Z',
    outcome: 'Updated',
    previousValues: { date: '2026-12-19', time: '03:00 PM', status: 'Scheduled' },
    updatedValues: { date: '2026-12-21', time: '02:00 PM', status: 'Rescheduled' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9008',
    userId: 'EMP-1011',
    userName: 'Riya Kulkarni',
    userRole: 'Team Lead',
    module: 'Content Calendar',
    moduleRouteId: 'content-calendar',
    activityType: 'Schedule & Content',
    actionDescription: 'Moved Northstar Holiday Carousel (CNT-401) to In Review.',
    relatedEntityId: 'CNT-401',
    date: '2026-12-17',
    timeLabel: '04:20 PM',
    timestampISO: '2026-12-17T16:20:00Z',
    outcome: 'Updated',
    previousValues: { status: 'In Progress' },
    updatedValues: { status: 'In Review', linkedTask: 'TSK-1041' },
    sessionMeta: {
      clientOrigin: 'Web App · macOS Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9007',
    userId: 'EMP-1011',
    userName: 'Riya Kulkarni',
    userRole: 'Team Lead',
    module: 'Growth Analytics',
    moduleRouteId: 'growth-analytics',
    activityType: 'Schedule & Content',
    actionDescription: 'Logged Q4 before-and-after Qualified Website Visits benchmark for Northstar Retail.',
    relatedEntityId: 'GRM-101',
    date: '2026-12-17',
    timeLabel: '04:00 PM',
    timestampISO: '2026-12-17T16:00:00Z',
    outcome: 'Success',
    previousValues: { baseline: '18,400 Visits (Oct 2026)' },
    updatedValues: { current: '29,600 Visits (+60.9%)' },
    sessionMeta: {
      clientOrigin: 'Web App · macOS Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9006',
    userId: 'CLI-3',
    userName: 'Harbor Health',
    userRole: 'Client',
    module: 'Reviews & Reports',
    moduleRouteId: 'reviews-reports',
    activityType: 'Approval & Decision',
    actionDescription: 'Requested phrasing revisions on Harbor Health SEO landing page copy (TSK-1045).',
    relatedEntityId: 'TSK-1045',
    date: '2026-12-16',
    timeLabel: '01:10 PM',
    timestampISO: '2026-12-16T13:10:00Z',
    outcome: 'Warning',
    previousValues: { status: 'Client Review' },
    updatedValues: { status: 'Changes Requested', feedbackId: 'FB-601' },
    sessionMeta: {
      clientOrigin: 'Client Portal · Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9005',
    userId: 'EMP-1002',
    userName: 'Kavya Nair',
    userRole: 'Admin',
    module: 'Client Management',
    moduleRouteId: 'clients',
    activityType: 'Approval & Decision',
    actionDescription: 'Approved Google Form onboarding submission and provisioned Apex FinServe record.',
    relatedEntityId: 'CLI-4',
    date: '2026-12-15',
    timeLabel: '03:15 PM',
    timestampISO: '2026-12-15T15:15:00Z',
    outcome: 'Success',
    previousValues: { approvalStatus: 'Pending' },
    updatedValues: { approvalStatus: 'Approved', clientId: 'cli-4' },
    sessionMeta: {
      clientOrigin: 'Web App · macOS Safari',
      credentialNotice: 'Credential email delivery simulated server-side',
    },
    isMock: true,
  },
  {
    id: 'ACT-9004',
    userId: 'EMP-1001',
    userName: 'Aarav Mehta',
    userRole: 'Super Admin',
    module: 'Team Management',
    moduleRouteId: 'teams',
    activityType: 'Account & Role',
    actionDescription: 'Assigned Siddharth Rao as Team Lead for Client Onboarding (team-4).',
    relatedEntityId: 'team-4',
    date: '2026-12-14',
    timeLabel: '11:45 AM',
    timestampISO: '2026-12-14T11:45:00Z',
    outcome: 'Updated',
    previousValues: { teamLeadId: 'Unassigned' },
    updatedValues: { teamLeadId: 'EMP-1012 (Siddharth Rao)' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9003',
    userId: 'EMP-1002',
    userName: 'Kavya Nair',
    userRole: 'Admin',
    module: 'Employee Management',
    moduleRouteId: 'employees',
    activityType: 'Account & Role',
    actionDescription: 'Created employee record EMP-1026 (Sneha Kulkarni, Finance & Admin).',
    relatedEntityId: 'EMP-1026',
    date: '2026-12-12',
    timeLabel: '10:05 AM',
    timestampISO: '2026-12-12T10:05:00Z',
    outcome: 'Success',
    previousValues: null,
    updatedValues: { employeeId: 'EMP-1026', role: 'Employee', department: 'Finance & Admin' },
    sessionMeta: {
      clientOrigin: 'Web App · macOS Safari',
      credentialNotice: 'Temporary login credentials handled exclusively by backend email service',
    },
    isMock: true,
  },
  {
    id: 'ACT-9002',
    userId: 'EMP-1014',
    userName: 'Vikram Joshi',
    userRole: 'Team Lead',
    module: 'Invoices & Finance',
    moduleRouteId: 'invoices-finance',
    activityType: 'Financial & Billing',
    actionDescription: 'Logged mock 50% advance receipt (₹42,500) for Verve Logistics invoice INV-2062.',
    relatedEntityId: 'INV-2062',
    date: '2026-12-12',
    timeLabel: '04:00 PM',
    timestampISO: '2026-12-12T16:00:00Z',
    outcome: 'Success',
    previousValues: { amountPaid: '₹0', status: 'Issued' },
    updatedValues: { amountPaid: '₹42,500', status: 'Partially Paid' },
    sessionMeta: {
      clientOrigin: 'Web App · Windows Chrome',
      auditStore: 'Mock demo event (Cassandra via REST API)',
    },
    isMock: true,
  },
  {
    id: 'ACT-9001',
    userId: 'SYS-ATT',
    userName: 'Attendance Engine',
    userRole: 'System',
    module: 'Attendance & Leave',
    moduleRouteId: 'attendance',
    activityType: 'Security & Access',
    actionDescription: 'Purged expired check-in photos older than 24-hour retention window.',
    relatedEntityId: 'RET-20261211',
    date: '2026-12-11',
    timeLabel: '11:59 PM',
    timestampISO: '2026-12-11T23:59:00Z',
    outcome: 'Success',
    previousValues: { activeSnapshots: 12 },
    updatedValues: { expiredPurged: 12, activeSnapshots: 0 },
    sessionMeta: {
      clientOrigin: 'Scheduled Backend Retention Policy',
      privacyNote: 'Automatic 24h deletion policy compliant',
    },
    isMock: true,
  },
];
