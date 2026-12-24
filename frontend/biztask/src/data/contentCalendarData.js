/**
 * Shared Content Calendar mock data, workflow guardrails, and portal role presentation helpers.
 * Designed as a single centralized data source across all five BizTask portals
 * (Super Admin, Admin, Team Lead, Employee, Client).
 *
 * IMPORTANT SECURITY NOTE:
 * Role permissions and client isolation helpers below control frontend presentation only.
 * Authoritative RBAC, tenant isolation, activity auditing, and Socket.IO event broadcasting
 * (`content:created`, `content:updated`, `content:rescheduled`, `content:deleted`)
 * must be enforced by the backend API.
 *
 * This module manages publishing schedules and content records only; social media
 * auto-publishing is intentionally excluded.
 */

import { formatCalendarDate, formatFullDate, formatTime12h } from './meetingsData';

import { getTodayDateStr, isPastDate, isPastDateTime, isValidDateStr } from '../utils/dateTime';

export const CONTENT_PLATFORMS = [
  'Instagram',
  'Facebook',
  'LinkedIn',
  'YouTube',
  'Website / Blog',
];

export const CONTENT_TYPES = ['Post', 'Reel', 'Story', 'Video', 'Blog', 'Campaign'];

export const CONTENT_STATUSES = [
  'Draft',
  'In Progress',
  'In Review',
  'Approved',
  'Rejected',
  'Scheduled',
  'Published',
];

export const CONTENT_REFERENCE_TODAY = getTodayDateStr();

export const PLATFORM_META = {
  Instagram: {
    label: 'Instagram',
    shortLabel: 'IG',
    dotClass: 'bg-[#9E82B3]',
    pillClass: 'bg-[#E5D9E9] text-[#3C2847] border-[#D5C5DB]',
    barClass: 'bg-[#B49BC4]',
  },
  Facebook: {
    label: 'Facebook',
    shortLabel: 'FB',
    dotClass: 'bg-[#6F96BD]',
    pillClass: 'bg-[#CBD9E6] text-[#1F3448] border-[#B8C9DA]',
    barClass: 'bg-[#8CB0D4]',
  },
  LinkedIn: {
    label: 'LinkedIn',
    shortLabel: 'IN',
    dotClass: 'bg-[#52524E]',
    pillClass: 'bg-[#E4E1E0] text-[#292929] border-[#CFCBC8]',
    barClass: 'bg-[#6E6E6B]',
  },
  YouTube: {
    label: 'YouTube',
    shortLabel: 'YT',
    dotClass: 'bg-[#C2572E]',
    pillClass: 'bg-[#F5E0D3] text-[#7A3519] border-[#E6C5B0]',
    barClass: 'bg-[#D6825E]',
  },
  'Website / Blog': {
    label: 'Website / Blog',
    shortLabel: 'WEB',
    dotClass: 'bg-[#A68B56]',
    pillClass: 'bg-[#E7DDC5] text-[#3F3522] border-[#D7CCB1]',
    barClass: 'bg-[#C9B896]',
  },
};

export { formatCalendarDate, formatFullDate, formatTime12h };

/**
 * Presentation-only role permission matrix for the shared Content Calendar.
 */
export function getContentPermissions(role, authenticatedClientId = null) {
  const canCreateOrUpdate =
    role === 'super_admin' || role === 'admin' || role === 'team_lead';
  const canDelete = role === 'super_admin' || role === 'admin';
  const isClientPortal = role === 'client';

  return {
    canView: true,
    canCreate: canCreateOrUpdate,
    canEdit: canCreateOrUpdate,
    canReschedule: canCreateOrUpdate,
    canDelete,
    canViewInternalNotes: !isClientPortal,
    canViewEmployeeDetails: !isClientPortal,
    isReadOnly: !canCreateOrUpdate,
    isClientPortal,
    scopedClientId: isClientPortal ? authenticatedClientId : null,
  };
}

/**
 * Filters records and omits private/internal fields for client-facing portal presentation.
 */
