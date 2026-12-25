import { useEffect, useMemo, useRef, useState } from 'react';
import { getTodayDateStr, isPastDateTime } from '../../utils/dateTime';
import {
  findOverlappingMeetings,
  formatAttachmentSize,
  formatTime12h,
  getAttachmentExtension,
  MAX_MEETING_ATTACHMENTS,
  MEETING_ATTACHMENT_ACCEPT,
  MEETING_MODES,
  MEETING_TYPES,
  MEETINGS_REFERENCE_TODAY,
  REMINDER_OPTIONS,
  validateMeetingAttachmentFile,
  validateMeetingForm,
} from '../../data/meetingsData';

const ONE_HOUR_SLOTS = Array.from({ length: 11 }, (_, idx) => {
  const startHour = 9 + idx;
  const endHour = startHour + 1;
  const startTime = `${String(startHour).padStart(2, '0')}:00`;
  const endTime = `${String(endHour).padStart(2, '0')}:00`;
  return {
    startTime,
    endTime,
    label: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
  };
});
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconClose, IconPaperclip, IconSearch, IconTrash } from '../icons/NavIcons';

function resolveOrganizerEmployeeId(currentUser, employees = []) {
  const matched = employees.find(
    (e) =>
      e.id === currentUser?.id ||
      (currentUser?.name && e.fullName.toLowerCase() === currentUser.name.toLowerCase()),
  );
  return matched ? matched.id : 'EMP-1001';
}

function buildInitialForm(meeting, mode, initialDate, currentUser, employees, teams) {
  if (meeting) {
    return {
      title: meeting.title || '',
      type: meeting.type || 'Internal',
      agenda: meeting.agenda || '',
      date: meeting.date || MEETINGS_REFERENCE_TODAY,
      startTime: meeting.startTime || '10:00',
      endTime: meeting.endTime || '11:00',
      participantIds: [...(meeting.participantIds || [])],
      clientId: meeting.clientId || '',
      projectId: meeting.projectId || '',
      teamId: meeting.teamId || '',
      mode: meeting.mode || 'Online',
      meetingLink: meeting.meetingLink || '',
      location: meeting.location || '',
      reminder: meeting.reminder || '15 minutes before',
      rescheduleReason: '',
    };
  }

  return {
    title: '',
    type: 'Internal',
    agenda: '',
    date: initialDate || MEETINGS_REFERENCE_TODAY,
    startTime: '11:00',
    endTime: '12:00',
    participantIds: [resolveOrganizerEmployeeId(currentUser, employees)],
    clientId: '',
    projectId: '',
    teamId: currentUser?.role === 'team_lead' ? teams[0]?.id || '' : '',
    mode: 'Online',
    meetingLink: '',
    location: '',
    reminder: '15 minutes before',
    rescheduleReason: '',
  };
}

/**
 * Right-side drawer (full-screen on mobile) for Schedule Meeting, Edit Meeting, and Reschedule.
 */
