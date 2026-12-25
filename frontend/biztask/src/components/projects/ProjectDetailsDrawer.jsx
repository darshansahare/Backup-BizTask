import { useEffect, useState } from 'react';
import { getClientApprovalLabel, isTaskOverdue } from '../../data/taskManagementData';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import {
  IconArrowRight,
  IconCalendar,
  IconClose,
  IconPaperclip,
} from '../icons/NavIcons';

function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Right-side Project Details Drawer for Team Lead Projects & Clients module (Task 3.10).
 * Displays project description, client info, team members, timeline, related tasks,
 * deliverables, upcoming deadlines, approval state, and permitted Team Lead progress updates.
 */
export default function ProjectDetailsDrawer({
  project,
  client,
  teamMembers = [],
  projectTasks = [],
  updates = [],
  onClose,
  onOpenTeamTask,
  onAddProjectUpdate,
}) {
  if (!project) return null;
  return (
    <ProjectDetailsDrawerContent
      key={project.id}
      project={project}
      client={client}
      teamMembers={teamMembers}
      projectTasks={projectTasks}
      updates={updates}
      onClose={onClose}
      onOpenTeamTask={onOpenTeamTask}
      onAddProjectUpdate={onAddProjectUpdate}
    />
  );
}

function ProjectDetailsDrawerContent({
  project,
  client,
  teamMembers,
  projectTasks,
  updates,
  onClose,
  onOpenTeamTask,
  onAddProjectUpdate,
}) {
  const [noteText, setNoteText] = useState('');
  const [nextStatus, setNextStatus] = useState(project.status);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const deliverables = projectTasks.flatMap((t) =>
    (t.deliverables || []).map((d) => ({
      ...d,
      taskId: t.id,
      taskTitle: t.title,
      approvalLabel: getClientApprovalLabel(t),
    })),
  );

  const upcomingDeadlines = [...projectTasks]
    .filter((t) => t.status !== 'Completed')
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

  const handleSaveUpdate = (e) => {
    e.preventDefault();
    if (!noteText.trim()) {
      setError('Enter a concise project update note.');
      return;
    }
    onAddProjectUpdate(project.id, {
      note: noteText.trim(),
      status: nextStatus,
    });
    setNoteText('');
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Project details for ${project.name}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-[#292929]/35" aria-hidden="true" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[600px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span className="text-[11px] font-semibold text-[#6E6E6B]">{project.id}</span>
                <StatusBadge label={project.status} />
                <span className="rounded-full bg-[#F5D66F]/70 px-2.5 py-0.5 text-[10px] font-semibold text-[#292929]">
                  {project.teamName}
                </span>
              </div>
              <h2 className="text-[18px] font-semibold leading-snug text-[#292929]">
                {project.name}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#666662]">
                Client: <strong className="font-medium text-[#292929]">{client?.companyName || project.clientName}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close project details drawer"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              <IconClose className="w-[16px] h-[16px]" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Overview & Progress */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/75 p-4 space-y-3">
            <p className="text-[13px] leading-relaxed text-[#292929]">
              {project.description}
            </p>
            <ProgressBar value={project.progress} label={`${project.name} completion`} />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[#E4E1E0] pt-3 text-[12px]">
              <div>
                <p className="text-[10px] text-[#6E6E6B]">Start Date</p>
                <p className="font-semibold text-[#292929]">{formatShortDate(project.startDate)}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#6E6E6B]">Deadline</p>
                <p className="font-semibold text-[#292929]">{formatShortDate(project.deadline)}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#6E6E6B]">Total Tasks</p>
                <p className="font-semibold text-[#292929]">{project.totalTasks}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#6E6E6B]">Approval State</p>
                <p className="font-semibold text-[#292929]">{project.approvalSummary}</p>
              </div>
            </div>
          </section>

          {/* Authorized Client Info & Team Members */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-1.5 text-[12px]">
              <h3 className="text-[12px] font-semibold text-[#292929]">Client Contact</h3>
              {client ? (
                <>
                  <p className="font-medium text-[#292929]">{client.companyName}</p>
                  <p className="text-[#52524E]">{client.primaryContact} · {client.industry}</p>
                  <p className="text-[11px] text-[#666662]">{client.email}</p>
                </>
              ) : (
                <p className="text-[#666662]">Internal BizLeap initiative</p>
              )}
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2 text-[12px]">
              <h3 className="text-[12px] font-semibold text-[#292929]">
                Assigned Team ({teamMembers.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {teamMembers.map((emp) => (
                  <div
                    key={emp.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 py-1 text-[11px]"
                  >
                    <EmployeeAvatar
                      name={emp.fullName}
                      initials={emp.initials}
                      avatarUrl={emp.avatarUrl}
                      size="sm"
                    />
                    <span className="font-medium text-[#292929]">{emp.fullName}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Related Tasks & Upcoming Deadlines */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
              Project Tasks ({projectTasks.length}) · {upcomingDeadlines.length} Active Deadlines
            </h3>
            {projectTasks.length > 0 ? (
              <ul className="space-y-2">
                {projectTasks.map((t) => {
                  const overdue = isTaskOverdue(t);
                  return (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2.5 text-[12px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#6E6E6B]">{t.id}</span>
                          <StatusBadge label={t.status} />
                          <StatusBadge label={t.priority} />
                        </div>
                        <p className="mt-1 truncate font-medium text-[#292929]">{t.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#666662]">
                          Assignee: {t.assignedEmployee || 'Unassigned'} ·{' '}
                          <span className={overdue ? 'font-semibold text-[#8E2A2A]' : ''}>
                            Due {formatShortDate(t.dueDate)}
                            {overdue ? ' (Overdue)' : ''}
                          </span>
                        </p>
                      </div>
                      {onOpenTeamTask && (
                        <button
                          type="button"
                          onClick={() => onOpenTeamTask(t.id)}
                          className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                        >
                          <span>Open Task</span>
                          <IconArrowRight className="w-[12px] h-[12px]" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[12px] text-[#666662]">No tasks recorded for this project yet.</p>
            )}
          </section>

          {/* Deliverables */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
              Submitted Deliverables ({deliverables.length})
            </h3>
            {deliverables.length > 0 ? (
              <ul className="space-y-1.5">
                {deliverables.map((del) => (
                  <li
                    key={del.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6]/70 px-3 py-2 text-[12px]"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <IconPaperclip className="w-[13px] h-[13px] shrink-0 text-[#6E6E6B]" />
                      <span className="truncate font-medium text-[#292929]">{del.name}</span>
                      <span className="text-[11px] text-[#666662]">({del.taskId})</span>
                    </span>
                    <StatusBadge label={del.approvalLabel} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-[#666662]">No deliverables submitted yet.</p>
            )}
          </section>

          {/* Timeline & Recent Project Updates + Permitted Update Form */}
          <section className="space-y-3">
            <h3 className="text-[13px] font-semibold text-[#292929]">
              Project Timeline & Updates
            </h3>
            {updates.length > 0 && (
              <ol className="space-y-2">
                {updates.map((upd, idx) => (
                  <li key={upd.id || idx} className="flex items-start gap-2.5 text-[12px]">
                    <IconCalendar className="w-[13px] h-[13px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                    <div>
                      <p className="text-[#292929]">{upd.text}</p>
                      <p className="text-[10px] text-[#8A8A85]">{upd.timestamp}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            <form
              onSubmit={handleSaveUpdate}
              className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="prj-upd-note" className="text-[12px] font-semibold text-[#292929]">
                  Post Project Update
                </label>
                <select
                  aria-label="Update project status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="h-[30px] rounded-[12px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] font-medium text-[#292929]"
                >
                  <option value="Planning">Planning</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              <textarea
                id="prj-upd-note"
                rows={2}
                value={noteText}
                onChange={(e) => {
                  setNoteText(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Share milestone progress or client coordination notes..."
                className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {error && <p className="text-[11px] text-[#8E2A2A]">{error}</p>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="h-[32px] rounded-[8px] bg-[#292929] px-4 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  Save Project Update
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
