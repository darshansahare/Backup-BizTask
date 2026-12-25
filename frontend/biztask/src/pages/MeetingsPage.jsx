import { useEffect, useMemo, useState } from 'react';
import KpiCard from '../components/dashboard/KpiCard';
import {
  IconAttendance,
  IconCalendar,
  IconCheckCircle,
  IconClose,
  IconFilter,
  IconList,
  IconMeetings,
  IconPlus,
  IconSearch,
} from '../components/icons/NavIcons';
import MeetingCalendarView from '../components/meetings/MeetingCalendarView';
import MeetingCancelModal from '../components/meetings/MeetingCancelModal';
import MeetingCard from '../components/meetings/MeetingCard';
import MeetingDetailsDrawer from '../components/meetings/MeetingDetailsDrawer';
import MeetingFormDrawer from '../components/meetings/MeetingFormDrawer';
import {
  computeMeetingMetrics,
  formatFullDate,
  formatTime12h,
  MEETING_STATUSES,
  MEETING_TYPE_META,
  MEETING_TYPES,
  MEETINGS_REFERENCE_TODAY,
} from '../data/meetingsData';
import { resolveTeamLeadScope } from '../data/teamManagementData';
import {
  createMeeting as createMeetingRequest,
  deleteMeeting as deleteMeetingRequest,
  fetchMeetingParticipants,
  updateMeeting as updateMeetingRequest,
  uploadMeetingAttachment,
} from '../services/meetingService';
import { fetchProjects } from '../services/projectService';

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
 * Super Admin Meetings Management module (Task 1.8).
 * List view selected by default with Today, Upcoming, and selectable Previous groups;
 * Calendar view rendered only when requested.
 */
