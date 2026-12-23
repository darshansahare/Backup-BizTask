/**
 * Centralized Settings, Role Permissions Overview, Notification Preferences,
 * and 12-category Notification Center mock data (Task 1.15).
 *
 * IMPORTANT SECURITY & INTEGRATION NOTES:
 * - Passwords must never be stored, logged, or validated as accepted without backend confirmation.
 * - Mandatory backend alerts (7:00 PM missing daily report WhatsApp reminder, critical security
 *   events) cannot be disabled by frontend preference toggles.
 * - Real-time notification delivery is structured for Socket.IO + REST API integration.
 */

export const SETTINGS_SECTIONS = [
  { id: 'profile', label: 'My Profile', description: 'Personal details and avatar' },
  {
    id: 'user-access',
    label: 'User & Access',
    description: 'Portal accounts & credentials',
    adminOnly: true,
  },
  {
    id: 'organization',
    label: 'Organization',
    description: 'Authorized business profile',
    adminOnly: true,
  },
  { id: 'security', label: 'Security', description: 'Password policy & active session' },
  {
    id: 'permissions',
    label: 'Permissions',
    description: 'Portal role access overview',
    adminOnly: true,
  },
  { id: 'notifications', label: 'Notifications', description: 'Channel rules & history' },
];

export const INITIAL_ORGANIZATION_SETTINGS = {
  organizationName: 'BizLeap Technologies',
  contactEmail: 'operations@bizleap.in',
  contactPhone: '+91 22 4890 1200',
  website: 'https://bizleap.in',
  address: 'Lower Parel, Mumbai, Maharashtra, India',
};


/**
 * Notification preference categories respecting mandatory backend reminder & security policies.
 */
export const INITIAL_NOTIFICATION_PREFERENCES = [
  {
    id: 'pref-tasks',
    label: 'Task Assignments & Review Updates',
    description: 'New task assignments, submissions, and review outcomes.',
    inApp: true,
    email: true,
    whatsapp: false,
    mandatory: false,
  },
  {
    id: 'pref-deadlines',
    label: 'Upcoming & Overdue Deadlines',
    description: 'Tasks and active client projects approaching due dates.',
    inApp: true,
    email: true,
    whatsapp: false,
    mandatory: false,
  },
  {
    id: 'pref-clients',
    label: 'Client Onboarding & Feedback',
    description: 'Google Form onboarding submissions and client approval feedback.',
    inApp: true,
    email: true,
    whatsapp: false,
    mandatory: false,
  },
  {
    id: 'pref-meetings-content',
    label: 'Meetings & Content Calendar',
    description: 'Scheduled session reminders and publishing calendar updates.',
    inApp: true,
    email: false,
    whatsapp: false,
    mandatory: false,
  },
  {
    id: 'pref-leave-finance',
    label: 'Leave/WFH Requests & Invoices',
    description: 'Attendance approvals, invoice issuances, and overdue payment alerts.',
    inApp: true,
    email: true,
    whatsapp: false,
    mandatory: false,
  },
  {
    id: 'pref-daily-report',
    label: 'Daily Work Report 7:00 PM Reminder',
    description:
      'Documented policy: missing employee daily work reports trigger a WhatsApp reminder at 7:00 PM.',
    inApp: true,
    email: true,
    whatsapp: true,
    mandatory: true,
    policyNote: 'Mandatory backend policy (cannot be disabled)',
  },
  {
    id: 'pref-security',
    label: 'Critical Security & Account Protection Alerts',
    description:
      'Failed login lockouts, RBAC denials, and protected Super Admin/Admin account events.',
    inApp: true,
    email: true,
    whatsapp: false,
    mandatory: true,
    policyNote: 'Mandatory security policy (cannot be disabled)',
  },
];

/**
 * 12-category unified notification records connected to existing modules & prepared for Socket.IO.
 */
