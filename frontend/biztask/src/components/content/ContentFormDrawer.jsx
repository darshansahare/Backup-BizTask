import { useEffect, useMemo, useState } from 'react';
import { getTodayDateStr } from '../../utils/dateTime';
import {
  CONTENT_PLATFORMS,
  CONTENT_REFERENCE_TODAY,
  CONTENT_STATUSES,
  CONTENT_TYPES,
  validateContentForm,
} from '../../data/contentCalendarData';
import { IconClose, IconPaperclip, IconUpload } from '../icons/NavIcons';

function buildInitialForm(item, initialDate, clients, projects) {
  if (item) {
    return {
      title: item.title || '',
      clientId: item.clientId || '',
      projectId: item.projectId || '',
      platform: item.platform || 'Instagram',
      contentType: item.contentType || 'Post',
      teamId: item.teamId || '',
      assignedEmployeeId: item.assignedEmployeeId || '',
      linkedTaskId: item.linkedTaskId || '',
      publishDate: item.publishDate || CONTENT_REFERENCE_TODAY,
      publishTime: item.publishTime || '11:00',
      caption: item.caption || '',
      attachments: [...(item.attachments || [])],
      status: item.status || 'Draft',
      internalNotes: item.internalNotes || '',
    };
  }

  const defaultClientId = clients[0]?.id || '';
  const defaultProject = projects.find((project) => project.clientId === defaultClientId);

  return {
    title: '',
    clientId: defaultClientId,
    projectId: defaultProject?.id || '',
    platform: 'Instagram',
    contentType: 'Post',
    teamId: defaultProject?.teamId || '',
    assignedEmployeeId: '',
    linkedTaskId: '',
    publishDate: initialDate || CONTENT_REFERENCE_TODAY,
    publishTime: '11:00',
    caption: '',
    attachments: [],
    status: 'Draft',
    internalNotes: '',
  };
}

function formatFileSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Right-side drawer (full-screen on mobile) for Create Content, Edit Content, and Reschedule.
 */
