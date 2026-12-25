/**
 * Centralized Meetings Management mock data & validation/schedule helpers.
 * Connected with shared `employees`, `teams`, `clients`, and `projects` records
 * and consumed by both `MeetingsPage` and `SuperAdminDashboard`.
 *
 * Prepared for future REST API + Socket.IO reminder/invitation delivery.
 * Do not claim to send real calendar invites or notifications in frontend mock mode.
 */

export const MEETING_TYPES = ['Internal', 'Employee', 'Client'];
import { getTodayDateStr, isPastDate, isPastDateTime, isValidDateStr } from '../utils/dateTime';

export const MEETING_STATUSES = ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'];
export const MEETING_MODES = ['Online', 'In-person'];
export const REMINDER_OPTIONS = [
  '15 minutes before',
  '30 minutes before',
  '1 hour before',
  '1 day before',
  'No reminder',
];

export const MEETINGS_REFERENCE_TODAY = getTodayDateStr();

/**
 * Subtle color tokens to visually differentiate Internal, Employee, and Client meetings.
 */
export const MEETING_TYPE_META = {
  Internal: {
    label: 'Internal',
    dotClass: 'bg-[#C9B896]',
    barClass: 'bg-[#C9B896]',
    pillClass: 'bg-[#E7DDC5]/90 text-[#3F3522]',
    calendarPillClass: 'bg-[#E7DDC5] text-[#292929] border-[#D7CCB1]',
  },
  Employee: {
    label: 'Employee',
    dotClass: 'bg-[#9E82B3]',
    barClass: 'bg-[#B49BC4]',
    pillClass: 'bg-[#E5D9E9] text-[#3C2847]',
    calendarPillClass: 'bg-[#E5D9E9] text-[#292929] border-[#D5C5DB]',
  },
  Client: {
    label: 'Client',
    dotClass: 'bg-[#6F96BD]',
    barClass: 'bg-[#8CB0D4]',
    pillClass: 'bg-[#CBD9E6]/90 text-[#1F3448]',
    calendarPillClass: 'bg-[#CBD9E6] text-[#292929] border-[#B8C9DA]',
  },
};

export function timeToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return null;
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export function calculateDurationMinutes(startTime, endTime) {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (start === null || end === null || end <= start) return 0;
  return end - start;
}

export function formatDuration(startTime, endTime) {
  const mins = calculateDurationMinutes(startTime, endTime);
  if (mins <= 0) return '—';
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0 && rem > 0) return `${hrs}h ${rem}m`;
  if (hrs > 0) return `${hrs} hr${hrs > 1 ? 's' : ''}`;
  return `${rem} min`;
}