export const ENHANCED_MOCK_NOTIFICATIONS = [
  {
    id: 'notif-101',
    category: 'Task Assignment',
    title: 'New high-priority task assigned',
    detail: 'TSK-1044 ("Follow up on overdue invoice #BT-2041") assigned to Finance & Admin.',
    time: '5m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'tasks',
    relatedRecordId: 'TSK-1044',
    iconName: 'tasks',
  },
  {
    id: 'notif-102',
    category: 'Client Onboarding',
    title: 'Client onboarding awaiting review',
    detail: 'New Google Form submission synced for approval in Client Management.',
    time: '8m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'clients',
    relatedRecordId: 'ONB-301',
    iconName: 'clients',
  },
  {
    id: 'notif-103',
    category: 'Task Submission',
    title: 'Task deliverable submitted for review',
    detail: 'Arjun Kapoor submitted q1-pipeline-stage-spec.pdf on TSK-1046.',
    time: '25m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'reviews-reports',
    relatedRecordId: 'TSK-1046',
    iconName: 'reviews-reports',
  },
  {
    id: 'notif-104',
    category: 'Meetings',
    title: 'Upcoming client sign-off at 03:00 PM',
    detail: 'Northstar Q4 Campaign Sign-off (MTG-801) scheduled for Today.',
    time: '42m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'meetings',
    relatedRecordId: 'MTG-801',
    iconName: 'meetings',
  },
  {
    id: 'notif-105',
    category: 'Security Event',
    title: 'Protected account modification blocked',
    detail: 'Attempt to alter Super Admin account policy blocked by RBAC rule (ACT-9015).',
    time: '55m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'activity-logs',
    relatedRecordId: 'ACT-9015',
    iconName: 'settings',
  },
  {
    id: 'notif-106',
    category: 'Overdue Invoice',
    title: 'Overdue invoice balance alert',
    detail: 'INV-2041 (₹1,45,000 · Northstar Retail) is past Nov 15 due date.',
    time: '1h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'invoices-finance',
    relatedRecordId: 'INV-2041',
    iconName: 'invoices-finance',
  },
  {
    id: 'notif-107',
    category: 'Leave & WFH',
    title: 'Pending WFH & Leave requests (3)',
    detail: 'Arjun Kapoor requested WFH for Dec 18 (REQ-901) awaiting review.',
    time: '2h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'attendance',
    relatedRecordId: 'REQ-901',
    iconName: 'attendance',
  },
  {
    id: 'notif-108',
    category: 'Attendance Alert',
    title: 'Shift check-in pending',
    detail: '1 active employee has not checked in yet prior to cutoff window.',
    time: '3h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'attendance',
    relatedRecordId: 'EMP-1025',
    iconName: 'attendance',
  },
  {
    id: 'notif-109',
    category: 'Content Calendar',
    title: 'Scheduled Reel publishing tonight',
    detail: 'Verve Logistics Packaging & Dispatch Reel (CNT-402) queued for 07:30 PM.',
    time: '4h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'content-calendar',
    relatedRecordId: 'CNT-402',
    iconName: 'content-calendar',
  },
  {
    id: 'notif-110',
    category: 'Deadlines',
    title: 'Overdue internal review task',
    detail: 'TSK-1042 (Verve Logistics onboarding check) passed Dec 16 due date.',
    time: 'Yesterday · 06:00 PM',
    date: '2026-12-17',
    unread: false,
    moduleRouteId: 'tasks',
    relatedRecordId: 'TSK-1042',
    iconName: 'tasks',
  },
  {
    id: 'notif-111',
    category: 'Daily Report Reminder',
    title: '7:00 PM WhatsApp report reminder policy active',
    detail: 'Mandatory backend scheduler checks pending daily reports at 7:00 PM IST.',
    time: 'Yesterday · 07:00 PM',
    date: '2026-12-17',
    unread: false,
    moduleRouteId: 'reviews-reports',
    relatedRecordId: 'DR-POLICY',
    iconName: 'reviews-reports',
  },
  {
    id: 'notif-112',
    category: 'Client Feedback',
    title: 'Client requested copy revisions',
    detail: 'Harbor Health recorded Changes Requested on TSK-1045 (FB-601).',
    time: 'Dec 16, 2026',
    date: '2026-12-16',
    unread: false,
    moduleRouteId: 'reviews-reports',
    relatedRecordId: 'FB-601',
    iconName: 'clients',
  },
];