export function filterContentForPortal(items, role, authenticatedClientId = null) {
  if (role !== 'client') return items;
  if (!authenticatedClientId) return [];
  return items
    .filter((item) => item.clientId === authenticatedClientId)
    .map((item) => ({
      ...item,
      internalNotes: '',
      assignedEmployeeId: null,
      assignedEmployeeName: '',
    }));
}

/**
 * Respects linked task approval requirements before allowing Approved / Scheduled / Published.
 */
export function validateContentApprovalWorkflow(targetStatus, linkedTask) {
  const requiresReleaseApproval =
    targetStatus === 'Approved' ||
    targetStatus === 'Scheduled' ||
    targetStatus === 'Published';

  if (!linkedTask || !requiresReleaseApproval) {
    return { valid: true };
  }

  if (linkedTask.clientApprovalRequired && linkedTask.status !== 'Completed') {
    return {
      valid: false,
      reason: `Linked task ${linkedTask.id} requires Client Review completion (currently "${linkedTask.status}") before setting status to ${targetStatus}.`,
    };
  }

  if (
    !linkedTask.clientApprovalRequired &&
    (linkedTask.status === 'Pending' ||
      linkedTask.status === 'In Progress' ||
      linkedTask.status === 'Changes Requested')
  ) {
    return {
      valid: false,
      reason: `Linked task ${linkedTask.id} is still "${linkedTask.status}". Complete internal review before moving content to ${targetStatus}.`,
    };
  }

  return { valid: true };
}

export function validateContentForm(form, linkedTask = null) {
  const errors = {};
  const title = (form.title || '').trim();
  const caption = (form.caption || '').trim();

  if (!title) errors.title = 'Content title is required.';
  if (!form.clientId) errors.clientId = 'Select an associated client.';
  if (!CONTENT_PLATFORMS.includes(form.platform)) {
    errors.platform = 'Select a publishing platform.';
  }
  if (!CONTENT_TYPES.includes(form.contentType)) {
    errors.contentType = 'Select a content type.';
  }
  if (!form.publishDate) errors.publishDate = 'Publishing date is required.';
  if (!form.publishTime) errors.publishTime = 'Publishing time is required.';
  if (!caption) errors.caption = 'Caption or content description is required.';
  if (!CONTENT_STATUSES.includes(form.status)) {
    errors.status = 'Select a valid content status.';
  }

  if (!form.publishDate) {
    errors.publishDate = 'Publishing date is required.';
  } else if (!isValidDateStr(form.publishDate)) {
    errors.publishDate = 'The selected date is invalid.';
  } else if (
    form.status === 'Scheduled' &&
    (isPastDate(form.publishDate) || (form.publishTime && isPastDateTime(form.publishDate, form.publishTime)))
  ) {
    errors.publishDate = 'The selected publishing date/time has already passed.';
  }

  const approvalCheck = validateContentApprovalWorkflow(form.status, linkedTask);
  if (!approvalCheck.valid) {
    errors.status = approvalCheck.reason;
  }

  return errors;
}

export function computeContentMetrics(items) {
  return items.reduce(
    (acc, item) => {
      acc.total += 1;
      if (item.status === 'Scheduled') acc.scheduled += 1;
      if (item.status === 'In Review') acc.inReview += 1;
      if (item.status === 'Published') acc.published += 1;
      return acc;
    },
    { total: 0, scheduled: 0, inReview: 0, published: 0 },
  );
}

/**
 * Generates an inline SVG data URI preview for mock media attachments so previews work cleanly offline.
 */