export function formatTime12h(timeStr) {
  const mins = timeToMinutes(timeStr);
  if (mins === null) return timeStr || '—';
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatMeetingDateShort(dateStr, todayStr = MEETINGS_REFERENCE_TODAY) {
  if (!dateStr) return '—';
  if (dateStr === todayStr) {
    return `Today · ${formatCalendarDate(dateStr, false)}`;
  }
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const tomorrow = new Date(Date.UTC(ty, tm - 1, td + 1)).toISOString().slice(0, 10);
  if (dateStr === tomorrow) {
    return `Tomorrow · ${formatCalendarDate(dateStr, false)}`;
  }
  return formatCalendarDate(dateStr, true);
}

export function formatCalendarDate(dateStr, withWeekday = true) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (withWeekday) {
    const weekday = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    }).format(dt);
    const monthDay = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    }).format(dt);
    return `${weekday} · ${monthDay}`;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatFullDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function isValidMeetingUrl(url) {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isMeetingEligibleToJoin(meeting) {
  if (!meeting) return false;
  return (
    meeting.mode === 'Online' &&
    isValidMeetingUrl(meeting.meetingLink) &&
    (meeting.status === 'Scheduled' || meeting.status === 'Rescheduled')
  );
}

/**
 * Finds active (Scheduled / Rescheduled) meetings on the same date whose time interval overlaps
 * and shares at least one participant ID. Used to surface non-blocking conflict warnings.
 */
export function findOverlappingMeetings(meetings, candidate, editingId = null, employees = []) {
  const candStart = timeToMinutes(candidate.date ? candidate.startTime : '');
  const candEnd = timeToMinutes(candidate.date ? candidate.endTime : '');
  const participantSet = new Set(candidate.participantIds || []);

  if (!candidate.date || candStart === null || candEnd === null || candEnd <= candStart) {
    return [];
  }
  if (participantSet.size === 0) return [];

  const empNameById = new Map(employees.map((e) => [e.id, e.fullName]));

  return meetings
    .filter((mtg) => {
      if (mtg.id === editingId) return false;
      if (mtg.date !== candidate.date) return false;
      if (mtg.status !== 'Scheduled' && mtg.status !== 'Rescheduled') return false;

      const mStart = timeToMinutes(mtg.startTime);
      const mEnd = timeToMinutes(mtg.endTime);
      if (mStart === null || mEnd === null) return false;

      const timesOverlap = candStart < mEnd && mStart < candEnd;
      if (!timesOverlap) return false;

      return (mtg.participantIds || []).some((id) => participantSet.has(id));
    })
    .map((mtg) => {
      const conflictingNames = (mtg.participantIds || [])
        .filter((id) => participantSet.has(id))
        .map((id) => empNameById.get(id) || id);
      return {
        meetingId: mtg.id,
        title: mtg.title,
        timeRange: `${formatTime12h(mtg.startTime)} – ${formatTime12h(mtg.endTime)}`,
        conflictingNames,
      };
    });
}

export const MAX_MEETING_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_MEETING_ATTACHMENTS = 10;
export const ALLOWED_MEETING_ATTACHMENT_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
];
export const MEETING_ATTACHMENT_ACCEPT = ALLOWED_MEETING_ATTACHMENT_EXTENSIONS.join(',');

export function formatAttachmentSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getAttachmentExtension(fileName = '') {
  const idx = String(fileName).lastIndexOf('.');
  return idx >= 0 ? String(fileName).slice(idx).toLowerCase() : '';
}

export function validateMeetingAttachmentFile(file) {
  if (!file) return 'Invalid file.';
  const ext = getAttachmentExtension(file.name);
  if (!ALLOWED_MEETING_ATTACHMENT_EXTENSIONS.includes(ext)) {
    return `"${file.name}" is not a supported file type. Allowed: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, PNG, JPG, JPEG.`;
  }
  if (!file.size || file.size <= 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_MEETING_ATTACHMENT_BYTES) {
    return `"${file.name}" exceeds the 10 MB maximum file size limit.`;
  }
  return null;
}

export function validateMeetingForm(form, options = {}) {
  const { drawerMode = 'create', originalMeeting = null, hasAttachments = false } = options;
  const errors = {};
  const title = (form.title || '').trim();
  const agenda = (form.agenda || '').trim();
  const mode = form.mode;
  const link = (form.meetingLink || '').trim();
  const location = (form.location || '').trim();

  if (!title) errors.title = 'Meeting title is required.';
  if (!MEETING_TYPES.includes(form.type)) errors.type = 'Select a meeting type.';
  if (!agenda && !hasAttachments) {
    errors.agenda = 'Add an agenda/description or attach at least one file.';
  }
  if (!form.date) {
    errors.date = 'Meeting date is required.';
  } else if (!isValidDateStr(form.date)) {
    errors.date = 'The selected date is invalid.';
  } else {
    const scheduleChanged =
      drawerMode === 'create' ||
      drawerMode === 'reschedule' ||
      !originalMeeting ||
      originalMeeting.date !== form.date ||
      originalMeeting.startTime !== form.startTime;
    if (scheduleChanged && isPastDate(form.date)) {
      errors.date =
        drawerMode === 'reschedule'
          ? 'Meetings cannot be rescheduled to a past date.'
          : 'Past dates cannot be selected for new meetings.';
    }
  }
  if (!form.startTime) errors.startTime = 'Start time is required.';
  if (!form.endTime) errors.endTime = 'End time is required.';

  if (!errors.date && form.date && form.startTime) {
    const scheduleChanged =
      drawerMode === 'create' ||
      drawerMode === 'reschedule' ||
      !originalMeeting ||
      originalMeeting.date !== form.date ||
      originalMeeting.startTime !== form.startTime;
    if (scheduleChanged && isPastDateTime(form.date, form.startTime)) {
      errors.startTime = 'The meeting start time must be later than the current time.';
    }
  }

  const startMins = timeToMinutes(form.startTime);
  const endMins = timeToMinutes(form.endTime);
  if (form.startTime && form.endTime && startMins !== null && endMins !== null) {
    if (endMins <= startMins) {
      errors.endTime = 'End time must be later than start time.';
    } else if (endMins - startMins < 15) {
      errors.endTime = 'Meeting duration should be at least 15 minutes.';
    }
  }

  const participants = form.participantIds || [];
  if (participants.length === 0) {
    errors.participantIds = 'Select at least one participant.';
  } else if (new Set(participants).size !== participants.length) {
    errors.participantIds = 'Duplicate participants are not allowed.';
  }

  if (mode === 'Online') {
    if (!link) {
      errors.meetingLink = 'Meeting URL is required for online meetings.';
    } else if (!isValidMeetingUrl(link)) {
      errors.meetingLink = 'Enter a valid http:// or https:// meeting URL.';
    }
  } else if (mode === 'In-person') {
    if (!location) {
      errors.location = 'Physical room or address is required for in-person meetings.';
    }
  }

  if (form.type === 'Client' && !form.clientId) {
    errors.clientId = 'Select the associated client for client meetings.';
  }

  return errors;
}