/**
 * Admin-scoped initial notifications (Kavya Nair · Portal 02 Admin), tracked independently
 * from Super Admin's read/unread inbox state while pointing to shared operational records.
 */
export const MOCK_ADMIN_NOTIFICATIONS = [
  {
    id: 'adm-notif-201',
    category: 'Overdue Invoice',
    title: 'Follow up required on overdue invoice #BT-2041',
    detail: 'INV-2041 (₹1,45,000 · Northstar Retail) has overdue balance awaiting follow-up.',
    time: '10m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'invoices-finance',
    relatedRecordId: 'INV-2041',
    iconName: 'invoices-finance',
  },
  {
    id: 'adm-notif-202',
    category: 'Client Onboarding',
    title: '2 Google Form onboarding requests pending approval',
    detail: 'Lumen Wellness Studio (ONB-301) and Kinetix Manufacturing awaiting Admin review.',
    time: '22m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'clients',
    relatedRecordId: 'ONB-301',
    iconName: 'clients',
  },
  {
    id: 'adm-notif-203',
    category: 'Leave & WFH',
    title: 'Leave & WFH approvals awaiting action',
    detail: 'Arjun Kapoor requested WFH for Dec 18 (REQ-901) in Attendance & Leave.',
    time: '45m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'attendance',
    relatedRecordId: 'REQ-901',
    iconName: 'attendance',
  },
  {
    id: 'adm-notif-204',
    category: 'Task Submission',
    title: 'Deliverable submitted for review',
    detail: 'q1-pipeline-stage-spec.pdf uploaded on TSK-1046 in Reviews & Reports.',
    time: '1h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'reviews-reports',
    relatedRecordId: 'TSK-1046',
    iconName: 'reviews-reports',
  },
  {
    id: 'adm-notif-205',
    category: 'Meetings',
    title: 'Client sign-off meeting scheduled at 03:00 PM',
    detail: 'Northstar Q4 Campaign Sign-off (MTG-801) is on Today’s schedule.',
    time: '2h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'meetings',
    relatedRecordId: 'MTG-801',
    iconName: 'meetings',
  },
];

/**
 * Team Lead scoped initial notifications (Riya Kulkarni · Portal 03 Team Lead).
 * Points strictly to authorized Team Lead routes only.
 */
export const MOCK_TEAM_LEAD_NOTIFICATIONS = [
  {
    id: 'tl-notif-301',
    category: 'Task Submission',
    title: 'Deliverable submitted for your review',
    detail: 'Karan Nair submitted festive-carousel-variants.zip on TSK-1051 (Brand Studio).',
    time: '15m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'reviews-reports',
    relatedRecordId: 'TSK-1051',
    iconName: 'reviews-reports',
  },
  {
    id: 'tl-notif-302',
    category: 'Pending Review',
    title: 'Revised submission awaiting internal review',
    detail: 'TSK-1056 (v2 banner resize pack) resubmitted by Karan Nair.',
    time: '22m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'reviews-reports',
    relatedRecordId: 'TSK-1056',
    iconName: 'reviews-reports',
  },
  {
    id: 'tl-notif-303',
    category: 'Task Assignment',
    title: 'New project task awaits team delegation',
    detail: 'TSK-1048 ("Prepare Holiday Lookbook shot-list & storyboard") assigned to Brand Studio.',
    time: '35m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'tasks',
    relatedRecordId: 'TSK-1048',
    iconName: 'tasks',
  },
  {
    id: 'tl-notif-304',
    category: 'Upcoming Deadline',
    title: 'Personal task due today: TSK-1053',
    detail: 'Finalize January brand photography moodboard (Northstar Retail) due Dec 18.',
    time: '50m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'my-tasks',
    relatedRecordId: 'TSK-1053',
    iconName: 'tasks',
  },
  {
    id: 'tl-notif-305',
    category: 'Overdue Task',
    title: 'Overdue revision task: TSK-1054',
    detail: 'Revise December Creative Studio SOP deck passed Dec 16 due date.',
    time: '1h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'my-tasks',
    relatedRecordId: 'TSK-1054',
    iconName: 'tasks',
  },
  {
    id: 'tl-notif-306',
    category: 'Meetings',
    title: 'Northstar Q4 Campaign Sign-off at 03:00 PM',
    detail: 'Client review call with Northstar Retail today (MTG-801).',
    time: '1h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'meetings',
    relatedRecordId: 'MTG-801',
    iconName: 'meetings',
  },
  {
    id: 'tl-notif-307',
    category: 'Client Feedback',
    title: 'Client approved Q4 launch social templates',
    detail: 'Northstar Retail signed off on TSK-1031 (FB-603).',
    time: '3h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'clients',
    relatedRecordId: 'cli-1',
    iconName: 'clients',
  },
  {
    id: 'tl-notif-308',
    category: 'Content Calendar',
    title: 'Holiday Lookbook reel schedule updated',
    detail: 'Northstar Retail Instagram post scheduled in Content Calendar.',
    time: '4h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'content-calendar',
    relatedRecordId: 'CNT-401',
    iconName: 'content-calendar',
  },
  {
    id: 'tl-notif-309',
    category: 'Attendance Alert',
    title: 'Brand Studio attendance synced for today',
    detail: 'All active Brand Studio team members checked in on Dec 18.',
    time: '5h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'attendance',
    relatedRecordId: 'team-1',
    iconName: 'attendance',
  },
  {
    id: 'tl-notif-310',
    category: 'Daily Report Reminder',
    title: 'Brand Studio daily work report check at 7:00 PM',
    detail: 'Automatic WhatsApp reminder queued for pending team reports.',
    time: 'Yesterday · 07:00 PM',
    date: '2026-12-17',
    unread: false,
    moduleRouteId: 'daily-reports',
    relatedRecordId: 'DR-TEAM-1',
    iconName: 'reviews-reports',
  },
];