export default function MeetingFormDrawer({
  isOpen,
  drawerMode = 'create', // 'create' | 'edit' | 'reschedule'
  meeting = null,
  initialDate = MEETINGS_REFERENCE_TODAY,
  meetings,
  employees,
  participantOptions,
  participantOptionsError = '',
  teams,
  clients,
  projects = [],
  currentUser,
  onClose,
  onSubmit,
}) {
  if (!isOpen) return null;
  return (
    <MeetingFormDrawerContent
      key={`${drawerMode}-${meeting?.id || 'new'}-${initialDate}`}
      drawerMode={drawerMode}
      meeting={meeting}
      initialDate={initialDate}
      meetings={meetings}
      employees={employees}
      participantOptions={participantOptions}
      participantOptionsError={participantOptionsError}
      teams={teams}
      clients={clients}
      projects={projects}
      currentUser={currentUser}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function MeetingFormDrawerContent({
  drawerMode,
  meeting,
  initialDate,
  meetings,
  employees,
  participantOptions = [],
  participantOptionsError = '',
  teams,
  clients,
  projects = [],
  currentUser,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(() =>
    buildInitialForm(meeting, drawerMode, initialDate, currentUser, employees, teams),
  );
  const [participantSearch, setParticipantSearch] = useState('');
  const [errors, setErrors] = useState({});
  const [retainedAttachments, setRetainedAttachments] = useState(() =>
    Array.isArray(meeting?.attachments) ? meeting.attachments : [],
  );
  const [pendingFiles, setPendingFiles] = useState([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Active'),
    [employees],
  );

  const employeeMap = useMemo(
    () => new Map([...employees, ...participantOptions].map((e) => [e.id, e])),
    [employees, participantOptions],
  );

  const participantDirectory = useMemo(() => {
    if (participantOptions.length) return participantOptions;
    return activeEmployees.map((emp) => ({ ...emp, role: emp.role || 'Employee' }));
  }, [participantOptions, activeEmployees]);

  const availableProjects = useMemo(() => {
    if (!form.clientId) return projects;
    return projects.filter((p) => p.clientId === form.clientId);
  }, [projects, form.clientId]);

  const filteredCandidates = useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    return participantDirectory.filter((emp) => {
      if (!q) return true;
      return (
        String(emp.fullName || '').toLowerCase().includes(q) ||
        String(emp.department || '').toLowerCase().includes(q) ||
        String(emp.designation || '').toLowerCase().includes(q) ||
        String(emp.role || '').toLowerCase().includes(q) ||
        String(emp.id || '').toLowerCase().includes(q)
      );
    });
  }, [participantDirectory, participantSearch]);

  const overlaps = useMemo(
    () => findOverlappingMeetings(meetings, form, meeting?.id || null, participantDirectory),
    [meetings, form, meeting?.id, participantDirectory],
  );

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'clientId') {
        const validProjects = projects.filter((p) => p.clientId === value);
        if (next.projectId && !validProjects.some((p) => p.id === next.projectId)) {
          next.projectId = '';
        }
      }
      if (field === 'type' && value !== 'Client' && prev.type === 'Client') {
        // Keep clientId optional for Internal/Employee unless cleared manually
      }
      return next;
    });
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const toggleParticipant = (empId) => {
    setForm((prev) => {
      const exists = prev.participantIds.includes(empId);
      const nextIds = exists
        ? prev.participantIds.filter((id) => id !== empId)
        : [...prev.participantIds, empId];
      return { ...prev, participantIds: nextIds };
    });
    if (errors.participantIds) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.participantIds;
        return copy;
      });
    }
  };

  const handleAddTeamMembers = () => {
    if (!form.teamId) return;
    const teamEmpIds = activeEmployees
      .filter((e) => e.teamId === form.teamId)
      .map((e) => e.id);
    if (teamEmpIds.length === 0) return;

    setForm((prev) => {
      const merged = Array.from(new Set([...prev.participantIds, ...teamEmpIds]));
      return { ...prev, participantIds: merged };
    });
    if (errors.participantIds) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.participantIds;
        return copy;
      });
    }
  };

  const handleAddFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setAttachmentError('');

    const nextPending = [...pendingFiles];
    const nextErrors = [];
    for (const file of incoming) {
      if (retainedAttachments.length + nextPending.length >= MAX_MEETING_ATTACHMENTS) {
        nextErrors.push(`Maximum ${MAX_MEETING_ATTACHMENTS} attachments allowed per meeting.`);
        break;
      }
      const err = validateMeetingAttachmentFile(file);
      if (err) {
        nextErrors.push(err);
        continue;
      }
      const duplicate = nextPending.some(
        (p) => p.name === file.name && p.size === file.size,
      );
      if (duplicate) continue;
      nextPending.push({
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        name: file.name,
        size: file.size,
        ext: getAttachmentExtension(file.name).replace('.', '').toUpperCase() || 'FILE',
        progress: 0,
      });
    }

    setPendingFiles(nextPending);
    if (nextErrors.length) setAttachmentError(nextErrors[0]);
    if (errors.agenda) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.agenda;
        return copy;
      });
    }
  };

  const handleRemovePendingFile = (tempId) => {
    setPendingFiles((prev) => prev.filter((item) => item.tempId !== tempId));
    setAttachmentError('');
  };

  const handleRemoveRetainedAttachment = (attachmentId) => {
    setRetainedAttachments((prev) => prev.filter((item) => item.id !== attachmentId));
    setAttachmentError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError('');
    const totalAttachments = retainedAttachments.length + pendingFiles.length;
    const validationErrors = validateMeetingForm(form, {
      drawerMode,
      originalMeeting: meeting,
      hasAttachments: totalAttachments > 0,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const selectedClient = clients.find((c) => c.id === form.clientId) || null;
    const selectedProject =
      projects.find((p) => p.id === form.projectId) || null;
    const selectedTeam = teams.find((t) => t.id === form.teamId) || null;

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          ...form,
          title: form.title.trim(),
          agenda: form.agenda.trim(),
          meetingLink: form.mode === 'Online' ? form.meetingLink.trim() : '',
          location: form.mode === 'In-person' ? form.location.trim() : '',
          clientName: selectedClient?.companyName || '',
          projectName: selectedProject?.name || '',
          teamName: selectedTeam?.name || '',
          pendingFiles,
          retainedAttachmentIds: retainedAttachments.map((a) => a.id),
        },
        (tempId, pct) => {
          setPendingFiles((prev) =>
            prev.map((item) => (item.tempId === tempId ? { ...item, progress: pct } : item)),
          );
        },
      );
    } catch (err) {
      setSubmitError(err?.message || 'Unable to save meeting.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const headingLabel =
    drawerMode === 'reschedule'
      ? 'Reschedule Meeting'
      : drawerMode === 'edit'
        ? 'Edit Meeting'
        : 'Schedule Meeting';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={headingLabel}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[540px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div>
            <h2 className="text-[18px] font-semibold text-[#292929]">{headingLabel}</h2>
            <p className="text-[12px] text-[#666662]">
              {drawerMode === 'reschedule'
                ? 'Update scheduled date/time and log reschedule history.'
                : 'Coordinate internal, employee, or client sessions across BizTask.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close meeting drawer"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        {/* Scrollable Form */}
        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {drawerMode === 'reschedule' && (
            <div className="rounded-[12px] border border-[#E7C658] bg-[#F5D66F]/20 px-3.5 py-2.5 text-[12px] text-[#292929]">
              Rescheduling <span className="font-semibold">{meeting?.title}</span> will update
              its status to <span className="font-semibold">Rescheduled</span> and notify
              participants once Socket.IO notifications are connected.
            </div>
          )}

          {/* Title & Type */}
          <div>
            <label htmlFor="mtg-title" className="block text-[12px] font-medium text-[#292929] mb-1">
              Meeting Title <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="mtg-title"
              type="text"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., Q4 Brand Campaign Review"
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.title && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mtg-type" className="block text-[12px] font-medium text-[#292929] mb-1">
                Meeting Type <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="mtg-type"
                value={form.type}
                onChange={(e) => updateField('type', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                {MEETING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {errors.type && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.type}</p>}
            </div>

            <div>
              <label htmlFor="mtg-mode" className="block text-[12px] font-medium text-[#292929] mb-1">
                Meeting Mode <span className="text-[#8E2A2A]">*</span>
              </label>
              <div
                id="mtg-mode"
                role="group"
                aria-label="Meeting mode"
                className="grid grid-cols-2 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-1 h-[40px]"
              >
                {MEETING_MODES.map((m) => {
                  const selected = form.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateField('mode', m)}
                      className={[
                        'rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer',
                        selected ? 'bg-[#292929] text-white' : 'text-[#52524E] hover:text-[#292929]',
                      ].join(' ')}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Date & 1-Hour Time Slot */}
          <div className="space-y-3">
            <div>
              <label htmlFor="mtg-date" className="block text-[12px] font-medium text-[#292929] mb-1">
                Date <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="mtg-date"
                type="date"
                min={getTodayDateStr()}
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {errors.date && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.date}</p>}
            </div>

            <div>
              <span className="block text-[12px] font-medium text-[#292929] mb-1.5">
                1-Hour Time Slot <span className="text-[#8E2A2A]">*</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(ONE_HOUR_SLOTS.some(
                  (s) => s.startTime === form.startTime && s.endTime === form.endTime,
                )
                  ? ONE_HOUR_SLOTS
                  : [
                      ...(form.startTime && form.endTime
                        ? [
                            {
                              startTime: form.startTime,
                              endTime: form.endTime,
                              label: `${formatTime12h(form.startTime)} – ${formatTime12h(form.endTime)}`,
                            },
                          ]
                        : []),
                      ...ONE_HOUR_SLOTS,
                    ]
                ).map((slot) => {
                  const selected =
                    form.startTime === slot.startTime && form.endTime === slot.endTime;
                  const slotPast =
                    (drawerMode === 'create' || drawerMode === 'reschedule') &&
                    form.date &&
                    isPastDateTime(form.date, slot.startTime);
                  return (
                    <button
                      key={`${slot.startTime}-${slot.endTime}`}
                      type="button"
                      disabled={slotPast}
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          startTime: slot.startTime,
                          endTime: slot.endTime,
                        }));
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.startTime;
                          delete copy.endTime;
                          return copy;
                        });
                      }}
                      className={[
                        'h-[36px] rounded-[8px] border px-2 text-[11px] font-medium transition-colors',
                        selected
                          ? 'border-[#292929] bg-[#292929] text-[#F5D66F] cursor-pointer'
                          : slotPast
                            ? 'border-[#E4E1E0] bg-[#F8F8F6] text-[#A3A39E] cursor-not-allowed opacity-60'
                            : 'border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer',
                      ].join(' ')}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
              {(errors.startTime || errors.endTime) && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">
                  {errors.startTime || errors.endTime}
                </p>
              )}
            </div>
          </div>

          {drawerMode === 'reschedule' && (
            <div>
              <label
                htmlFor="mtg-reschedule-reason"
                className="block text-[12px] font-medium text-[#292929] mb-1"
              >
                Reschedule Note (optional)
              </label>
              <input
                id="mtg-reschedule-reason"
                type="text"
                value={form.rescheduleReason}
                onChange={(e) => updateField('rescheduleReason', e.target.value)}
                placeholder="e.g., Adjusted to accommodate client stakeholder availability"
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
            </div>
          )}

          {/* Overlapping Meeting Conflict Warning */}
          {overlaps.length > 0 && (
            <div
              role="alert"
              className="rounded-[12px] border border-[#D8A55A] bg-[#FCE1C8]/55 px-3.5 py-2.5 text-[12px] text-[#7A3519]"
            >
              <p className="font-semibold">Schedule Conflict Warning</p>
              <ul className="mt-1 space-y-1 text-[11px]">
                {overlaps.map((c) => (
                  <li key={c.meetingId}>
                    <span className="font-medium">{c.conflictingNames.join(', ')}</span> already
                    scheduled in <span className="font-medium">{c.title}</span> ({c.timeRange}).
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Online Link or Physical Location */}
          {form.mode === 'Online' ? (
            <div>
              <label htmlFor="mtg-link" className="block text-[12px] font-medium text-[#292929] mb-1">
                Meeting Link <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="mtg-link"
                type="url"
                value={form.meetingLink}
                onChange={(e) => updateField('meetingLink', e.target.value)}
                placeholder="https://meet.google.com/..."
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {errors.meetingLink && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.meetingLink}</p>
              )}
            </div>
          ) : (
            <div>
              <label
                htmlFor="mtg-location"
                className="block text-[12px] font-medium text-[#292929] mb-1"
              >
                Physical Location <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="mtg-location"
                type="text"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="e.g., Mumbai HQ · Boardroom B (4th Floor)"
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {errors.location && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.location}</p>
              )}
            </div>
          )}

          {/* Client, Project & Team Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mtg-client" className="block text-[12px] font-medium text-[#292929] mb-1">
                Associated Client {form.type === 'Client' && <span className="text-[#8E2A2A]">*</span>}
              </label>
              <select
                id="mtg-client"
                value={form.clientId}
                onChange={(e) => updateField('clientId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                <option value="">None / Internal</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
              {errors.clientId && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.clientId}</p>
              )}
            </div>

            <div>
              <label htmlFor="mtg-project" className="block text-[12px] font-medium text-[#292929] mb-1">
                Associated Project
              </label>
              <select
                id="mtg-project"
                value={form.projectId}
                onChange={(e) => updateField('projectId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                <option value="">Optional project</option>
                {availableProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mtg-team" className="block text-[12px] font-medium text-[#292929] mb-1">
                Associated Team
              </label>
              <div className="flex gap-2">
                <select
                  id="mtg-team"
                  value={form.teamId}
                  onChange={(e) => updateField('teamId', e.target.value)}
                  className="h-[40px] flex-1 min-w-0 rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
                >
                  <option value="">Optional team</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {form.teamId && (
                  <button
                    type="button"
                    onClick={handleAddTeamMembers}
                    className="h-[40px] shrink-0 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                  >
                    + Team
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="mtg-reminder"
                className="block text-[12px] font-medium text-[#292929] mb-1"
              >
                Reminder Preference
              </label>
              <select
                id="mtg-reminder"
                value={form.reminder}
                onChange={(e) => updateField('reminder', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Searchable Multi-Select Participants */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-[12px] font-medium text-[#292929]">
                Participants <span className="text-[#8E2A2A]">*</span>
              </label>
              <span className="text-[11px] text-[#666662]">
                {form.participantIds.length} selected
              </span>
            </div>

            {/* Selected participant chips */}
            {form.participantIds.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {form.participantIds.map((id) => {
                  const emp = employeeMap.get(id);
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E1E0] bg-[#F8F8F6] pl-2 pr-1.5 py-1 text-[11px] font-medium text-[#292929]"
                    >
                      <span>{emp ? `${emp.fullName} · ${emp.role || 'Employee'}` : id}</span>
                      <button
                        type="button"
                        onClick={() => toggleParticipant(id)}
                        aria-label={`Remove ${emp ? emp.fullName : id}`}
                        className="flex h-4 w-4 items-center justify-center rounded-[8px] text-[#666662] hover:bg-[#E4E1E0] hover:text-[#292929] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="rounded-[12px] border border-[#E4E1E0] bg-white overflow-hidden">
              <div className="relative border-b border-[#E4E1E0]">
                <IconSearch className="w-[14px] h-[14px] text-[#6E6E6B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                  placeholder="Search participants by name or role..."
                  aria-label="Search meeting participants"
                  className="h-[36px] w-full bg-[#F8F8F6]/60 pl-8 pr-3 text-[12px] text-[#292929] focus:outline-none"
                />
              </div>

              <div className="max-h-[168px] overflow-y-auto divide-y divide-[#E4E1E0]/70">
                {filteredCandidates.length > 0 ? (
                  filteredCandidates.map((emp) => {
                    const checked = form.participantIds.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className="flex items-center justify-between gap-2.5 px-3 py-2 hover:bg-[#F8F8F6] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleParticipant(emp.id)}
                            className="h-4 w-4 rounded border-[#C9C5C0] accent-[#292929]"
                          />
                          <EmployeeAvatar
                            name={emp.fullName}
                            initials={emp.initials}
                            avatarUrl={emp.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[12px] font-medium text-[#292929]">
                              {emp.fullName}
                            </p>
                            <p className="truncate text-[11px] text-[#666662]">
                              {[emp.role, emp.designation, emp.department].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] font-medium text-[#6E6E6B]">
                          {emp.role}
                        </span>
                      </label>
                    );
                  })
                ) : (
                  <p className="px-3 py-4 text-center text-[12px] text-[#666662]">
                    No eligible participants match &ldquo;{participantSearch}&rdquo;.
                  </p>
                )}
              </div>
            </div>
            {participantOptionsError && (
              <p className="mt-1 text-[11px] text-[#8E2A2A]" role="alert">{participantOptionsError}</p>
            )}
            {errors.participantIds && (
              <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.participantIds}</p>
            )}
          </div>

          {/* Agenda */}
          <div>
            <label htmlFor="mtg-agenda" className="block text-[12px] font-medium text-[#292929] mb-1">
              Agenda / Description{' '}
              {retainedAttachments.length + pendingFiles.length > 0 ? (
                <span className="text-[11px] font-normal text-[#666662]">(Optional with attachments)</span>
              ) : (
                <span className="text-[#8E2A2A]">*</span>
              )}
            </label>
            <textarea
              id="mtg-agenda"
              rows={3}
              value={form.agenda}
              onChange={(e) => updateField('agenda', e.target.value)}
              placeholder="Outline key discussion points and expected outcomes..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.agenda && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.agenda}</p>}
          </div>

          {/* Attachments */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[12px] font-medium text-[#292929]">
                Attachments{' '}
                <span className="text-[11px] font-normal text-[#666662]">
                  (PDF, DOC/X, XLS/X, PPT/X, PNG, JPG · Max 10 MB each)
                </span>
              </span>
              <span className="text-[11px] text-[#666662]">
                {retainedAttachments.length + pendingFiles.length}/{MAX_MEETING_ATTACHMENTS}
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                handleAddFiles(e.dataTransfer?.files);
              }}
              className={[
                'rounded-[14px] border border-dashed px-4 py-4 text-center transition-colors',
                isDraggingOver
                  ? 'border-[#292929] bg-[#F5D66F]/15'
                  : 'border-[#D5D1CF] bg-[#F8F8F6]/70',
              ].join(' ')}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={MEETING_ATTACHMENT_ACCEPT}
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
                aria-label="Upload meeting attachments"
              />
              <div className="flex flex-col items-center gap-1.5">
                <IconPaperclip className="w-[18px] h-[18px] text-[#52524E]" />
                <p className="text-[12px] text-[#52524E]">
                  Drag and drop files here, or{' '}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-[#292929] underline underline-offset-2 cursor-pointer"
                  >
                    browse files
                  </button>
                </p>
              </div>
            </div>

            {attachmentError && (
              <p role="alert" className="mt-1.5 text-[11px] text-[#8E2A2A]">
                {attachmentError}
              </p>
            )}

            {(retainedAttachments.length > 0 || pendingFiles.length > 0) && (
              <ul className="mt-2.5 space-y-2">
                {retainedAttachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-[#292929]">
                        {att.originalName}
                      </p>
                      <p className="text-[10px] text-[#666662]">
                        {getAttachmentExtension(att.originalName).replace('.', '').toUpperCase() || 'FILE'} ·{' '}
                        {formatAttachmentSize(att.fileSize)} · Saved
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleRemoveRetainedAttachment(att.id)}
                      aria-label={`Remove ${att.originalName}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#8E2A2A] hover:bg-[#FBE4E4]/70 cursor-pointer disabled:opacity-50"
                    >
                      <IconTrash className="w-[14px] h-[14px]" />
                    </button>
                  </li>
                ))}
                {pendingFiles.map((item) => (
                  <li
                    key={item.tempId}
                    className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-medium text-[#292929]">
                          {item.name}
                        </p>
                        <p className="text-[10px] text-[#666662]">
                          {item.ext} · {formatAttachmentSize(item.size)} ·{' '}
                          {isSubmitting ? `Uploading ${item.progress}%` : 'Ready to upload'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleRemovePendingFile(item.tempId)}
                        aria-label={`Remove ${item.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#8E2A2A] hover:bg-[#FBE4E4]/70 cursor-pointer disabled:opacity-50"
                      >
                        <IconTrash className="w-[14px] h-[14px]" />
                      </button>
                    </div>
                    {isSubmitting && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E4E1E0]">
                        <div
                          className="h-full bg-[#292929] transition-all duration-150"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {submitError && (
            <p role="alert" className="rounded-[12px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3.5 py-2 text-[11px] text-[#8E2A2A]">
              {submitError}
            </p>
          )}

          {/* Footer actions inside form */}
          <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white pt-3 pb-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-[38px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-[38px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer disabled:opacity-50"
            >
              {isSubmitting
                ? 'Saving...'
                : drawerMode === 'reschedule'
                  ? 'Save Reschedule'
                  : drawerMode === 'edit'
                    ? 'Save Changes'
                    : 'Schedule Meeting'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