export function computeMeetingMetrics(meetings, todayStr = MEETINGS_REFERENCE_TODAY) {
  let todayCount = 0;
  let upcomingCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;

  meetings.forEach((m) => {
    if (m.status === 'Completed' && m.date <= todayStr) {
      completedCount += 1;
    } else if (m.status === 'Cancelled') {
      cancelledCount += 1;
    }

    const isActive = m.status === 'Scheduled' || m.status === 'Rescheduled';
    if (m.date === todayStr && m.status !== 'Cancelled') {
      todayCount += 1;
    }
    if (isActive && m.date > todayStr) {
      upcomingCount += 1;
    }
  });

  return {
    todayCount,
    upcomingCount,
    completedCount,
    cancelledCount,
  };
}

/**
 * Derives live dashboard Upcoming Meetings list from shared meetings state.
 */
export function getDashboardUpcomingMeetings(meetings, todayStr = MEETINGS_REFERENCE_TODAY) {
  return [...meetings]
    .filter(
      (m) =>
        (m.status === 'Scheduled' || m.status === 'Rescheduled') &&
        m.date >= todayStr,
    )
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.startTime || '').localeCompare(b.startTime || '');
    })
    .slice(0, 4);
}

export function getParticipantDisplayList(meeting, employees = []) {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const employeeParticipants = (meeting.participantIds || []).map((id) => {
    const emp = empMap.get(id);
    if (emp) {
      return {
        id: emp.id,
        name: emp.fullName,
        initials: emp.initials,
        avatarUrl: emp.avatarUrl,
        subtitle: `${emp.designation} · ${emp.department}`,
        isExternal: false,
      };
    }
    return {
      id,
      name: id,
      initials: 'EX',
      avatarUrl: null,
      subtitle: 'Team Member',
      isExternal: false,
    };
  });

  const externalGuests = (meeting.externalParticipants || []).map((guest, idx) => ({
    id: `ext-${idx}-${guest.name}`,
    name: guest.name,
    initials: guest.name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join(''),
    avatarUrl: null,
    subtitle: guest.role || 'Client Representative',
    isExternal: true,
  }));

  return [...employeeParticipants, ...externalGuests];
}