function createMockPreviewSvg(label, bgHex, accentHex) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="${bgHex}"/><rect x="36" y="36" width="568" height="288" rx="18" fill="#FFFFFF" stroke="${accentHex}" stroke-width="2"/><circle cx="110" cy="120" r="34" fill="${accentHex}" opacity="0.35"/><rect x="170" y="96" width="260" height="18" rx="9" fill="#292929"/><rect x="170" y="128" width="180" height="12" rx="6" fill="#6E6E6B"/><rect x="76" y="190" width="488" height="92" rx="12" fill="#F8F8F6" stroke="#E4E1E0"/><text x="320" y="242" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#292929">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_CONTENT_ITEMS = [
  {
    id: 'CNT-401',
    title: 'Northstar Holiday Carousel — Part 1',
    clientId: 'cli-1',
    clientName: 'Northstar Retail',
    projectId: 'prj-1',
    projectName: 'Q4 Brand Campaign Rollout',
    platform: 'Instagram',
    contentType: 'Post',
    teamId: 'team-1',
    teamName: 'Brand Studio',
    assignedEmployeeId: 'EMP-1021',
    assignedEmployeeName: 'Karan Nair',
    linkedTaskId: 'TSK-1041',
    publishDate: '2026-12-18',
    publishTime: '18:00',
    caption:
      'Unwrap curated winter essentials across Northstar stores this weekend. Swipe through our top 5 gift edits before Dec 24.',
    attachments: [
      {
        id: 'med-1',
        name: 'northstar-holiday-carousel.png',
        size: '1.8 MB',
        kind: 'image',
        previewUrl: createMockPreviewSvg('Instagram Carousel · Holiday Edit', '#E5D9E9', '#9E82B3'),
      },
    ],
    status: 'In Review',
    internalNotes:
      'Linked to TSK-1041; awaiting client approval before locking Scheduled publish slot.',
    activityHistory: [
      { timestamp: 'Dec 15, 2026 · 11:00 AM', text: 'Content record created by Riya Kulkarni.' },
      { timestamp: 'Dec 17, 2026 · 04:20 PM', text: 'Moved to In Review alongside TSK-1041 deliverable.' },
    ],
  },
  {
    id: 'CNT-402',
    title: 'Behind the Scenes: Packaging & Dispatch Reel',
    clientId: 'cli-2',
    clientName: 'Verve Logistics',
    projectId: 'prj-2',
    projectName: 'Client Portal Onboarding Sync',
    platform: 'Instagram',
    contentType: 'Reel',
    teamId: 'team-4',
    teamName: 'Client Onboarding',
    assignedEmployeeId: 'EMP-1022',
    assignedEmployeeName: 'Meera Iyer',
    linkedTaskId: null,
    publishDate: '2026-12-18',
    publishTime: '19:30',
    caption:
      'How real-time portal tracking cuts B2B handoff delays by 38% across West India hubs.',
    attachments: [
      {
        id: 'med-2',
        name: 'verve-dispatch-reel-cover.png',
        size: '2.4 MB',
        kind: 'image',
        previewUrl: createMockPreviewSvg('Vertical Reel Cover · Verve Ops', '#CBD9E6', '#6F96BD'),
      },
    ],
    status: 'Scheduled',
    internalNotes: 'Approved by Siddharth Rao; subtitle SRT verified for mobile sound-off viewing.',
    activityHistory: [
      { timestamp: 'Dec 14, 2026 · 02:00 PM', text: 'Created by Siddharth Rao.' },
      { timestamp: 'Dec 17, 2026 · 06:00 PM', text: 'Approved and moved to Scheduled for Dec 18, 07:30 PM.' },
    ],
  },
  {
    id: 'CNT-403',
    title: 'Q4 Preventive Care Checklist Story',
    clientId: 'cli-3',
    clientName: 'Harbor Health',
    projectId: 'prj-3',
    projectName: 'SEO & Growth Retainer',
    platform: 'Facebook',
    contentType: 'Story',
    teamId: 'team-5',
    teamName: 'SEO & Growth',
    assignedEmployeeId: 'EMP-1024',
    assignedEmployeeName: 'Rohan Desai',
    linkedTaskId: null,
    publishDate: '2026-12-19',
    publishTime: '10:30',
    caption:
      'Year-end wellness checklist: 4 quick screenings to book before January.',
    attachments: [],
    status: 'Approved',
    internalNotes: 'Doctor review sign-off archived in Drive folder.',
    activityHistory: [
      { timestamp: 'Dec 16, 2026 · 01:15 PM', text: 'Created by Ananya Sharma and assigned to Rohan Desai.' },
      { timestamp: 'Dec 18, 2026 · 09:45 AM', text: 'Client medical compliance approved.' },
    ],
  },
  {
    id: 'CNT-404',
    title: 'B2B Supply Chain Visibility Executive Article',
    clientId: 'cli-2',
    clientName: 'Verve Logistics',
    projectId: 'prj-2',
    projectName: 'Client Portal Onboarding Sync',
    platform: 'LinkedIn',
    contentType: 'Post',
    teamId: 'team-4',
    teamName: 'Client Onboarding',
    assignedEmployeeId: 'EMP-1022',
    assignedEmployeeName: 'Meera Iyer',
    linkedTaskId: null,
    publishDate: '2026-12-20',
    publishTime: '09:00',
    caption:
      'Why standardized intake portals eliminate spreadsheet bottlenecks for mid-market freight teams.',
    attachments: [
      {
        id: 'med-3',
        name: 'linkedin-freight-infographic.png',
        size: '940 KB',
        kind: 'image',
        previewUrl: createMockPreviewSvg('LinkedIn Graphic · Supply Chain', '#E4E1E0', '#52524E'),
      },
    ],
    status: 'Scheduled',
    internalNotes: 'Tag Verve Logistics company page manually upon publishing.',
    activityHistory: [
      { timestamp: 'Dec 15, 2026 · 04:00 PM', text: 'Scheduled for Dec 20 morning executive window.' },
    ],
  },
  {
    id: 'CNT-405',
    title: 'Holiday Lookbook Walkthrough Video',
    clientId: 'cli-1',
    clientName: 'Northstar Retail',
    projectId: 'prj-5',
    projectName: 'Holiday Lookbook Launch',
    platform: 'YouTube',
    contentType: 'Video',
    teamId: 'team-1',
    teamName: 'Brand Studio',
    assignedEmployeeId: 'EMP-1021',
    assignedEmployeeName: 'Karan Nair',
    linkedTaskId: null,
    publishDate: '2026-12-21',
    publishTime: '17:00',
    caption:
      'Inside the Northstar Winter Collection: fabric stories, styling pairings, and limited-edition gifts.',
    attachments: [
      {
        id: 'med-4',
        name: 'youtube-lookbook-thumbnail.png',
        size: '2.1 MB',
        kind: 'image',
        previewUrl: createMockPreviewSvg('YouTube 16:9 · Holiday Lookbook', '#F5E0D3', '#C2572E'),
      },
    ],
    status: 'In Progress',
    internalNotes: 'Color grading pass 2 in progress; upload 1080p master by Dec 20.',
    activityHistory: [
      { timestamp: 'Dec 16, 2026 · 10:30 AM', text: 'Video edit assigned to Karan Nair.' },
    ],
  },
  {
    id: 'CNT-406',
    title: '2027 Organic Search Benchmarks Guide',
    clientId: 'cli-3',
    clientName: 'Harbor Health',
    projectId: 'prj-3',
    projectName: 'SEO & Growth Retainer',
    platform: 'Website / Blog',
    contentType: 'Blog',
    teamId: 'team-5',
    teamName: 'SEO & Growth',
    assignedEmployeeId: 'EMP-1024',
    assignedEmployeeName: 'Rohan Desai',
    linkedTaskId: null,
    publishDate: '2026-12-22',
    publishTime: '11:00',
    caption:
      'Comprehensive healthcare SEO benchmarks covering local clinic discovery, structured schema, and mobile Core Web Vitals.',
    attachments: [],
    status: 'Draft',
    internalNotes: 'Add internal links to Harbor Health diagnostics service pages.',
    activityHistory: [
      { timestamp: 'Dec 17, 2026 · 03:20 PM', text: 'Outline drafted by Rohan Desai.' },
    ],
  },
  {
    id: 'CNT-407',
    title: 'Winter Loyalty Campaign Teaser',
    clientId: 'cli-1',
    clientName: 'Northstar Retail',
    projectId: 'prj-1',
    projectName: 'Q4 Brand Campaign Rollout',
    platform: 'Facebook',
    contentType: 'Campaign',
    teamId: 'team-1',
    teamName: 'Brand Studio',
    assignedEmployeeId: 'EMP-1021',
    assignedEmployeeName: 'Karan Nair',
    linkedTaskId: null,
    publishDate: '2026-12-15',
    publishTime: '16:00',
    caption:
      'Double reward points on every in-store and online order placed this week.',
    attachments: [
      {
        id: 'med-5',
        name: 'winter-loyalty-banner.png',
        size: '1.2 MB',
        kind: 'image',
        previewUrl: createMockPreviewSvg('Published Campaign · Northstar', '#D7E8DC', '#1F4A2E'),
      },
    ],
    status: 'Published',
    internalNotes: 'Published on schedule; CTR benchmark recorded at 2.9%.',
    activityHistory: [
      { timestamp: 'Dec 12, 2026 · 02:00 PM', text: 'Created by Riya Kulkarni.' },
      { timestamp: 'Dec 15, 2026 · 04:05 PM', text: 'Marked Published after verification.' },
    ],
  },
  {
    id: 'CNT-408',
    title: 'Apex Q1 Wealth Planning Explainer',
    clientId: 'cli-4',
    clientName: 'Apex FinServe',
    projectId: 'prj-6',
    projectName: 'Q1 Lead Funnel Setup',
    platform: 'LinkedIn',
    contentType: 'Campaign',
    teamId: 'team-7',
    teamName: 'Enterprise Sales',
    assignedEmployeeId: 'EMP-1025',
    assignedEmployeeName: 'Arjun Kapoor',
    linkedTaskId: null,
    publishDate: '2026-12-23',
    publishTime: '10:00',
    caption:
      'Three tax-smart treasury structures finance leaders evaluate ahead of Q1.',
    attachments: [],
    status: 'Scheduled',
    internalNotes: 'Coordinate follow-up lead capture tracking with Enterprise Sales.',
    activityHistory: [
      { timestamp: 'Dec 16, 2026 · 05:10 PM', text: 'Scheduled by Neha Verma.' },
    ],
  },
  {
    id: 'CNT-409',
    title: 'Year-End Flash Reel Reminder',
    clientId: 'cli-1',
    clientName: 'Northstar Retail',
    projectId: 'prj-5',
    projectName: 'Holiday Lookbook Launch',
    platform: 'Instagram',
    contentType: 'Reel',
    teamId: 'team-1',
    teamName: 'Brand Studio',
    assignedEmployeeId: 'EMP-1021',
    assignedEmployeeName: 'Karan Nair',
    linkedTaskId: null,
    publishDate: '2026-12-18',
    publishTime: '20:30',
    caption: 'Last 48 hours for express holiday gift wrapping across flagship outlets.',
    attachments: [],
    status: 'Draft',
    internalNotes: 'Optional reel pending studio footage confirmation.',
    activityHistory: [
      { timestamp: 'Dec 18, 2026 · 10:15 AM', text: 'Added as optional slot for Dec 18 evening.' },
    ],
  },
  {
    id: 'CNT-410',
    title: 'Clinic Telehealth Booking Launch Post',
    clientId: 'cli-3',
    clientName: 'Harbor Health',
    projectId: 'prj-3',
    projectName: 'SEO & Growth Retainer',
    platform: 'Website / Blog',
    contentType: 'Blog',
    teamId: 'team-5',
    teamName: 'SEO & Growth',
    assignedEmployeeId: 'EMP-1024',
    assignedEmployeeName: 'Rohan Desai',
    linkedTaskId: null,
    publishDate: '2026-12-14',
    publishTime: '12:00',
    caption: 'Book same-day specialist video consultations across all Harbor Health centers.',
    attachments: [],
    status: 'Published',
    internalNotes: 'Live on WordPress blog; indexed in Search Console.',
    activityHistory: [
      { timestamp: 'Dec 14, 2026 · 12:10 PM', text: 'Marked Published by Ananya Sharma.' },
    ],
  },
];