export default function MeetingsPage({
  role = 'super_admin',
  meetings,
  employees,
  teams,
  clients,
  tasks = [],
  currentUser,
  onMeetingsChange: updateMeetingsState,
  onLogActivity,
  openMeetingIdSignal = null,
  onConsumeMeetingIdSignal,
  authToken = '',
  meetingsLoadError = '',
}) {
  const isTeamLead = role === 'team_lead';
  const isEmployee = role === 'employee';
  const isClient = role === 'client';
  const empId = currentUser?.linkedEmployeeId || '';
  const empName = currentUser?.name || '';
  const empTeamId = currentUser?.teamId || '';
  const clientId = currentUser?.clientId || '';

  const tlScope = useMemo(
    () => {
      if (!isTeamLead) return null;
      const projectMap = new Map();
      tasks.forEach((task) => {
        if (task.projectId && task.projectName && !projectMap.has(task.projectId)) {
          projectMap.set(task.projectId, {
            id: task.projectId,
            name: task.projectName,
            clientId: task.clientId || null,
          });
        }
      });
      return resolveTeamLeadScope({
        user: currentUser,
        teams,
        employees,
        tasks,
        clients,
        projects: [...projectMap.values()],
      });
    },
    [isTeamLead, currentUser, teams, employees, tasks, clients],
  );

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

  const visibleClients = useMemo(() => {
    if (isTeamLead) return clients;
    if (isEmployee) {
      const myClientIds = new Set(
        tasks
          .filter((t) => t.assignedEmployee === empName && t.clientId)
          .map((t) => t.clientId),
      );
      return clients.filter((c) => myClientIds.has(c.id));
    }
    return clients;
  }, [isTeamLead, isEmployee, tlScope, clients, tasks, empName]);

  const visibleMeetings = useMemo(() => {
    if (isTeamLead && tlScope) {
      return meetings.filter(
        (m) =>
          m.organizerId === tlScope.leadEmployeeId ||
          m.organizerName === tlScope.leadName ||
          (m.teamId && tlScope.authorizedTeamIds.has(m.teamId)) ||
          (m.clientId && tlScope.authorizedClientIds.has(m.clientId)) ||
          (m.participantIds || []).some((pid) => tlScope.teamEmployeeIds.has(pid)),
      );
    }
    if (isEmployee) {
      return meetings.filter(
        (m) =>
          m.organizerId === empId ||
          m.organizerName === empName ||
          (m.participantIds || []).includes(empId) ||
          (empTeamId && m.teamId === empTeamId),
      );
    }
    if (isClient) {
      return meetings.filter((m) =>
        m.clientId === clientId || (m.participantIds || []).includes(`client:${clientId}`),
      );
    }
    return meetings;
  }, [isTeamLead, isEmployee, isClient, tlScope, meetings, empId, empName, empTeamId, clientId]);

  const canModifyMeeting = (mtg) => {
    if (!mtg || isClient) return false;
    if (!isEmployee) return true;
    return mtg.organizerId === empId || mtg.organizerName === empName;
  };

  const [viewMode, setViewMode] = useState('list'); // List selected by default

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'upcoming' | 'this-week' | 'previous'
  const [includePrevious, setIncludePrevious] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Drawers & modals
  const [formState, setFormState] = useState({
    isOpen: false,
    mode: 'create',
    meeting: null,
    initialDate: MEETINGS_REFERENCE_TODAY,
  });
  const [selectedMeetingId, setSelectedMeetingId] = useState(
    () => openMeetingIdSignal || null,
  );
  const [cancellingMeeting, setCancellingMeeting] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [meetingParticipantOptions, setMeetingParticipantOptions] = useState([]);
  const [participantOptionsError, setParticipantOptionsError] = useState('');
  const [projects, setProjects] = useState([]);
  const [projectsLoadError, setProjectsLoadError] = useState('');

  useEffect(() => {
    if (!authToken) {
      setProjects([]);
      return undefined;
    }
    let cancelled = false;
    setProjectsLoadError('');
    fetchProjects(authToken)
      .then((rows) => {
        if (!cancelled) setProjects(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setProjects([]);
          setProjectsLoadError(err.message || 'Failed to load projects.');
        }
      });
    return () => { cancelled = true; };
  }, [authToken]);

  useEffect(() => {
    if (!isTeamLead || !authToken) {
      setMeetingParticipantOptions([]);
      setParticipantOptionsError('');
      return undefined;
    }
    let cancelled = false;
    fetchMeetingParticipants(authToken)
      .then((participants) => {
        if (!cancelled) {
          setMeetingParticipantOptions(participants);
          setParticipantOptionsError('');
        }
      })
      .catch((error) => {
        if (!cancelled) setParticipantOptionsError(error.message || 'Unable to load eligible meeting participants.');
      });
    return () => { cancelled = true; };
  }, [isTeamLead, authToken]);

  const onMeetingsChange = (updater) => {
    const next = typeof updater === 'function' ? updater(meetings) : updater;
    updateMeetingsState(next);
    if (!authToken) return;
    const previousById = new Map(meetings.map((meeting) => [meeting.id, meeting]));
    next.forEach((meeting) => {
      const previous = previousById.get(meeting.id);
      if (previous === meeting) return;
      const request = previous
        ? updateMeetingRequest(authToken, meeting)
        : createMeetingRequest(authToken, meeting);
      request.then((savedMeeting) => {
        updateMeetingsState((current) => current.map((item) =>
          item.id === meeting.id ? savedMeeting : item,
        ));
      }).catch((error) => {
        setFeedback({ type: 'error', message: error.message });
        updateMeetingsState((current) => previous
          ? current.map((item) => item.id === meeting.id && item === meeting ? previous : item)
          : current.filter((item) => item !== meeting));
      });
    });
  };

  const activeSelectedMeetingId = selectedMeetingId ?? openMeetingIdSignal;

  const metrics = useMemo(
    () => computeMeetingMetrics(visibleMeetings, MEETINGS_REFERENCE_TODAY),
    [visibleMeetings],
  );

  const selectedMeeting = useMemo(
    () => visibleMeetings.find((m) => m.id === activeSelectedMeetingId) || null,
    [visibleMeetings, activeSelectedMeetingId],
  );

  const showPreviousEffective =
    includePrevious ||
    dateFilter === 'previous' ||
    statusFilter === 'Completed' ||
    statusFilter === 'Cancelled';

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    statusFilter !== 'all' ||
    dateFilter !== 'all' ||
    includePrevious;

  const activeFilterCount = [
    typeFilter !== 'all',
    statusFilter !== 'all',
    dateFilter !== 'all',
    includePrevious,
  ].filter(Boolean).length;

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return [...visibleMeetings]
      .filter((m) => {
        if (typeFilter !== 'all' && m.type !== typeFilter) return false;
        if (statusFilter === 'Completed') {
          if (m.status !== 'Completed' || m.date > MEETINGS_REFERENCE_TODAY) return false;
        } else if (statusFilter !== 'all' && m.status !== statusFilter) {
          return false;
        }

        if (dateFilter === 'today' && (m.date !== MEETINGS_REFERENCE_TODAY || m.status === 'Cancelled')) return false;
        if (dateFilter === 'upcoming' && (m.date <= MEETINGS_REFERENCE_TODAY || m.status === 'Cancelled' || m.status === 'Completed')) return false;
        if (dateFilter === 'previous' && m.date >= MEETINGS_REFERENCE_TODAY) return false;
        if (dateFilter === 'this-week' && (m.date < '2026-12-14' || m.date > '2026-12-20')) {
          return false;
        }

        if (q) {
          const hay = [
            m.id,
            m.title,
            m.agenda,
            m.type,
            m.status,
            m.mode,
            m.organizerName,
            m.clientName,
            m.projectName,
            m.teamName,
            m.location,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
  }, [visibleMeetings, searchQuery, typeFilter, statusFilter, dateFilter]);

  const groupedMeetings = useMemo(() => {
    const today = [];
    const upcoming = [];
    const previous = [];
    const cancelled = [];

    filteredMeetings.forEach((m) => {
      if (m.status === 'Cancelled') {
        cancelled.push(m);
      } else if (m.date === MEETINGS_REFERENCE_TODAY) {
        today.push(m);
      } else if (m.date > MEETINGS_REFERENCE_TODAY) {
        upcoming.push(m);
      } else {
        previous.push(m);
      }
    });

    previous.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.startTime || '').localeCompare(a.startTime || '');
    });

    cancelled.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.startTime || '').localeCompare(a.startTime || '');
    });

    return { today, upcoming, previous, cancelled };
  }, [filteredMeetings]);

  const showSuccess = (message) => {
    setFeedback({ type: 'success', message });
  };

  const clearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setStatusFilter('all');
    setDateFilter('all');
    setIncludePrevious(false);
  };

  const openScheduleDrawer = (initialDate = MEETINGS_REFERENCE_TODAY) => {
    setFormState({
      isOpen: true,
      mode: 'create',
      meeting: null,
      initialDate,
    });
  };

  const openEditDrawer = (meeting) => {
    setFormState({
      isOpen: true,
      mode: 'edit',
      meeting,
      initialDate: meeting.date,
    });
  };

  const openRescheduleDrawer = (meeting) => {
    setFormState({
      isOpen: true,
      mode: 'reschedule',
      meeting,
      initialDate: meeting.date,
    });
  };

  const handleSaveMeetingForm = async (payload, onUploadProgress) => {
    const nowLabel = formatTimestampNow();
    const pendingFiles = Array.isArray(payload.pendingFiles) ? payload.pendingFiles : [];

    if (formState.mode === 'create') {
      const newMeeting = {
        id: `MTG-TEMP-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
        title: payload.title,
        type: payload.type,
        agenda: payload.agenda,
        date: payload.date,
        startTime: payload.startTime,
        endTime: payload.endTime,
        status: 'Scheduled',
        mode: payload.mode,
        meetingLink: payload.meetingLink,
        location: payload.location,
        organizerId: currentUser?.linkedEmployeeId || currentUser?.id || 'EMP-1001',
        organizerName: currentUser?.name || 'Organizer',
        teamId: payload.teamId || '',
        teamName: payload.teamName || '',
        clientId: payload.clientId || null,
        clientName: payload.clientName || '',
        projectId: payload.projectId || null,
        projectName: payload.projectName || '',
        participantIds: payload.participantIds,
        externalParticipants: [],
        reminder: payload.reminder,
        notes: '',
        actionItems: [],
        cancellationReason: '',
        attachments: [],
        hasPendingAttachments: pendingFiles.length > 0,
        activityHistory: [
          {
            timestamp: nowLabel,
            text: `Meeting scheduled by ${currentUser?.name || 'Organizer'} (Reminder: ${payload.reminder}).`,
          },
        ],
      };

      if (authToken) {
        let savedMeeting = await createMeetingRequest(authToken, newMeeting);
        for (const item of pendingFiles) {
          const uploadRes = await uploadMeetingAttachment(
            authToken,
            savedMeeting.id,
            item.file,
            (pct) => onUploadProgress?.(item.tempId, pct),
          );
          if (uploadRes?.meeting) {
            savedMeeting = uploadRes.meeting;
          }
        }
        updateMeetingsState((prev) => [savedMeeting, ...prev.filter((m) => m.id !== savedMeeting.id)]);
        setFormState((prev) => ({ ...prev, isOpen: false }));
        setSelectedMeetingId(savedMeeting.id);
        showSuccess(
          `Scheduled "${savedMeeting.title}" for ${formatFullDate(savedMeeting.date)}.`,
        );
        return;
      }

      onMeetingsChange((prev) => [newMeeting, ...prev]);
      onLogActivity?.({
        module: 'Meetings',
        moduleRouteId: 'meetings',
        activityType: 'Meeting',
        actionDescription: `Scheduled "${newMeeting.title}" (${newMeeting.id}) for ${formatFullDate(newMeeting.date)}.`,
        relatedEntityId: newMeeting.id,
        outcome: 'Success',
      });
      setFormState((prev) => ({ ...prev, isOpen: false }));
      setSelectedMeetingId(newMeeting.id);
      showSuccess(
        `Scheduled "${newMeeting.title}" for ${formatFullDate(newMeeting.date)}. Reminder preference saved for backend/Socket.IO dispatch.`,
      );
      return;
    }

    const target = formState.meeting;
    if (!target) return;

    const isReschedule = formState.mode === 'reschedule';
    const historyText = isReschedule
      ? `Rescheduled to ${formatFullDate(payload.date)} (${formatTime12h(payload.startTime)} – ${formatTime12h(payload.endTime)})${payload.rescheduleReason ? `: ${payload.rescheduleReason}` : '.'}`
      : `Meeting details updated by ${currentUser?.name || 'Organizer'}.`;

    const updatedMeetingPayload = {
      ...target,
      title: payload.title,
      type: payload.type,
      agenda: payload.agenda,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      status: isReschedule ? 'Rescheduled' : target.status,
      mode: payload.mode,
      meetingLink: payload.meetingLink,
      location: payload.location,
      teamId: payload.teamId || '',
      teamName: payload.teamName || '',
      clientId: payload.clientId || null,
      clientName: payload.clientName || '',
      projectId: payload.projectId || null,
      projectName: payload.projectName || '',
      participantIds: payload.participantIds,
      reminder: payload.reminder,
      retainedAttachmentIds: Array.isArray(payload.retainedAttachmentIds)
        ? payload.retainedAttachmentIds
        : undefined,
      hasPendingAttachments: pendingFiles.length > 0,
      activityHistory: [
        ...(target.activityHistory || []),
        { timestamp: nowLabel, text: historyText },
      ],
    };

    if (authToken) {
      let savedMeeting = await updateMeetingRequest(authToken, updatedMeetingPayload);
      for (const item of pendingFiles) {
        const uploadRes = await uploadMeetingAttachment(
          authToken,
          savedMeeting.id,
          item.file,
          (pct) => onUploadProgress?.(item.tempId, pct),
        );
        if (uploadRes?.meeting) {
          savedMeeting = uploadRes.meeting;
        }
      }
      updateMeetingsState((prev) =>
        prev.map((m) => (m.id === savedMeeting.id ? savedMeeting : m)),
      );
      setFormState((prev) => ({ ...prev, isOpen: false }));
      showSuccess(
        isReschedule
          ? `"${savedMeeting.title}" marked as Rescheduled for ${formatFullDate(savedMeeting.date)}.`
          : `Updated "${savedMeeting.title}" details.`,
      );
      return;
    }

    onMeetingsChange((prev) =>
      prev.map((m) => (m.id === target.id ? updatedMeetingPayload : m)),
    );

    setFormState((prev) => ({ ...prev, isOpen: false }));
    showSuccess(
      isReschedule
        ? `"${payload.title}" marked as Rescheduled for ${formatFullDate(payload.date)}.`
        : `Updated "${payload.title}" details.`,
    );
  };

  const handleMarkCompleted = (meeting) => {
    if (meeting.date > MEETINGS_REFERENCE_TODAY) {
      setFeedback({
        type: 'error',
        message: 'Future meetings cannot be marked as completed before their scheduled date.',
      });
      return;
    }
    const nowLabel = formatTimestampNow();
    onMeetingsChange((prev) =>
      prev.map((m) =>
        m.id === meeting.id
          ? {
              ...m,
              status: 'Completed',
              activityHistory: [
                ...(m.activityHistory || []),
                {
                  timestamp: nowLabel,
                  text: `Marked as Completed by ${currentUser?.name || 'Organizer'}.`,
                },
              ],
            }
          : m,
      ),
    );
    showSuccess(`"${meeting.title}" marked as Completed.`);
  };

  const handleDeleteMeeting = async (meeting) => {
    if (!meeting) return;
    if (authToken) {
      try {
        await deleteMeetingRequest(authToken, meeting.id);
      } catch (error) {
        setFeedback({ type: 'error', message: error.message || 'Failed to delete meeting.' });
        return;
      }
    }
    updateMeetingsState((prev) => prev.filter((m) => m.id !== meeting.id));
    setSelectedMeetingId(null);
    showSuccess(`Deleted "${meeting.title}".`);
  };

  const handleConfirmCancel = (meeting, reason) => {
    const nowLabel = formatTimestampNow();
    onMeetingsChange((prev) =>
      prev.map((m) =>
        m.id === meeting.id
          ? {
              ...m,
              status: 'Cancelled',
              cancellationReason: reason,
              activityHistory: [
                ...(m.activityHistory || []),
                {
                  timestamp: nowLabel,
                  text: `Cancelled by ${currentUser?.name || 'Organizer'}${reason ? `: ${reason}` : '.'}`,
                },
              ],
            }
          : m,
      ),
    );
    setCancellingMeeting(null);
    showSuccess(`Cancelled "${meeting.title}" and logged cancellation history.`);
  };

  const handleSaveNotes = (meetingId, notes) => {
    const nowLabel = formatTimestampNow();
    onMeetingsChange((prev) =>
      prev.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              notes,
              activityHistory: [
                ...(m.activityHistory || []),
                {
                  timestamp: nowLabel,
                  text: `Meeting notes updated by ${currentUser?.name || 'Organizer'}.`,
                },
              ],
            }
          : m,
      ),
    );
  };

  const handleAddActionItem = (meetingId, text) => {
    const itemId = `act-${Date.now()}`;
    onMeetingsChange((prev) =>
      prev.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              actionItems: [...(m.actionItems || []), { id: itemId, text, done: false }],
            }
          : m,
      ),
    );
  };

  const handleToggleActionItem = (meetingId, itemId) => {
    onMeetingsChange((prev) =>
      prev.map((m) =>
        m.id === meetingId
          ? {
              ...m,
              actionItems: (m.actionItems || []).map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item,
              ),
            }
          : m,
      ),
    );
  };

  const renderMeetingSection = (title, subtitle, items) => (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-semibold text-[#292929]">{title}</h3>
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E4E1E0] px-2 text-[11px] font-semibold text-[#292929]">
            {items.length}
          </span>
        </div>
        {subtitle && <span className="text-[11px] text-[#666662]">{subtitle}</span>}
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[14px]">
          {items.map((meeting) => (
            <MeetingCard
              key={meeting.id}
              meeting={meeting}
              canModify={canModifyMeeting(meeting)}
              onSelect={(mtg) => setSelectedMeetingId(mtg.id)}
              onEdit={openEditDrawer}
              onReschedule={openRescheduleDrawer}
              onMarkCompleted={handleMarkCompleted}
              onRequestCancel={(mtg) => setCancellingMeeting(mtg)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-[14px] border border-dashed border-[#E4E1E0] bg-white/70 px-4 py-6 text-center">
          <p className="text-[12px] text-[#666662]">No meetings in this section for your current filters.</p>
        </div>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Page Heading & Primary Action */}
      <section
        aria-label="Meetings page header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            Meetings
          </h2>
          <p className="mt-1 text-[12px] text-[#666662]">
            Schedule and coordinate internal, employee, and client meetings across teams.
          </p>
        </div>

        {!isClient && (
          <button
            type="button"
            onClick={() => openScheduleDrawer(MEETINGS_REFERENCE_TODAY)}
            className="inline-flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <IconPlus className="w-[15px] h-[15px] text-[#F5D66F]" />
            <span>{isEmployee ? 'Request Meeting' : 'Schedule Meeting'}</span>
          </button>
        )}
      </section>

      {/* Feedback Banner */}
      {meetingsLoadError && (
        <div role="alert" className="rounded-[14px] border border-[#E6B8B8] bg-[#FBE4E4] px-4 py-3 text-[12px] text-[#8E2A2A]">
          Meeting API error: {meetingsLoadError}
        </div>
      )}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-[14px] border px-4 py-2.5 text-[12px] ${feedback.type === 'error' ? 'border-[#E6B8B8] bg-[#FBE4E4] text-[#8E2A2A]' : 'border-[#C3DEC9] bg-[#D7E8DC]/55 text-[#1F4A2E]'}`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-[#1F4A2E] hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* Compact KPI Summary Cards */}
      <section
        aria-label="Meetings summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="Today's Meetings"
          value={metrics.todayCount}
          subtitle="Scheduled for Dec 18"
          tone="blue"
          icon={<IconMeetings className="w-[18px] h-[18px]" />}
          onClick={() => {
            setStatusFilter('all');
            setDateFilter('today');
            setViewMode('list');
          }}
        />
        <KpiCard
          title="Upcoming"
          value={metrics.upcomingCount}
          subtitle="Scheduled or rescheduled ahead"
          tone="lavender"
          icon={<IconCalendar className="w-[18px] h-[18px]" />}
          onClick={() => {
            setStatusFilter('all');
            setDateFilter('upcoming');
            setViewMode('list');
          }}
        />
        <KpiCard
          title="Completed"
          value={metrics.completedCount}
          subtitle="Sessions wrapped with notes"
          tone="yellow"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          onClick={() => {
            setDateFilter('all');
            setStatusFilter('Completed');
            setIncludePrevious(true);
            setViewMode('list');
          }}
        />
        <KpiCard
          title="Cancelled"
          value={metrics.cancelledCount}
          subtitle="Deferred or cancelled sessions"
          tone="beige"
          icon={<IconAttendance className="w-[18px] h-[18px]" />}
          onClick={() => {
            setDateFilter('all');
            setStatusFilter('Cancelled');
            setIncludePrevious(true);
            setViewMode('list');
          }}
        />
      </section>

      {/* Toolbar: Search, Filters, View Switcher */}
      <section
        aria-label="Meetings search and filter toolbar"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Search + Mobile Filter Trigger */}
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0">
              <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search meetings by title, organizer, client, or location..."
                aria-label="Search meetings"
                className="h-[38px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilters((prev) => !prev)}
              className="lg:hidden inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] cursor-pointer"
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

          {/* Right side: Previous Toggle + View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 shrink-0">
            {viewMode === 'list' && (
              <button
                type="button"
                onClick={() => setIncludePrevious((prev) => !prev)}
                aria-pressed={includePrevious}
                className={[
                  'inline-flex h-[36px] items-center rounded-[24px] border px-3.5 text-[12px] font-medium transition-colors cursor-pointer',
                  includePrevious
                    ? 'border-[#292929] bg-[#F5D66F]/55 text-[#292929]'
                    : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
                ].join(' ')}
              >
                {includePrevious ? 'Showing Previous' : 'Show Previous'}
              </button>
            )}

            <div
              role="group"
              aria-label="Meetings view mode"
              className="inline-flex rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={[
                  'inline-flex h-[30px] items-center gap-1.5 rounded-[20px] px-3 text-[12px] font-medium transition-colors cursor-pointer',
                  viewMode === 'list'
                    ? 'bg-[#292929] text-white'
                    : 'text-[#52524E] hover:text-[#292929]',
                ].join(' ')}
              >
                <IconList className="w-[14px] h-[14px]" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                aria-pressed={viewMode === 'calendar'}
                className={[
                  'inline-flex h-[30px] items-center gap-1.5 rounded-[20px] px-3 text-[12px] font-medium transition-colors cursor-pointer',
                  viewMode === 'calendar'
                    ? 'bg-[#292929] text-white'
                    : 'text-[#52524E] hover:text-[#292929]',
                ].join(' ')}
              >
                <IconCalendar className="w-[14px] h-[14px]" />
                <span>Calendar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dropdown Filters */}
        <div
          className={[
            showMobileFilters ? 'grid' : 'hidden lg:flex',
            'grid-cols-1 sm:grid-cols-3 lg:flex-wrap lg:items-center gap-2 pt-1',
          ].join(' ')}
        >
          <select
            aria-label="Filter by meeting type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            <option value="all">All Meeting Types</option>
            {MEETING_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by meeting status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {MEETING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="hidden lg:flex items-center gap-3 ml-auto text-[11px] text-[#52524E]">
            {Object.values(MEETING_TYPE_META).map((meta) => (
              <span key={meta.label} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                {meta.label}
              </span>
            ))}
          </div>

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

      {/* Main Content: List View (Default) or Calendar View */}
      {viewMode === 'list' ? (
        <div className="space-y-6">
          {statusFilter !== 'Cancelled' &&
            dateFilter !== 'upcoming' &&
            dateFilter !== 'previous' &&
            renderMeetingSection(
              "Today's Meetings",
              formatFullDate(MEETINGS_REFERENCE_TODAY),
              groupedMeetings.today,
            )}

          {statusFilter !== 'Cancelled' &&
            dateFilter !== 'today' &&
            dateFilter !== 'previous' &&
            renderMeetingSection(
              'Upcoming Meetings',
              'Sorted chronologically',
              groupedMeetings.upcoming,
            )}

          {statusFilter !== 'Cancelled' &&
            showPreviousEffective &&
            dateFilter !== 'today' &&
            dateFilter !== 'upcoming' &&
            renderMeetingSection(
              'Previous Meetings',
              'Past scheduled & completed sessions',
              groupedMeetings.previous,
            )}

          {(statusFilter === 'Cancelled' || showPreviousEffective) &&
            dateFilter !== 'today' &&
            dateFilter !== 'upcoming' &&
            renderMeetingSection(
              'Cancelled Meetings',
              'Meetings cancelled with recorded reason',
              groupedMeetings.cancelled,
            )}

          {filteredMeetings.length === 0 && (
            <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
              <p className="text-[14px] font-semibold text-[#292929]">No meetings found</p>
              <p className="mt-1 text-[12px] text-[#666662]">
                Adjust your search or filters, or schedule a new meeting.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 h-[34px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <MeetingCalendarView
          meetings={filteredMeetings}
          onSelectMeeting={(mtg) => setSelectedMeetingId(mtg.id)}
          onScheduleForDate={(dateStr) => openScheduleDrawer(dateStr)}
        />
      )}

      {/* Schedule / Edit / Reschedule Drawer */}
      <MeetingFormDrawer
        isOpen={formState.isOpen}
        drawerMode={formState.mode}
        meeting={formState.meeting}
        initialDate={formState.initialDate}
        meetings={visibleMeetings}
        employees={visibleEmployees}
        participantOptions={isTeamLead ? meetingParticipantOptions : undefined}
        participantOptionsError={isTeamLead ? participantOptionsError : ''}
        teams={visibleTeams}
        clients={visibleClients}
        projects={projects}
        currentUser={currentUser}
        onClose={() => setFormState((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={handleSaveMeetingForm}
      />

      {/* Meeting Details Drawer */}
      <MeetingDetailsDrawer
        meeting={selectedMeeting}
        employees={meetingParticipantOptions.length ? meetingParticipantOptions : employees}
        authToken={authToken}
        canModify={canModifyMeeting(selectedMeeting)}
        onClose={() => {
          setSelectedMeetingId(null);
          if (openMeetingIdSignal) onConsumeMeetingIdSignal?.();
        }}
        onEdit={openEditDrawer}
        onReschedule={openRescheduleDrawer}
        onMarkCompleted={handleMarkCompleted}
        onRequestCancel={(mtg) => setCancellingMeeting(mtg)}
        onDelete={handleDeleteMeeting}
        onSaveNotes={handleSaveNotes}
        onAddActionItem={handleAddActionItem}
        onToggleActionItem={handleToggleActionItem}
      />

      {/* Cancel Meeting Confirmation Modal */}
      <MeetingCancelModal
        meeting={cancellingMeeting}
        onClose={() => setCancellingMeeting(null)}
        onConfirmCancel={handleConfirmCancel}
      />
    </div>
  );
}