export const INITIAL_MEETINGS = [
  {
    id: 'MTG-801',
    title: 'Northstar Q4 Campaign Sign-off',
    type: 'Client',
    agenda:
      'Review final holiday social creatives, approve paid ad budget allocation, and align launch dates.',
    date: '2026-12-18',
    startTime: '15:00',
    endTime: '16:00',
    status: 'Scheduled',
    mode: 'Online',
    meetingLink: 'https://meet.google.com/biz-nsr-q4sign',
    location: '',
    organizerId: 'EMP-1001',
    organizerName: 'Aarav Mehta',
    teamId: 'team-1',
    teamName: 'Brand Studio',
    clientId: 'cli-1',
    clientName: 'Northstar Retail',
    projectId: 'prj-1',
    projectName: 'Q4 Brand Campaign Rollout',
    participantIds: ['EMP-1001', 'EMP-1011', 'EMP-1021'],
    externalParticipants: [{ name: 'Nikhil Malhotra', role: 'VP Marketing · Northstar Retail' }],
    reminder: '30 minutes before',
    notes:
      'Creative deck v3 uploaded in Task TSK-201. Focus sign-off on hero banner variations and carousel copy.',
    actionItems: [
      { id: 'act-1', text: 'Publish approved hero creatives after client confirmation', done: false },
      { id: 'act-2', text: 'Confirm Q4 media spend split by region', done: true },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 17, 2026 · 04:15 PM', text: 'Meeting scheduled by Aarav Mehta (Reminder: 30m before).' },
      { timestamp: 'Dec 18, 2026 · 09:30 AM', text: 'Agenda updated with Creative Deck v3 reference.' },
    ],
  },
  {
    id: 'MTG-802',
    title: '1:1 Delivery & Workload Check-in',
    type: 'Employee',
    agenda:
      'Review current December sprint capacity, unblock design revisions, and align leave handoff coverage.',
    date: '2026-12-18',
    startTime: '11:30',
    endTime: '12:00',
    status: 'Scheduled',
    mode: 'In-person',
    meetingLink: '',
    location: 'Mumbai HQ · Boardroom B (4th Floor)',
    organizerId: 'EMP-1011',
    organizerName: 'Riya Kulkarni',
    teamId: 'team-1',
    teamName: 'Brand Studio',
    clientId: null,
    clientName: '',
    projectId: null,
    projectName: '',
    participantIds: ['EMP-1001', 'EMP-1011', 'EMP-1021'],
    externalParticipants: [],
    reminder: '15 minutes before',
    notes: 'Check backup designer allocation for Dec 22 half-day coverage.',
    actionItems: [
      { id: 'act-3', text: 'Rebalance January lookbook wireframes across Brand Studio', done: false },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 16, 2026 · 02:10 PM', text: '1:1 scheduled by Riya Kulkarni.' },
    ],
  },
  {
    id: 'MTG-803',
    title: 'Weekly Team Lead Sync',
    type: 'Internal',
    agenda:
      'Department KPI standup, overdue task escalation review, and cross-team resource planning.',
    date: '2026-12-19',
    startTime: '10:30',
    endTime: '11:30',
    status: 'Scheduled',
    mode: 'Online',
    meetingLink: 'https://meet.google.com/biz-lead-sync19',
    location: '',
    organizerId: 'EMP-1001',
    organizerName: 'Aarav Mehta',
    teamId: 'team-3',
    teamName: 'Core Platform',
    clientId: null,
    clientName: '',
    projectId: null,
    projectName: '',
    participantIds: ['EMP-1001', 'EMP-1002', 'EMP-1011', 'EMP-1012', 'EMP-1013', 'EMP-1014'],
    externalParticipants: [],
    reminder: '15 minutes before',
    notes: 'Each Team Lead to share 2 top delivery blockers prior to session.',
    actionItems: [
      { id: 'act-4', text: 'Review Q4 delivery milestones approaching Dec 21–25', done: false },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 14, 2026 · 11:00 AM', text: 'Recurring weekly leadership sync created.' },
    ],
  },
  {
    id: 'MTG-804',
    title: 'Verve Onboarding Review',
    type: 'Client',
    agenda:
      'Walk through portal workspace configuration, Google Sheets intake sync, and initial milestone roadmap.',
    date: '2026-12-21',
    startTime: '14:00',
    endTime: '15:00',
    status: 'Rescheduled',
    mode: 'Online',
    meetingLink: 'https://meet.google.com/biz-verve-onboard',
    location: '',
    organizerId: 'EMP-1012',
    organizerName: 'Siddharth Rao',
    teamId: 'team-4',
    teamName: 'Client Onboarding',
    clientId: 'cli-2',
    clientName: 'Verve Logistics',
    projectId: 'prj-2',
    projectName: 'Client Portal Onboarding Sync',
    participantIds: ['EMP-1001', 'EMP-1012', 'EMP-1022'],
    externalParticipants: [{ name: 'Rhea Deshmukh', role: 'Head of Operations · Verve Logistics' }],
    reminder: '1 hour before',
    notes: 'Moved from Dec 19 afternoon at client request to include Verve IT lead.',
    actionItems: [
      { id: 'act-5', text: 'Verify Verve sandbox user permissions prior to kickoff', done: false },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 15, 2026 · 10:20 AM', text: 'Scheduled by Siddharth Rao.' },
      { timestamp: 'Dec 17, 2026 · 05:45 PM', text: 'Rescheduled from Dec 19, 03:00 PM to Dec 21, 02:00 PM.' },
    ],
  },
  {
    id: 'MTG-805',
    title: 'Monthly Payroll & Attendance Close',
    type: 'Internal',
    agenda:
      'Audit December attendance reconciliations, leave approvals, and vendor payout batch readiness.',
    date: '2026-12-22',
    startTime: '11:30',
    endTime: '12:30',
    status: 'Scheduled',
    mode: 'In-person',
    meetingLink: '',
    location: 'Mumbai HQ · Finance Conference Room',
    organizerId: 'EMP-1014',
    organizerName: 'Vikram Joshi',
    teamId: 'team-6',
    teamName: 'Accounts & Billing',
    clientId: null,
    clientName: '',
    projectId: 'prj-4',
    projectName: 'Annual Finance & Invoice Audit',
    participantIds: ['EMP-1001', 'EMP-1002', 'EMP-1014', 'EMP-1016', 'EMP-1026'],
    externalParticipants: [],
    reminder: '1 day before',
    notes: 'Bring signed December attendance exception sheet.',
    actionItems: [
      { id: 'act-6', text: 'Export half-day and WFH summary by Dec 21 EOD', done: false },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 12, 2026 · 01:00 PM', text: 'Scheduled by Vikram Joshi.' },
    ],
  },
  {
    id: 'MTG-806',
    title: 'Harbor Health SEO Performance Checkpoint',
    type: 'Client',
    agenda:
      'Present December organic traffic trends, technical audit fixes, and Q1 keyword expansion plan.',
    date: '2026-12-22',
    startTime: '16:00',
    endTime: '16:45',
    status: 'Scheduled',
    mode: 'Online',
    meetingLink: 'https://meet.google.com/biz-harbor-seo',
    location: '',
    organizerId: 'EMP-1013',
    organizerName: 'Ananya Sharma',
    teamId: 'team-5',
    teamName: 'SEO & Growth',
    clientId: 'cli-3',
    clientName: 'Harbor Health',
    projectId: 'prj-3',
    projectName: 'SEO & Growth Retainer',
    participantIds: ['EMP-1013', 'EMP-1024'],
    externalParticipants: [{ name: 'Dr. Kabir Sen', role: 'Growth Lead · Harbor Health' }],
    reminder: '30 minutes before',
    notes: 'Attach GA4 December comparison export before call.',
    actionItems: [],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 16, 2026 · 03:30 PM', text: 'Scheduled by Ananya Sharma.' },
    ],
  },
  {
    id: 'MTG-807',
    title: 'Enterprise Sales Pipeline Calibration',
    type: 'Employee',
    agenda:
      'Review Interested-stage proposals, follow-up cadences, and Apex FinServe Q1 funnel kickoff.',
    date: '2026-12-16',
    startTime: '14:00',
    endTime: '15:00',
    status: 'Completed',
    mode: 'Online',
    meetingLink: 'https://meet.google.com/biz-sales-cal16',
    location: '',
    organizerId: 'EMP-1015',
    organizerName: 'Neha Verma',
    teamId: 'team-7',
    teamName: 'Enterprise Sales',
    clientId: 'cli-4',
    clientName: 'Apex FinServe',
    projectId: 'prj-6',
    projectName: 'Q1 Lead Funnel Setup',
    participantIds: ['EMP-1001', 'EMP-1015', 'EMP-1025'],
    externalParticipants: [],
    reminder: '15 minutes before',
    notes:
      'Agreed on conversion handoff checklist to Client Onboarding Requests without skipping admin approval.',
    actionItems: [
      { id: 'act-7', text: 'Follow up with Nimbus Commerce on signed SOW', done: true },
      { id: 'act-8', text: 'Update Apex FinServe Q1 lead scoring criteria', done: true },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 14, 2026 · 09:00 AM', text: 'Scheduled by Neha Verma.' },
      { timestamp: 'Dec 16, 2026 · 03:05 PM', text: 'Marked as Completed by Aarav Mehta.' },
    ],
  },
  {
    id: 'MTG-808',
    title: 'Q4 Security & Access Policy Review',
    type: 'Internal',
    agenda:
      'Quarterly review of portal role permissions, audit trail retention, and staging access tokens.',
    date: '2026-12-14',
    startTime: '11:00',
    endTime: '12:00',
    status: 'Completed',
    mode: 'In-person',
    meetingLink: '',
    location: 'Mumbai HQ · Boardroom A (5th Floor)',
    organizerId: 'EMP-1002',
    organizerName: 'Kavya Nair',
    teamId: 'team-3',
    teamName: 'Core Platform',
    clientId: null,
    clientName: '',
    projectId: null,
    projectName: '',
    participantIds: ['EMP-1001', 'EMP-1002', 'EMP-1012', 'EMP-1022'],
    externalParticipants: [],
    reminder: '30 minutes before',
    notes: 'All five portal RBAC specs verified against backend enforcement guidelines.',
    actionItems: [
      { id: 'act-9', text: 'Publish updated staging audit log schema', done: true },
    ],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 10, 2026 · 04:00 PM', text: 'Scheduled by Kavya Nair.' },
      { timestamp: 'Dec 14, 2026 · 12:10 PM', text: 'Marked as Completed by Kavya Nair.' },
    ],
  },
  {
    id: 'MTG-809',
    title: 'BrightPath Post-Cohort Wrap-Up',
    type: 'Client',
    agenda:
      'Review completed Campus Cohort campaign metrics and discuss potential Q1 renewal scope.',
    date: '2026-12-15',
    startTime: '17:00',
    endTime: '17:45',
    status: 'Cancelled',
    mode: 'Online',
    meetingLink: 'https://meet.google.com/biz-brightpath-wrap',
    location: '',
    organizerId: 'EMP-1013',
    organizerName: 'Ananya Sharma',
    teamId: 'team-5',
    teamName: 'SEO & Growth',
    clientId: 'cli-5',
    clientName: 'BrightPath EdTech',
    projectId: 'prj-7',
    projectName: 'Campus Cohort Launch',
    participantIds: ['EMP-1013', 'EMP-1024'],
    externalParticipants: [{ name: 'Tanya Kapoor', role: 'Program Director · BrightPath EdTech' }],
    reminder: '30 minutes before',
    notes: 'Client paused retainer for December; reschedule after Jan 5 if needed.',
    actionItems: [],
    cancellationReason: 'Client requested deferral until Q1 budget finalization.',
    activityHistory: [
      { timestamp: 'Dec 12, 2026 · 11:15 AM', text: 'Scheduled by Ananya Sharma.' },
      {
        timestamp: 'Dec 15, 2026 · 10:00 AM',
        text: 'Cancelled by Aarav Mehta: Client requested deferral until Q1 budget finalization.',
      },
    ],
  },
  {
    id: 'MTG-810',
    title: 'People Ops Q1 Hiring & Onboarding Sync',
    type: 'Employee',
    agenda: 'Align Q1 creative and growth hiring intake with Employee Management onboarding flow.',
    date: '2026-12-21',
    startTime: '11:00',
    endTime: '11:45',
    status: 'Scheduled',
    mode: 'In-person',
    meetingLink: '',
    location: 'Mumbai HQ · People Ops Studio (3rd Floor)',
    organizerId: 'EMP-1016',
    organizerName: 'Priya Menon',
    teamId: 'team-8',
    teamName: 'HR & Operations',
    clientId: null,
    clientName: '',
    projectId: null,
    projectName: '',
    participantIds: ['EMP-1002', 'EMP-1016', 'EMP-1023'],
    externalParticipants: [],
    reminder: '15 minutes before',
    notes: 'Prepare updated Employee ID sequence allocation for Q1 joiners.',
    actionItems: [],
    cancellationReason: '',
    activityHistory: [
      { timestamp: 'Dec 17, 2026 · 01:40 PM', text: 'Scheduled by Priya Menon.' },
    ],
  },
];