/**
 * Employee scoped initial notifications (Karan Nair · Portal 04 Employee).
 * Points strictly to authorized Employee routes only.
 */
export const MOCK_EMPLOYEE_NOTIFICATIONS = [
  {
    id: 'emp-notif-401',
    category: 'Changes Requested',
    title: 'Revision requested on TSK-1057',
    detail: 'Riya Kulkarni requested 5mm bleed guides and contrast updates on January window posters.',
    time: '20m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'task-submissions',
    relatedRecordId: 'TSK-1057',
    iconName: 'reviews-reports',
  },
  {
    id: 'emp-notif-402',
    category: 'Task Assignment',
    title: 'New task assigned: TSK-1059',
    detail: 'Riya Kulkarni assigned "Create Q1 brand guideline refresh slides" (Due Dec 22).',
    time: '45m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'my-tasks',
    relatedRecordId: 'TSK-1059',
    iconName: 'tasks',
  },
  {
    id: 'emp-notif-403',
    category: 'Meetings',
    title: 'Northstar Q4 Campaign Sign-off at 03:00 PM',
    detail: 'Client review call scheduled today (MTG-801).',
    time: '1h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'meetings',
    relatedRecordId: 'MTG-801',
    iconName: 'meetings',
  },
  {
    id: 'emp-notif-404',
    category: 'Daily Report Reminder',
    title: 'Submit Daily Work Report prior to checkout',
    detail: 'Daily work report is required before completing manual shift checkout.',
    time: '2h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'daily-reports',
    relatedRecordId: 'DR-EMP-1021',
    iconName: 'reviews-reports',
  },
  {
    id: 'emp-notif-405',
    category: 'Upcoming Deadline',
    title: 'Deadline tomorrow: TSK-1058',
    detail: 'Export Holiday Lookbook social reel cover frames is due Dec 19.',
    time: '3h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'my-tasks',
    relatedRecordId: 'TSK-1058',
    iconName: 'tasks',
  },
  {
    id: 'emp-notif-406',
    category: 'Task Approved',
    title: 'Deliverable approved: TSK-1040',
    detail: 'Riya Kulkarni approved Dec Week 3 campaign QA checklist.',
    time: 'Yesterday · 03:15 PM',
    date: '2026-12-16',
    unread: false,
    moduleRouteId: 'task-submissions',
    relatedRecordId: 'TSK-1040',
    iconName: 'reviews-reports',
  },
  {
    id: 'emp-notif-407',
    category: 'Leave & WFH',
    title: 'Leave request REQ-902 pending review',
    detail: 'Your Dec 22–23 Leave request is awaiting Team Lead / Admin approval.',
    time: 'Yesterday · 05:00 PM',
    date: '2026-12-17',
    unread: false,
    moduleRouteId: 'attendance',
    targetOptions: { attendanceTab: 'leave-wfh' },
    relatedRecordId: 'REQ-902',
    iconName: 'attendance',
  },
];

