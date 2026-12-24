import { useMemo, useState } from 'react';
import ContentCalendarGrid from '../components/content/ContentCalendarGrid';
import ContentDeleteModal from '../components/content/ContentDeleteModal';
import ContentDetailsDrawer from '../components/content/ContentDetailsDrawer';
import ContentFormDrawer from '../components/content/ContentFormDrawer';
import ContentListView from '../components/content/ContentListView';
import KpiCard from '../components/dashboard/KpiCard';
import {
  IconAttendance,
  IconCalendar,
  IconCheckCircle,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconContentCalendar,
  IconFilter,
  IconList,
  IconPlus,
  IconSearch,
} from '../components/icons/NavIcons';
import { createContentItem, deleteContentItem, updateContentItem } from '../services/contentService';
import {
  computeContentMetrics,
  CONTENT_PLATFORMS,
  CONTENT_REFERENCE_TODAY,
  CONTENT_STATUSES,
  filterContentForPortal,
  formatFullDate,
  formatTime12h,
  getContentPermissions,
} from '../data/contentCalendarData';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseDateUTC(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function shiftDateByDays(dateStr, days) {
  const dt = parseDateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function shiftDateByMonths(dateStr, deltaMonths) {
  const dt = parseDateUTC(dateStr);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + deltaMonths;
  const target = new Date(Date.UTC(year, month, 1));
  return target.toISOString().slice(0, 10);
}

function formatPeriodHeading(viewMode, anchorDate) {
  const dt = parseDateUTC(anchorDate);
  if (viewMode === 'week') {
    const dow = dt.getUTCDay();
    const start = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() - dow));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 6));
    const fmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      timeZone: 'UTC',
    });
    return `${fmt.format(start)} – ${fmt.format(end)}, ${end.getUTCFullYear()}`;
  }
  return `${MONTH_NAMES[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

function formatTimestampNow() {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date());
}

/**
 * Shared Content Calendar module across all 5 BizTask portals (Task 1.9).
 * Month view selected by default, with Week & List options and role-based presentation.
 */
export default function ContentCalendarPage({
  role,
  authenticatedClientId = null,
  items,
  clients,
  projects = [],
  projectsLoadError = '',
  clientRecordsLoadError = '',
  teams,
  employees,
  tasks,
  currentUser,
  onItemsChange: updateItemsState,
  onLogActivity,
  authToken = '',
  contentLoadError = '',
}) {
  const isTeamLead = role === 'team_lead';
  const isEmployee = role === 'employee';
  const linkedEmployee = employees.find((employee) => employee.id === currentUser?.linkedEmployeeId);
  const empId = currentUser?.linkedEmployeeId || linkedEmployee?.id || '';
  const empTeamId = currentUser?.teamId || linkedEmployee?.teamId || '';
  const empName = currentUser?.name || linkedEmployee?.fullName || '';

  const contentProjects = useMemo(() => {
    const projectMap = new Map(projects.map((project) => [String(project.id), project]));
    for (const item of items) {
      if (!item.projectId || projectMap.has(String(item.projectId))) continue;
      projectMap.set(String(item.projectId), {
        id: item.projectId,
        name: item.projectName || String(item.projectId),
        projectName: item.projectName || String(item.projectId),
        clientId: item.clientId || null,
        teamId: item.teamId || '',
      });
    }
    return [...projectMap.values()];
  }, [projects, items]);

  const tlScope = useMemo(
    () => {
      if (!isTeamLead) return null;
      const authorizedTeamIds = new Set([empTeamId].filter(Boolean));
      const teamEmployees = employees.filter((employee) =>
        authorizedTeamIds.has(employee.teamId) || employee.id === empId,
      );
      const teamEmployeeIds = new Set(teamEmployees.map((employee) => employee.id));
      const scopedTasks = tasks;
      const authorizedProjects = contentProjects.filter((project) =>
        authorizedTeamIds.has(project.teamId) || scopedTasks.some((task) => task.projectId === project.id),
      );
      const authorizedClientIds = new Set([
        ...authorizedProjects.map((project) => project.clientId).filter(Boolean),
        ...scopedTasks.map((task) => task.clientId).filter(Boolean),
        ...items.map((item) => item.clientId).filter(Boolean),
      ]);
      const clientMap = new Map(
        clients.filter((client) => authorizedClientIds.has(client.id)).map((client) => [client.id, client]),
      );
      for (const project of authorizedProjects) {
        if (project.clientId && !clientMap.has(project.clientId) && project.clientName) {
          clientMap.set(project.clientId, { id: project.clientId, companyName: project.clientName });
        }
      }
      for (const item of items) {
        if (item.clientId && !clientMap.has(item.clientId) && item.clientName) {
          clientMap.set(item.clientId, { id: item.clientId, companyName: item.clientName });
        }
      }
      const authorizedClients = [...clientMap.values()];
      const canonicalTeamId = [...authorizedTeamIds][0] || '';
      const ledTeams = teams
        .filter((team) => authorizedTeamIds.has(team.id) || (empId && team.teamLeadId === empId))
        .map((team) => authorizedTeamIds.has(team.id) || !canonicalTeamId ? team : { ...team, id: canonicalTeamId });
      return {
        authorizedTeamIds,
        teamEmployees,
        teamEmployeeIds,
        scopedTasks,
        authorizedProjects,
        authorizedClients,
        ledTeams,
      };
    },
    [isTeamLead, empTeamId, empId, employees, tasks, contentProjects, clients, items, teams],
  );

  const identityLinkError = authToken && isEmployee && !empId
    ? 'Your account is not linked to an employee record. Ask an administrator to link your employee profile before viewing assigned content.'
    : authToken && isTeamLead && (!empId || !empTeamId)
      ? 'Your account is missing its employee or team link. Ask an administrator to link your Team Lead profile before viewing team content.'
      : '';

  const visibleClients = useMemo(() => {
    if (isTeamLead && tlScope) return tlScope.authorizedClients;
    if (isEmployee) {
      const myClientIds = new Set(
        items
          .filter((i) => i.teamId === empTeamId || i.assignedEmployeeId === empId)
          .map((i) => i.clientId)
          .filter(Boolean),
      );
      return clients.filter((c) => myClientIds.has(c.id));
    }
    return clients;
  }, [isTeamLead, isEmployee, tlScope, clients, items, empTeamId, empId]);

  const visibleTeams = useMemo(() => {
    if (isTeamLead && tlScope) return tlScope.ledTeams;
    if (isEmployee) return teams.filter((t) => t.id === empTeamId);
    return teams;
  }, [isTeamLead, isEmployee, tlScope, teams, empTeamId]);

  const visibleEmployees = useMemo(() => {
    if (isTeamLead && tlScope) return tlScope.teamEmployees;
    if (isEmployee) return employees.filter((e) => e.teamId === empTeamId);
    return employees;
  }, [isTeamLead, isEmployee, tlScope, employees, empTeamId]);

  const visibleTasks = useMemo(() => {
    if (isTeamLead && tlScope) return tlScope.scopedTasks;
    if (isEmployee) return tasks;
    return tasks;
  }, [isTeamLead, isEmployee, tlScope, tasks]);

  const visibleProjects = useMemo(() => {
    const linkedProjectIds = new Set(items.map((item) => item.projectId).filter(Boolean));
    if (isTeamLead && tlScope) {
      const taskProjectIds = new Set(tlScope.scopedTasks.map((task) => task.projectId).filter(Boolean));
      return contentProjects.filter((project) =>
        tlScope.authorizedTeamIds.has(project.teamId) ||
        taskProjectIds.has(project.id) ||
        linkedProjectIds.has(project.id),
      );
    }
    return contentProjects;
  }, [isTeamLead, tlScope, contentProjects, items]);
  const [viewMode, setViewMode] = useState('month'); // Month selected by default ('week' | 'month' | 'list')
  const [anchorDate, setAnchorDate] = useState(CONTENT_REFERENCE_TODAY);
  const [selectedDate, setSelectedDate] = useState(CONTENT_REFERENCE_TODAY);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [clientFilter, setClientFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Drawers & Modals
  const [formState, setFormState] = useState({
    isOpen: false,
    mode: 'create',
    item: null,
    initialDate: CONTENT_REFERENCE_TODAY,
  });
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const onItemsChange = (updater) => {
    const next = typeof updater === 'function' ? updater(items) : updater;
    updateItemsState(next);
    if (!authToken) return;
    const previousById = new Map(items.map((item) => [item.id, item]));
    const nextById = new Map(next.map((item) => [item.id, item]));
    for (const previous of items) {
      if (!nextById.has(previous.id)) {
        deleteContentItem(authToken, previous.id).catch((error) => {
          setFeedback(`Content API error: ${error.message}`);
          updateItemsState((current) => current.some((item) => item.id === previous.id) ? current : [previous, ...current]);
        });
      }
    }
    for (const item of next) {
      const previous = previousById.get(item.id);
      if (previous === item) continue;
      const operation = previous ? updateContentItem(authToken, item) : createContentItem(authToken, item);
      operation.then((result) => {
        const savedItem = result.item;
        updateItemsState((current) => current.map((entry) => entry.id === savedItem.id && entry === item ? savedItem : entry));
      }).catch((error) => {
        setFeedback(`Content API error: ${error.message}`);
        updateItemsState((current) => previous
          ? current.map((entry) => entry.id === item.id && entry === item ? previous : entry)
          : current.filter((entry) => entry !== item));
      });
    }
  };

  const permissions = useMemo(
    () => getContentPermissions(role, authenticatedClientId),
    [role, authenticatedClientId],
  );

  const scopedItems = useMemo(() => {
    const portalFiltered = filterContentForPortal(items, role, authenticatedClientId);
    if (isTeamLead && tlScope) {
      const authorizedTaskIds = new Set(
        visibleTasks.map((task) => task.id),
      );
      return portalFiltered.filter(
        (item) =>
          (item.teamId && tlScope.authorizedTeamIds.has(item.teamId)) ||
          (item.assignedEmployeeId && tlScope.teamEmployeeIds.has(item.assignedEmployeeId)) ||
          (item.linkedTaskId && authorizedTaskIds.has(item.linkedTaskId)),
      );
    }
    if (isEmployee) {
      return portalFiltered.filter(
        (item) =>
          item.teamId === empTeamId ||
          item.assignedEmployeeId === empId ||
          item.assignedEmployeeName === empName,
      );
    }
    return portalFiltered;
  }, [items, role, authenticatedClientId, isTeamLead, isEmployee, tlScope, visibleTasks, empTeamId, empId, empName]);

  const metrics = useMemo(() => computeContentMetrics(scopedItems), [scopedItems]);

  const filterProjectOptions = useMemo(() => {
    const activeClientId = permissions.isClientPortal
      ? authenticatedClientId
      : clientFilter !== 'all'
        ? clientFilter
        : null;
    if (!activeClientId) return visibleProjects;
    return visibleProjects.filter((project) => project.clientId === activeClientId);
  }, [visibleProjects, permissions.isClientPortal, authenticatedClientId, clientFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return [...scopedItems]
      .filter((item) => {
        if (!permissions.isClientPortal && clientFilter !== 'all' && item.clientId !== clientFilter) {
          return false;
        }
        if (projectFilter !== 'all' && item.projectId !== projectFilter) return false;
        if (platformFilter !== 'all' && item.platform !== platformFilter) return false;
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;

        if (q) {
          const hay = [
            item.id,
            item.title,
            item.caption,
            item.clientName,
            item.projectName,
            item.platform,
            item.contentType,
            item.teamName,
            permissions.canViewEmployeeDetails ? item.assignedEmployeeName : '',
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.publishDate !== b.publishDate) return a.publishDate.localeCompare(b.publishDate);
        return (a.publishTime || '').localeCompare(b.publishTime || '');
      });
  }, [
    scopedItems,
    permissions.isClientPortal,
    permissions.canViewEmployeeDetails,
    clientFilter,
    projectFilter,
    platformFilter,
    statusFilter,
    searchQuery,
  ]);

  // In List view, also support optional active month filtering when user navigates or show all chronologically
  const listDisplayItems = useMemo(() => {
    if (viewMode !== 'list') return filteredItems;
    return filteredItems;
  }, [filteredItems, viewMode]);

  const selectedItem = useMemo(
    () => scopedItems.find((i) => i.id === selectedItemId) || null,
    [scopedItems, selectedItemId],
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    clientFilter !== 'all' ||
    projectFilter !== 'all' ||
    platformFilter !== 'all' ||
    statusFilter !== 'all';

  const activeFilterCount = [
    !permissions.isClientPortal && clientFilter !== 'all',
    projectFilter !== 'all',
    platformFilter !== 'all',
    statusFilter !== 'all',
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchQuery('');
    setClientFilter('all');
    setProjectFilter('all');
    setPlatformFilter('all');
    setStatusFilter('all');
  };

  const handleClientFilterChange = (val) => {
    setClientFilter(val);
    if (val !== 'all') {
      const valid = visibleProjects.some((project) => project.clientId === val && project.id === projectFilter);
      if (!valid) setProjectFilter('all');
    }
  };

  const handlePrevPeriod = () => {
    setAnchorDate((prev) =>
      viewMode === 'week' ? shiftDateByDays(prev, -7) : shiftDateByMonths(prev, -1),
    );
  };

  const handleNextPeriod = () => {
    setAnchorDate((prev) =>
      viewMode === 'week' ? shiftDateByDays(prev, 7) : shiftDateByMonths(prev, 1),
    );
  };

  const handleToday = () => {
    setAnchorDate(CONTENT_REFERENCE_TODAY);
    setSelectedDate(CONTENT_REFERENCE_TODAY);
  };

  const openCreateDrawer = (targetDate = selectedDate || CONTENT_REFERENCE_TODAY) => {
    if (!permissions.canCreate) return;
    setFormState({
      isOpen: true,
      mode: 'create',
      item: null,
      initialDate: targetDate,
    });
  };

  const openEditDrawer = (item) => {
    if (!permissions.canEdit) return;
    setFormState({
      isOpen: true,
      mode: 'edit',
      item,
      initialDate: item.publishDate,
    });
  };

  const openRescheduleDrawer = (item) => {
    if (!permissions.canReschedule) return;
    setFormState({
      isOpen: true,
      mode: 'reschedule',
      item,
      initialDate: item.publishDate,
    });
  };

  const handleFormSubmit = (payload) => {
    const nowLabel = formatTimestampNow();
    const actor = currentUser?.name || currentUser?.fullName || 'Current user';

    if (formState.mode === 'create') {
      const nextNum =
        items.reduce((max, entry) => {
          const parsed = Number(String(entry.id).replace('CNT-', ''));
          return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
        }, 410) + 1;

      const newRecord = {
        id: `CNT-${nextNum}`,
        title: payload.title,
        clientId: payload.clientId,
        clientName: payload.clientName,
        projectId: payload.projectId || null,
        projectName: payload.projectName || '',
        platform: payload.platform,
        contentType: payload.contentType,
        teamId: payload.teamId || '',
        teamName: payload.teamName || '',
        assignedEmployeeId: payload.assignedEmployeeId || '',
        assignedEmployeeName: payload.assignedEmployeeName || '',
        linkedTaskId: payload.linkedTaskId || null,
        publishDate: payload.publishDate,
        publishTime: payload.publishTime,
        caption: payload.caption,
        attachments: payload.attachments,
        status: payload.status,
        internalNotes: payload.internalNotes,
        activityHistory: [
          {
            timestamp: nowLabel,
            text: `Content created by ${actor} for ${payload.platform} (${formatFullDate(payload.publishDate)} at ${formatTime12h(payload.publishTime)}).`,
          },
        ],
      };

      onItemsChange((prev) => [newRecord, ...prev]);
      onLogActivity?.({
        module: 'Content Calendar',
        moduleRouteId: 'content-calendar',
        activityType: 'Content',
        actionDescription: `Created content schedule "${newRecord.title}" (${newRecord.id}) for ${newRecord.platform}.`,
        relatedEntityId: newRecord.id,
        outcome: 'Success',
      });
      setFormState((prev) => ({ ...prev, isOpen: false }));
      setSelectedDate(newRecord.publishDate);
      setAnchorDate(newRecord.publishDate);
      setSelectedItemId(newRecord.id);
      setFeedback(
        `Created "${newRecord.title}" for ${formatFullDate(newRecord.publishDate)}. Ready for activity audit and Socket.IO sync.`,
      );
      return;
    }

    const target = formState.item;
    if (!target) return;
    const isReschedule = formState.mode === 'reschedule';

    onItemsChange((prev) =>
      prev.map((entry) => {
        if (entry.id !== target.id) return entry;
        const scheduleChanged =
          entry.publishDate !== payload.publishDate || entry.publishTime !== payload.publishTime;
        const activityText =
          isReschedule || scheduleChanged
            ? `Rescheduled by ${actor} to ${formatFullDate(payload.publishDate)} at ${formatTime12h(payload.publishTime)}.`
            : `Updated by ${actor} (Status: ${payload.status}).`;

        return {
          ...entry,
          title: payload.title,
          clientId: payload.clientId,
          clientName: payload.clientName,
          projectId: payload.projectId || null,
          projectName: payload.projectName || '',
          platform: payload.platform,
          contentType: payload.contentType,
          teamId: payload.teamId || '',
          teamName: payload.teamName || '',
          assignedEmployeeId: payload.assignedEmployeeId || '',
          assignedEmployeeName: payload.assignedEmployeeName || '',
          linkedTaskId: payload.linkedTaskId || null,
          publishDate: payload.publishDate,
          publishTime: payload.publishTime,
          caption: payload.caption,
          attachments: payload.attachments,
          status: payload.status,
          internalNotes: payload.internalNotes,
          activityHistory: [
            ...(entry.activityHistory || []),
            { timestamp: nowLabel, text: activityText },
          ],
        };
      }),
    );

    setFormState((prev) => ({ ...prev, isOpen: false }));
    setSelectedDate(payload.publishDate);
    onLogActivity?.({
      module: 'Content Calendar',
      moduleRouteId: 'content-calendar',
      activityType: 'Content',
      actionDescription: `${isReschedule ? 'Rescheduled' : 'Updated'} content "${payload.title}" (${target.id}) for ${formatFullDate(payload.publishDate)}.`,
      relatedEntityId: target.id,
      outcome: 'Updated',
    });
    setFeedback(
      isReschedule
        ? `Rescheduled "${payload.title}" to ${formatFullDate(payload.publishDate)}.`
        : `Updated "${payload.title}" content details.`,
    );
  };

  const handleConfirmDelete = (item) => {
    if (!permissions.canDelete) return;
    onItemsChange((prev) => prev.filter((entry) => entry.id !== item.id));
    onLogActivity?.({
      module: 'Content Calendar',
      moduleRouteId: 'content-calendar',
      activityType: 'Content',
      actionDescription: `Deleted content schedule "${item.title}" (${item.id}).`,
      relatedEntityId: item.id,
      outcome: 'Warning',
    });
    setDeletingItem(null);
    if (selectedItemId === item.id) setSelectedItemId(null);
    setFeedback(`Deleted "${item.title}" from the shared Content Calendar.`);
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header & Create Action */}
      <section
        aria-label="Content calendar header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            Content Calendar
          </h2>
          <p className="mt-1 text-[12px] text-[#666662]">
            Shared publishing schedule and creative approval tracking across all portals.
          </p>
        </div>

        {permissions.canCreate && (
          <button
            type="button"
            onClick={() => openCreateDrawer(selectedDate)}
            className="inline-flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <IconPlus className="w-[15px] h-[15px] text-[#F5D66F]" />
            <span>Create Content</span>
          </button>
        )}
      </section>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-4 py-2.5 text-[12px] text-[#1F4A2E]"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="text-[#1F4A2E] hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {contentLoadError && (
        <div role="alert" className="rounded-[14px] border border-[#E6B8B8] bg-[#FBE4E4] px-4 py-3 text-[12px] text-[#8E2A2A]">
          Content API error: {contentLoadError}
        </div>
      )}
      {projectsLoadError && (
        <div role="alert" className="rounded-[14px] border border-[#E6B8B8] bg-[#FBE4E4] px-4 py-3 text-[12px] text-[#8E2A2A]">
          Project options could not be loaded from the database: {projectsLoadError}
        </div>
      )}
      {clientRecordsLoadError && (
        <div role="alert" className="rounded-[14px] border border-[#E6B8B8] bg-[#FBE4E4] px-4 py-3 text-[12px] text-[#8E2A2A]">
          Client options could not be loaded from the database: {clientRecordsLoadError}
        </div>
      )}
      {identityLinkError && (
        <div role="alert" className="rounded-[14px] border border-[#E6B8B8] bg-[#FBE4E4] px-4 py-3 text-[12px] text-[#8E2A2A]">
          {identityLinkError}
        </div>
      )}

      {/* Compact Summary KPI Cards */}
      <section
        aria-label="Content summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="Total Content"
          value={metrics.total}
          subtitle="Across all active campaigns"
          tone="blue"
          icon={<IconContentCalendar className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('all')}
        />
        <KpiCard
          title="Scheduled"
          value={metrics.scheduled}
          subtitle="Queued on publishing dates"
          tone="lavender"
          icon={<IconCalendar className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Scheduled')}
        />
        <KpiCard
          title="In Review"
          value={metrics.inReview}
          subtitle="Awaiting internal or client approval"
          tone="yellow"
          icon={<IconAttendance className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('In Review')}
        />
        <KpiCard
          title="Published"
          value={metrics.published}
          subtitle="Verified live releases"
          tone="beige"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Published')}
        />
      </section>

      {/* Toolbar: Date Navigation, View Toggle & Filters */}
      <section
        aria-label="Content calendar controls and filters"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-3"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          {/* Date navigation + Today + Period Title */}
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevPeriod}
                aria-label="Previous date period"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <IconChevronLeft className="w-[14px] h-[14px]" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleNextPeriod}
                aria-label="Next date period"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <IconChevronRight className="w-[14px] h-[14px]" />
              </button>
            </div>

            <h3 className="text-[15px] font-semibold text-[#292929]">
              {formatPeriodHeading(viewMode, anchorDate)}
            </h3>
          </div>

          {/* Search + View Options (Week / Month / List) */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 xl:max-w-[560px] justify-end">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-0">
                <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search content title, client, or caption..."
                  aria-label="Search content calendar"
                  className="h-[36px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowMobileFilters((prev) => !prev)}
                className="lg:hidden inline-flex h-[36px] shrink-0 items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
              >
                <IconFilter className="w-[14px] h-[14px]" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#292929] px-1 text-[10px] font-semibold text-[#F5D66F]">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            <div
              role="group"
              aria-label="Content calendar view switcher"
              className="inline-flex self-start sm:self-auto rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] p-1 shrink-0"
            >
              {[
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
                { id: 'list', label: 'List', icon: IconList },
              ].map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    aria-pressed={active}
                    className={[
                      'inline-flex h-[28px] items-center gap-1 rounded-[20px] px-3 text-[12px] font-medium transition-colors cursor-pointer',
                      active ? 'bg-[#292929] text-white' : 'text-[#52524E] hover:text-[#292929]',
                    ].join(' ')}
                  >
                    {tab.id === 'list' && <IconList className="w-[13px] h-[13px]" />}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Client, Project, Platform & Status Filters */}
        <div
          className={[
            showMobileFilters ? 'grid' : 'hidden lg:flex',
            'grid-cols-1 sm:grid-cols-2 lg:flex-wrap lg:items-center gap-2 pt-1',
          ].join(' ')}
        >
          {!permissions.isClientPortal && (
            <select
              aria-label="Filter by client"
              value={clientFilter}
              onChange={(e) => handleClientFilterChange(e.target.value)}
              className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
            >
              <option value="all">All Clients</option>
              {visibleClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            <option value="all">All Projects</option>
            {filterProjectOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by publishing platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            <option value="all">All Platforms</option>
            {CONTENT_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by content status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {CONTENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      </section>

      {/* Main View: Month (default), Week, or List */}
      {viewMode === 'list' ? (
        <ContentListView
          items={listDisplayItems}
          permissions={permissions}
          onSelect={(item) => setSelectedItemId(item.id)}
          onEdit={openEditDrawer}
          onRequestDelete={(item) => setDeletingItem(item)}
        />
      ) : (
        <ContentCalendarGrid
          viewMode={viewMode}
          anchorDate={anchorDate}
          selectedDate={selectedDate}
          items={filteredItems}
          permissions={permissions}
          onSelectDate={setSelectedDate}
          onSelectItem={(item) => setSelectedItemId(item.id)}
          onCreateForDate={openCreateDrawer}
        />
      )}

      {/* Create / Edit / Reschedule Drawer */}
      <ContentFormDrawer
        isOpen={formState.isOpen}
        drawerMode={formState.mode}
        item={formState.item}
        initialDate={formState.initialDate}
        clients={visibleClients}
        projects={visibleProjects}
        teams={visibleTeams}
        employees={visibleEmployees}
        tasks={visibleTasks}
        onClose={() => setFormState((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={handleFormSubmit}
      />

      {/* Content Details Drawer */}
      <ContentDetailsDrawer
        item={selectedItem}
        tasks={visibleTasks}
        permissions={permissions}
        onClose={() => setSelectedItemId(null)}
        onEdit={openEditDrawer}
        onReschedule={openRescheduleDrawer}
        onRequestDelete={(item) => setDeletingItem(item)}
      />

      {/* Delete Confirmation Modal */}
      <ContentDeleteModal
        item={deletingItem}
        onClose={() => setDeletingItem(null)}
        onConfirmDelete={handleConfirmDelete}
      />
    </div>
  );
}