export default function ContentFormDrawer({
  isOpen,
  drawerMode = 'create', // 'create' | 'edit' | 'reschedule'
  item = null,
  initialDate = CONTENT_REFERENCE_TODAY,
  clients,
  projects = [],
  teams,
  employees,
  tasks,
  onClose,
  onSubmit,
}) {
  if (!isOpen) return null;
  return (
    <ContentFormDrawerContent
      key={`${drawerMode}-${item?.id || 'new'}-${initialDate}`}
      drawerMode={drawerMode}
      item={item}
      initialDate={initialDate}
      clients={clients}
      projects={projects}
      teams={teams}
      employees={employees}
      tasks={tasks}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function ContentFormDrawerContent({
  drawerMode,
  item,
  initialDate,
  clients,
  projects,
  teams,
  employees,
  tasks,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(() => buildInitialForm(item, initialDate, clients, projects));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const filteredProjects = useMemo(() => {
    if (!form.clientId) return projects;
    return projects.filter((project) => project.clientId === form.clientId);
  }, [form.clientId, projects]);

  const eligibleEmployees = useMemo(() => {
    const active = employees.filter(
      (e) => e.status === 'Active' && (e.role === 'Employee' || e.role === 'Team Lead'),
    );
    if (!form.teamId) return active;
    const teamFiltered = active.filter((e) => e.teamId === form.teamId);
    return teamFiltered.length > 0 ? teamFiltered : active;
  }, [employees, form.teamId]);

  const linkableTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (form.clientId && t.clientId && t.clientId !== form.clientId) return false;
      if (form.projectId && t.projectId && t.projectId !== form.projectId) return false;
      return true;
    });
  }, [tasks, form.clientId, form.projectId]);

  const selectedLinkedTask = useMemo(
    () => tasks.find((t) => t.id === form.linkedTaskId) || null,
    [tasks, form.linkedTaskId],
  );

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'clientId') {
        const validProjects = projects.filter((project) => project.clientId === value);
        if (!validProjects.some((p) => p.id === next.projectId)) {
          next.projectId = validProjects[0]?.id || '';
        }
        next.linkedTaskId = '';
      }
      if (field === 'teamId') {
        const inTeam = employees.some(
          (e) => e.id === next.assignedEmployeeId && (!value || e.teamId === value),
        );
        if (!inTeam) next.assignedEmployeeId = '';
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

  const handleMediaUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');
      const kind = isImage ? 'image' : isVideo ? 'video' : 'file';

      if (isImage || isVideo) {
        const reader = new FileReader();
        reader.onload = () => {
          setForm((prev) => ({
            ...prev,
            attachments: [
              ...prev.attachments,
              {
                id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: file.name,
                size: formatFileSize(file.size),
                kind,
                previewUrl: typeof reader.result === 'string' ? reader.result : '',
              },
            ],
          }));
        };
        reader.readAsDataURL(file);
      } else {
        setForm((prev) => ({
          ...prev,
          attachments: [
            ...prev.attachments,
            {
              id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name,
              size: formatFileSize(file.size),
              kind: 'file',
              previewUrl: '',
            },
          ],
        }));
      }
    });
    e.target.value = '';
  };

  const removeAttachment = (attId) => {
    setForm((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.id !== attId),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateContentForm(form, selectedLinkedTask);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const clientObj = clients.find((c) => c.id === form.clientId) || null;
    const projectObj = projects.find((project) => project.id === form.projectId) || null;
    const teamObj = teams.find((t) => t.id === form.teamId) || null;
    const empObj = employees.find((emp) => emp.id === form.assignedEmployeeId) || null;

    onSubmit({
      ...form,
      title: form.title.trim(),
      caption: form.caption.trim(),
      internalNotes: form.internalNotes.trim(),
      clientName: clientObj?.companyName || '',
      projectName: projectObj?.name || projectObj?.projectName || '',
      teamName: teamObj?.name || '',
      assignedEmployeeName: empObj?.fullName || '',
      linkedTaskId: form.linkedTaskId || null,
    });
  };

  const heading =
    drawerMode === 'reschedule'
      ? 'Reschedule Content'
      : drawerMode === 'edit'
        ? 'Edit Content Record'
        : 'Create Content';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[560px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-center justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div>
            <h2 className="text-[18px] font-semibold text-[#292929]">{heading}</h2>
            <p className="text-[12px] text-[#666662]">
              Plan publishing schedules and creative assets across portals.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close content form drawer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Title */}
          <div>
            <label htmlFor="cnt-title" className="block text-[12px] font-medium text-[#292929] mb-1">
              Content Title <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="cnt-title"
              type="text"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., Northstar Holiday Carousel — Part 2"
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.title && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.title}</p>}
          </div>

          {/* Client & Associated Project */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cnt-client" className="block text-[12px] font-medium text-[#292929] mb-1">
                Client <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="cnt-client"
                value={form.clientId}
                onChange={(e) => updateField('clientId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                <option value="">Select client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
              {errors.clientId && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.clientId}</p>}
            </div>

            <div>
              <label htmlFor="cnt-project" className="block text-[12px] font-medium text-[#292929] mb-1">
                Associated Project
              </label>
              <select
                id="cnt-project"
                value={form.projectId}
                onChange={(e) => updateField('projectId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                <option value="">General client schedule</option>
                {filteredProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || p.projectName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Platform & Content Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cnt-platform" className="block text-[12px] font-medium text-[#292929] mb-1">
                Publishing Platform <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="cnt-platform"
                value={form.platform}
                onChange={(e) => updateField('platform', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                {CONTENT_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              {errors.platform && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.platform}</p>}
            </div>

            <div>
              <label htmlFor="cnt-type" className="block text-[12px] font-medium text-[#292929] mb-1">
                Content Type <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="cnt-type"
                value={form.contentType}
                onChange={(e) => updateField('contentType', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                {CONTENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {errors.contentType && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.contentType}</p>
              )}
            </div>
          </div>

          {/* Team & Assigned Employee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cnt-team" className="block text-[12px] font-medium text-[#292929] mb-1">
                Assigned Team
              </label>
              <select
                id="cnt-team"
                value={form.teamId}
                onChange={(e) => updateField('teamId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                <option value="">Select team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cnt-employee" className="block text-[12px] font-medium text-[#292929] mb-1">
                Assigned Employee
              </label>
              <select
                id="cnt-employee"
                value={form.assignedEmployeeId}
                onChange={(e) => updateField('assignedEmployeeId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                <option value="">Unassigned / Team Pool</option>
                {eligibleEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Publish Date, Time & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cnt-date" className="block text-[12px] font-medium text-[#292929] mb-1">
                Publish Date <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="cnt-date"
                type="date"
                min={form.status === 'Published' ? undefined : getTodayDateStr()}
                value={form.publishDate}
                onChange={(e) => updateField('publishDate', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {errors.publishDate && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.publishDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="cnt-time" className="block text-[12px] font-medium text-[#292929] mb-1">
                Publish Time <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="cnt-time"
                type="time"
                value={form.publishTime}
                onChange={(e) => updateField('publishTime', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {errors.publishTime && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.publishTime}</p>
              )}
            </div>

            <div>
              <label htmlFor="cnt-status" className="block text-[12px] font-medium text-[#292929] mb-1">
                Status <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="cnt-status"
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
              >
                {CONTENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {errors.status && (
            <p role="alert" className="rounded-[10px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3 py-2 text-[11px] text-[#8E2A2A]">
              {errors.status}
            </p>
          )}

          {/* Optional Linked Task for Approval Guardrail */}
          <div>
            <label htmlFor="cnt-linked-task" className="block text-[12px] font-medium text-[#292929] mb-1">
              Linked Task (Approval Sync)
            </label>
            <select
              id="cnt-linked-task"
              value={form.linkedTaskId}
              onChange={(e) => updateField('linkedTaskId', e.target.value)}
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
            >
              <option value="">No linked task</option>
              {linkableTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.title} ({t.status})
                </option>
              ))}
            </select>
            {selectedLinkedTask && selectedLinkedTask.clientApprovalRequired && (
              <p className="mt-1 text-[11px] text-[#52524E]">
                Linked task requires client approval ({selectedLinkedTask.status}). Approved/Scheduled/Published
                states require task completion first.
              </p>
            )}
          </div>

          {/* Caption / Description */}
          <div>
            <label htmlFor="cnt-caption" className="block text-[12px] font-medium text-[#292929] mb-1">
              Caption / Content Description <span className="text-[#8E2A2A]">*</span>
            </label>
            <textarea
              id="cnt-caption"
              rows={3}
              value={form.caption}
              onChange={(e) => updateField('caption', e.target.value)}
              placeholder="Write publish copy, CTA, hashtags, or article summary..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2.5 text-[13px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.caption && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.caption}</p>}
          </div>

          {/* Media Attachments + Preview */}
          <div>
            <label className="block text-[12px] font-medium text-[#292929] mb-1">
              Media Attachments
            </label>
            <label className="flex items-center justify-center gap-2 rounded-[12px] border border-dashed border-[#C9C5C0] bg-[#F8F8F6] px-4 py-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer">
              <IconUpload className="w-[15px] h-[15px]" />
              <span>Upload image, video, or creative brief</span>
              <input
                type="file"
                multiple
                accept="image/*,video/*,.pdf"
                onChange={handleMediaUpload}
                className="sr-only"
              />
            </label>

            {form.attachments.length > 0 && (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {form.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/65 p-2 flex flex-col gap-2"
                  >
                    {att.kind === 'image' && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="h-28 w-full rounded-[8px] object-cover border border-[#E4E1E0] bg-white"
                      />
                    ) : att.kind === 'video' && att.previewUrl ? (
                      <video
                        src={att.previewUrl}
                        controls
                        className="h-28 w-full rounded-[8px] bg-black"
                      />
                    ) : (
                      <div className="flex h-20 items-center justify-center rounded-[8px] bg-white border border-[#E4E1E0] text-[#52524E]">
                        <IconPaperclip className="w-[18px] h-[18px]" />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-medium text-[#292929]">{att.name}</p>
                        <p className="text-[10px] text-[#666662]">{att.size}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        aria-label={`Remove ${att.name}`}
                        className="shrink-0 text-[11px] font-medium text-[#8E2A2A] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Internal Notes */}
          <div>
            <label htmlFor="cnt-notes" className="block text-[12px] font-medium text-[#292929] mb-1">
              Internal Notes (Hidden from Client Portal)
            </label>
            <textarea
              id="cnt-notes"
              rows={2}
              value={form.internalNotes}
              onChange={(e) => updateField('internalNotes', e.target.value)}
              placeholder="Internal production comments, asset links, or handoff reminders..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
          </div>

          <p className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[11px] text-[#52524E]">
            Calendar records manage schedules and approvals only; external social media accounts are
            not auto-published. Updates sync via Socket.IO upon backend integration.
          </p>

          <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white pt-3 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              {drawerMode === 'reschedule'
                ? 'Save Reschedule'
                : drawerMode === 'edit'
                  ? 'Save Changes'
                  : 'Create Content'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
