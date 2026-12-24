import { useMemo, useState } from 'react';
import { addDaysToDateStr, formatDisplayDate, formatTimestampInOrg, getTodayDateStr } from '../utils/dateTime';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBadge from '../components/dashboard/StatusBadge';
import {
  IconCheckCircle,
  IconClose,
  IconLock,
  IconPaperclip,
  IconPlus,
  IconReviews,
  IconSearch,
  IconTasks,
  IconTrash,
} from '../components/icons/NavIcons';
import { CLIENT_PROJECTS_MOCK } from '../data/clientManagementData';
import { createClientWorkRequest } from '../services/clientWorkRequestService';

function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Portal 05 — Client Work Requests Module (Task 5.2).
 * Clients submit requests into the Admin/Super Admin approval queue (`Pending Approval`).
 * Direct employee assignment or bypassing approval is strictly disabled.
 */
export default function ClientWorkRequestsPage({
  user,
  workRequests = [],
  tasks = [],
  onWorkRequestsChange,
  onLogActivity,
  onNotifyAdmins,
  apiToken = '',
}) {
  const clientId = user?.clientId || '';
  const companyName = user?.companyName || 'Northstar Retail';

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Form state
  const clientProjects = useMemo(
    () => {
      const projectMap = new Map();
      tasks.filter((task) => task.clientId === clientId && task.projectId && task.projectName)
        .forEach((task) => projectMap.set(task.projectId, { id: task.projectId, name: task.projectName, clientId }));
      return projectMap.size ? [...projectMap.values()] : CLIENT_PROJECTS_MOCK.filter((project) => project.clientId === clientId);
    },
    [clientId, tasks],
  );
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(() => clientProjects[0]?.id || '');
  const [description, setDescription] = useState('');
  const [requestedDeadline, setRequestedDeadline] = useState(() => addDaysToDateStr(getTodayDateStr(), 7));
  const [priority, setPriority] = useState('Medium');
  const [attachments, setAttachments] = useState([]);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const myRequests = useMemo(
    () => workRequests.filter((r) => r.clientId === clientId),
    [workRequests, clientId],
  );

  const normalizedMyRequests = useMemo(
    () =>
      myRequests.map((r) => ({
        ...r,
        status: r.status === 'Approved' ? 'Approved' : r.status === 'Rejected' ? 'Rejected' : 'Pending',
      })),
    [myRequests],
  );

  const counts = useMemo(
    () => ({
      total: normalizedMyRequests.length,
      pending: normalizedMyRequests.filter((r) => r.status === 'Pending').length,
      approved: normalizedMyRequests.filter((r) => r.status === 'Approved').length,
      rejected: normalizedMyRequests.filter((r) => r.status === 'Rejected').length,
    }),
    [normalizedMyRequests],
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedMyRequests.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (q) {
        const hay = `${req.id} ${req.title} ${req.projectName} ${req.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [normalizedMyRequests, statusFilter, searchQuery]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!title.trim()) nextErrors.title = 'Request title is required.';
    if (!description.trim()) nextErrors.description = 'Provide request details.';
    if (!requestedDeadline) nextErrors.requestedDeadline = 'Select a target deadline.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const nextNum =
      workRequests.reduce((max, r) => {
        const parsed = Number(String(r.id).replace('WR-', ''));
        return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
      }, 103) + 1;

    const pickedProj = clientProjects.find((p) => p.id === projectId) || clientProjects[0];
    const newReq = {
      id: `WR-${nextNum}`,
      clientId,
      clientName: companyName,
      projectId: pickedProj?.id || null,
      projectName: pickedProj?.name || 'General Retainer',
      title: title.trim(),
      description: description.trim(),
      requestedDeadline,
      priority,
      attachments,
      submittedAt: new Date().toISOString(),
      submittedDate: getTodayDateStr(),
      status: 'Pending',
      reviewNote: '',
      reviewerNote: '',
      linkedTaskId: null,
    };

    setIsSubmitting(true);
    let savedReq = newReq;
    try {
      if (apiToken) savedReq = await createClientWorkRequest(apiToken, newReq);
    } catch (error) {
      setNotice(error.message || 'Failed to submit work request.');
      setIsSubmitting(false);
      return;
    }
    onWorkRequestsChange((prev) => [savedReq, ...prev.filter((request) => request.id !== savedReq.id)]);

    onNotifyAdmins?.({
      category: 'Work Request',
      title: `New client work request: ${savedReq.id}`,
      detail: `${companyName} submitted "${savedReq.title}" for Admin/Super Admin approval.`,
      moduleRouteId: 'tasks',
      relatedRecordId: newReq.id,
      iconName: 'tasks',
    });

    onLogActivity?.({
      module: 'Task Management',
      moduleRouteId: 'tasks',
      activityType: 'Client Work Request',
      actionDescription: `${companyName} submitted work request ${savedReq.id} ("${savedReq.title}") for Admin approval.`,
      relatedEntityId: savedReq.id,
      outcome: 'Success',
    });

    setTitle('');
    setDescription('');
    setAttachments([]);
    setErrors({});
    setIsDrawerOpen(false);
    setNotice(
      `Work request ${savedReq.id} submitted. Status is Pending Approval until Super Admin or Admin assigns it to your team.`,
    );
    setIsSubmitting(false);
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header */}
      <section
        aria-label="Work Requests header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            Work Requests
          </h2>
          <p className="mt-1 text-[12px] text-[#666662]">
            Submit new deliverable requests for Admin approval and track progress across your projects.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className="inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer self-start sm:self-auto"
        >
          <IconPlus className="w-[14px] h-[14px] text-[#F5D66F]" />
          <span>New Request</span>
        </button>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-4 py-2.5 text-[12px] text-[#1F4A2E]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* KPIs */}
      <section
        aria-label="Work request summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="All Requests"
          value={counts.total}
          subtitle={companyName}
          tone="blue"
          icon={<IconTasks className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('all')}
        />
        <KpiCard
          title="Pending"
          value={counts.pending}
          subtitle="Awaiting Admin review"
          tone="yellow"
          icon={<IconReviews className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Pending')}
        />
        <KpiCard
          title="Approved"
          value={counts.approved}
          subtitle="Converted into team tasks"
          tone="green"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Approved')}
        />
        <KpiCard
          title="Rejected"
          value={counts.rejected}
          subtitle="Declined or out of scope"
          tone="rose"
          icon={<IconClose className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Rejected')}
        />
      </section>

      {/* Search & Status Filters */}
      <section className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'Pending', 'Approved', 'Rejected'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={[
                'h-[32px] rounded-[24px] px-3.5 text-[12px] font-medium cursor-pointer',
                statusFilter === st
                  ? 'bg-[#292929] text-white'
                  : 'border border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E]',
              ].join(' ')}
            >
              {st === 'all' ? 'All Requests' : st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-[250px]">
          <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search request title or ID..."
            aria-label="Search work requests"
            className="h-[36px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
          />
        </div>
      </section>

      {/* Request History */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">No work requests found</p>
          <p className="mt-1 text-[12px] text-[#666662]">
            Submit a new work request or adjust your status filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
          {filteredRequests.map((req) => (
            <article
              key={req.id}
              className="rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-2.5 text-[12px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#6E6E6B]">{req.id}</span>
                  <StatusBadge label={req.priority} />
                </div>
                <StatusBadge
                  label={req.status}
                  variant={req.status === 'Pending' ? 'Pending Internal Review' : req.status}
                />
              </div>

              <div>
                <h3 className="text-[15px] font-semibold text-[#292929]">{req.title}</h3>
                <p className="text-[11px] text-[#666662]">{req.projectName}</p>
              </div>

              <p className="text-[#52524E]">{req.description}</p>

              {(req.reviewNote || req.reviewerNote) && (
                <div className="rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 text-[11px] text-[#52524E]">
                  <strong className="text-[#292929]">
                    {req.status === 'Rejected' ? 'Rejection Reason:' : 'Admin Decision Note:'}
                  </strong>{' '}
                  {req.reviewNote || req.reviewerNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0]/80 pt-2.5 text-[11px] text-[#666662]">
                <span>Target: {formatDisplayDate(req.requestedDeadline)}</span>
                <span>Submitted {req.submittedDate ? formatDisplayDate(req.submittedDate) : formatTimestampInOrg(req.createdAt || req.submittedAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* New Work Request Drawer */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Create new work request"
        >
          <div onClick={() => setIsDrawerOpen(false)} className="fixed inset-0 bg-[#292929]/35" />

          <div className="relative z-10 flex h-full w-full sm:max-w-[480px] flex-col bg-white border-l border-[#E4E1E0]">
            <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
              <div>
                <h2 className="text-[17px] font-semibold text-[#292929]">New Work Request</h2>
                <p className="mt-0.5 text-[12px] text-[#666662]">
                  Requests enter Admin/Super Admin review prior to team assignment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close work request drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] cursor-pointer"
              >
                <IconClose className="w-[15px] h-[15px]" />
              </button>
            </header>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-[12px]">
              <div>
                <label htmlFor="wr-title" className="block font-medium text-[#292929] mb-1">
                  Request Title *
                </label>
                <input
                  id="wr-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errors.title) setErrors((er) => ({ ...er, title: undefined }));
                  }}
                  placeholder="e.g., Spring campaign landing page banners"
                  className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] px-3 text-[#292929]"
                />
                {errors.title && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.title}</p>}
              </div>

              <div>
                <label htmlFor="wr-project" className="block font-medium text-[#292929] mb-1">
                  Associated Project
                </label>
                <select
                  id="wr-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[#292929]"
                >
                  {clientProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="wr-desc" className="block font-medium text-[#292929] mb-1">
                  Description *
                </label>
                <textarea
                  id="wr-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errors.description) setErrors((er) => ({ ...er, description: undefined }));
                  }}
                  placeholder="Describe deliverables, dimensions, or campaign requirements..."
                  className="w-full rounded-[12px] border border-[#E4E1E0] px-3 py-2 text-[#292929]"
                />
                {errors.description && (
                  <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.description}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wr-deadline" className="block font-medium text-[#292929] mb-1">
                    Requested Deadline *
                  </label>
                  <input
                    id="wr-deadline"
                    type="date"
                    value={requestedDeadline}
                    onChange={(e) => setRequestedDeadline(e.target.value)}
                    className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] px-3 text-[#292929]"
                  />
                </div>
                <div>
                  <label htmlFor="wr-priority" className="block font-medium text-[#292929] mb-1">
                    Priority Preference
                  </label>
                  <select
                    id="wr-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[#292929]"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#292929]">Supporting Files</span>
                  <label className="inline-flex h-[30px] items-center gap-1.5 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium cursor-pointer">
                    <IconPaperclip className="w-[12px] h-[12px]" />
                    <span>Attach File</span>
                    <input
                      type="file"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setAttachments((prev) => [
                            ...prev,
                            { id: `wr-f-${Date.now()}`, name: f.name, size: formatFileSize(f.size) },
                          ]);
                        }
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-1.5 text-[11px]"
                  >
                    <span>
                      {att.name} ({att.size})
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((a) => a.id !== att.id))}
                      className="text-[#8E2A2A] cursor-pointer"
                    >
                      <IconTrash className="w-[13px] h-[13px]" />
                    </button>
                  </div>
                ))}
              </div>

              <p className="flex items-center gap-1.5 text-[11px] text-[#666662]">
                <IconLock className="w-[12px] h-[12px] shrink-0" />
                <span>Admin approval is required before this request is assigned to team members.</span>
              </p>

              <div className="flex justify-end gap-2 border-t border-[#E4E1E0] pt-4">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="h-[36px] rounded-[24px] border border-[#E4E1E0] px-4 text-[12px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-[36px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