/**
 * Client scoped initial notifications (Northstar Retail · Portal 05 Client).
 * Points strictly to authorized Client routes only.
 */
export const MOCK_CLIENT_NOTIFICATIONS = [
  {
    id: 'cli-notif-501',
    category: 'Client Review',
    title: 'Deliverable awaiting your approval: TSK-1041',
    detail: 'December Content Calendar creatives (december-creatives-pack.zip) is ready for your sign-off.',
    time: '12m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'reviews-notes',
    relatedRecordId: 'TSK-1041',
    iconName: 'reviews-reports',
  },
  {
    id: 'cli-notif-502',
    category: 'Meetings',
    title: 'Northstar Q4 Campaign Sign-off at 03:00 PM',
    detail: 'Scheduled review call today with Brand Studio (MTG-801).',
    time: '30m ago',
    date: '2026-12-18',
    unread: true,
    moduleRouteId: 'meetings',
    relatedRecordId: 'MTG-801',
    iconName: 'meetings',
  },
  {
    id: 'cli-notif-503',
    category: 'Invoices & Payment',
    title: 'Invoice INV-2058 issued (Due Dec 20)',
    detail: 'December retainer invoice for Q4 Brand Campaign Rollout is ready to view.',
    time: '2h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'invoices',
    relatedRecordId: 'INV-2058',
    iconName: 'invoices-finance',
  },
  {
    id: 'cli-notif-504',
    category: 'Work Request',
    title: 'Work request WR-101 received',
    detail: 'New Year Flash Sale Banner Kit is in Admin approval queue.',
    time: '3h ago',
    date: '2026-12-18',
    unread: false,
    moduleRouteId: 'work-requests',
    relatedRecordId: 'WR-101',
    iconName: 'tasks',
  },
  {
    id: 'cli-notif-505',
    category: 'Project Update',
    title: 'Q4 Brand Campaign Rollout progress updated',
    detail: 'Brand Studio completed campaign QA checklist (TSK-1040).',
    time: 'Yesterday · 04:00 PM',
    date: '2026-12-17',
    unread: false,
    moduleRouteId: 'dashboard',
    relatedRecordId: 'prj-1',
    iconName: 'dashboard',
  },
  {
    id: 'cli-notif-506',
    category: 'Content Calendar',
    title: 'Holiday Lookbook reel scheduled for Dec 19',
    detail: 'Instagram Reel queued in your Content Calendar.',
    time: 'Yesterday · 06:00 PM',
    date: '2026-12-17',
    unread: false,
    moduleRouteId: 'content-calendar',
    relatedRecordId: 'CNT-401',
    iconName: 'content-calendar',
  },
];

export const ROLE_PERMISSIONS_OVERVIEW = [
  {
    role: 'Super Admin',
    badgeLabel: 'Super Admin',
    summary: 'Full operational access across all business, finance, HR, analytics, and audit modules.',
    protectionRule: 'Protected account — Admin cannot modify, deactivate, or delete Super Admin.',
    capabilities: [
      'Create, assign, review, and manage tasks across departments',
      'Manage Employee, Team, Client onboarding, Sales Pipeline & Meetings',
      'Access Attendance & Leave approvals, Reports, Invoices & Growth Analytics',
      'Read-only access to immutable Activity Logs & Organization Settings',
    ],
  },
  {
    role: 'Admin',
    badgeLabel: 'Admin',
    summary: 'Equal operational access with Super Admin across all management portals.',
    protectionRule: 'Protected account — Super Admin cannot modify, deactivate, or delete Admin.',
    capabilities: [
      'Full operational parity across Tasks, Employees, Teams, Clients & Finance',
      'Approve client onboarding requests synced from Google Forms',
      'Review daily reports, export ExcelJS / PDFKit summaries & inspect Activity Logs',
      'Cannot modify, deactivate, or delete Super Admin or fellow Admin accounts',
    ],
  },
  {
    role: 'Team Lead',
    badgeLabel: 'Team Lead',
    summary: 'Department & team-scoped task assignment, internal reviews, and attendance visibility.',
    protectionRule: 'Scoped to assigned teams and direct team members.',
    capabilities: [
      'Assign department tasks to team employees and conduct internal deliverable reviews',
      'Manage team schedules, meetings, and shared Content Calendar records',
      'Review team attendance, daily work reports & scoped Client Growth metrics',
      'No access to company-wide Invoices & Finance or Settings administration',
    ],
  },
  {
    role: 'Employee',
    badgeLabel: 'Employee',
    summary: 'Execution-focused access for assigned tasks, check-in/out, and daily work reports.',
    protectionRule: 'Self-scoped operational records only.',
    capabilities: [
      'View & submit deliverables for assigned tasks and respond to revision requests',
      'Perform check-in (photo + GPS) and submit mandatory daily work report before checkout',
      'Request Leave / WFH, attend scheduled meetings, and view Content Calendar (read-only)',
      'No access to Sales Pipeline, Client Onboarding, Invoices, or Activity Logs',
    ],
  },
  {
    role: 'Client',
    badgeLabel: 'Client',
    summary: 'Tenant-isolated view of own projects, approvals, invoices, content calendar, and growth.',
    protectionRule: 'Backend isolates all data strictly to authenticated client account.',
    capabilities: [
      'Review and approve/request changes on deliverables marked for Client Review',
      'View and download own issued invoices & payment history',
      'View own Content Calendar schedule (read-only; internal notes hidden)',
      'View own before-and-after Client Growth metrics without internal employee data',
    ],
  },
];

export function validateProfileSettingsForm(form) {
  const errors = {};
  const name = (form.name || '').trim();
  const email = (form.email || '').trim();
  const phone = (form.phone || '').trim();

  if (!name) errors.name = 'Full name is required.';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!emailRegex.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const digits = phone.replace(/[\s\-()+]/g, '');
  if (!phone) {
    errors.phone = 'Contact number is required.';
  } else if (!/^\d{10,15}$/.test(digits)) {
    errors.phone = 'Enter a valid 10–15 digit contact number.';
  }

  return errors;
}

export function validateOrganizationForm(form) {
  const errors = {};
  if (!(form.organizationName || '').trim()) {
    errors.organizationName = 'Organization name is required.';
  }
  const email = (form.contactEmail || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.contactEmail = 'Enter a valid business contact email.';
  }
  const digits = (form.contactPhone || '').replace(/[\s\-()+]/g, '');
  if (!/^\d{10,15}$/.test(digits)) {
    errors.contactPhone = 'Enter a valid 10–15 digit business phone number.';
  }
  const website = (form.website || '').trim();
  if (website) {
    try {
      const parsed = new URL(website);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errors.website = 'Website URL must use http:// or https://.';
      }
    } catch {
      errors.website = 'Enter a valid website URL (e.g., https://bizleap.in).';
    }
  }
  return errors;
}

export function validateChangePasswordForm(form) {
  const errors = {};
  const current = form.currentPassword || '';
  const next = form.newPassword || '';
  const confirm = form.confirmPassword || '';

  if (!current) errors.currentPassword = 'Enter your current password.';
  if (!next) {
    errors.newPassword = 'Enter a new password.';
  } else if (next.length < 8) {
    errors.newPassword = 'New password must be at least 8 characters.';
  } else if (!/[A-Z]/.test(next) || !/[a-z]/.test(next) || !/\d/.test(next)) {
    errors.newPassword = 'Include uppercase, lowercase, and at least one number.';
  } else if (next === current) {
    errors.newPassword = 'New password must differ from current password.';
  }

  if (!confirm) {
    errors.confirmPassword = 'Confirm your new password.';
  } else if (confirm !== next) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
