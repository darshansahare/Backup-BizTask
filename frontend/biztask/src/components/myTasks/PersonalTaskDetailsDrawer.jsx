import { useEffect, useState } from 'react';
import {
  getClientApprovalLabel,
  getDefaultTaskProgress,
  getTaskAssignedBy,
  isTaskOverdue,
} from '../../data/taskManagementData';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import { IconArrowRight, IconClose, IconLock, IconPaperclip } from '../icons/NavIcons';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Right-side drawer for Team Lead / Employee personally assigned tasks.
 * Priority, deadlines, and approval flags remain read-only; self-approval is disabled.
 */
export default function PersonalTaskDetailsDrawer({
  task,
  onClose,
  onStartTask,
  onUpdateProgress,
  onOpenSubmitModal,
}) {
  useEffect(() => {
    if (!task) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  if (!task) return null;

  return (
    <PersonalTaskDetailsContent
      key={`${task.id}-${task.status}-${task.progress}`}
      task={task}
      onClose={onClose}
      onStartTask={onStartTask}
      onUpdateProgress={onUpdateProgress}
      onOpenSubmitModal={onOpenSubmitModal}
    />
  );
}

function PersonalTaskDetailsContent({
  task,
  onClose,
  onStartTask,
  onUpdateProgress,
  onOpenSubmitModal,
}) {
  const savedProgress = getDefaultTaskProgress(task);
  const [draftProgress, setDraftProgress] = useState(savedProgress);
  const [progressMsg, setProgressMsg] = useState('');

  const overdue = isTaskOverdue(task);
  const assignedBy = getTaskAssignedBy(task);
  const canEditProgress =
    task.status === 'In Progress' || task.status === 'Changes Requested';
  const canSubmit = canEditProgress;
  const isWaitingReview =
    task.status === 'Submitted' ||
    task.status === 'Internal Review' ||
    task.status === 'Client Review';

  const handleSaveProgress = () => {
    onUpdateProgress(task.id, draftProgress);
    setProgressMsg(`Work progress updated to ${draftProgress}%.`);
    setTimeout(() => setProgressMsg(''), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Personal task details for ${task.id}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[560px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Drawer Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[12px] font-semibold text-[#6E6E6B]">{task.id}</span>
            <StatusBadge label={task.status} />
            {overdue && <StatusBadge label="Overdue" />}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
          >
            <IconClose />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Title, Description & Instructions */}
          <div>
            <h2 className="text-[17px] font-semibold leading-snug text-[#292929]">
              {task.title}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              {task.description}
            </p>
            <div className="mt-3 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#666662]">
                Execution Instructions
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#292929]">
                {task.instructions ||
                  'Follow quality assurance guidelines, attach supporting files or links, and submit for reviewer sign-off.'}
              </p>
            </div>
          </div>

          {/* Read-Only Metadata Grid (Priority, Dates & Approval locked per workflow) */}
          <div className="grid grid-cols-2 gap-3 rounded-[14px] border border-[#E4E1E0] bg-white p-4 text-[12px]">
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#8A8A85]">
                Assigned By
              </span>
              <p className="mt-0.5 font-semibold text-[#292929]">{assignedBy}</p>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#8A8A85]">
                Client &amp; Project
              </span>
              <p className="mt-0.5 font-semibold text-[#292929]">
                {task.clientName || 'Internal BizLeap'}
                {task.projectName ? ` · ${task.projectName}` : ''}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#8A8A85]">
                Priority (Read-Only)
              </span>
              <div className="mt-1">
                <StatusBadge label={task.priority} />
              </div>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#8A8A85]">
                Approval Requirement
              </span>
              <p className="mt-0.5 font-medium text-[#292929]">
                {getClientApprovalLabel(task)}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#8A8A85]">
                Start Date
              </span>
              <p className="mt-0.5 font-medium text-[#292929]">
                {formatDate(task.startDate)}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-[#8A8A85]">
                Deadline (Locked)
              </span>
              <p className={`mt-0.5 font-semibold ${overdue ? 'text-[#8E2A2A]' : 'text-[#292929]'}`}>
                {formatDate(task.dueDate)}
              </p>
            </div>
          </div>

          {/* Work Progress Control */}
          <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#292929]">Work Progress</span>
              <span className="text-[13px] font-bold text-[#292929]">
                {canEditProgress ? draftProgress : savedProgress}%
              </span>
            </div>
            <ProgressBar
              value={canEditProgress ? draftProgress : savedProgress}
              tone={overdue ? 'warning' : 'default'}
              label="Personal task progress"
            />
            {canEditProgress && (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="range"
                    aria-label="Task progress percentage"
                    min={0}
                    max={95}
                    step={5}
                    value={draftProgress}
                    onChange={(e) => setDraftProgress(Number(e.target.value))}
                    className="flex-1 min-w-[140px] accent-[#292929] cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={handleSaveProgress}
                    disabled={draftProgress === savedProgress}
                    className="h-[30px] rounded-[8px] border border-[#292929] bg-white px-3 text-[11px] font-medium text-[#292929] hover:bg-[#292929] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Update Progress
                  </button>
                </div>
                {progressMsg && (
                  <p role="status" className="text-[11px] font-medium text-[#1F4A2E]">
                    {progressMsg}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Reference Attachments */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#666662] mb-2">
              Reference Files
            </h3>
            {!task.attachments?.length ? (
              <p className="text-[12px] text-[#666662]">No reference files attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {task.attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 text-[12px]"
                  >
                    <span className="flex items-center gap-2 min-w-0 font-medium text-[#292929]">
                      <IconPaperclip className="w-[13px] h-[13px] shrink-0 text-[#52524E]" />
                      <span className="truncate">{att.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#666662]">{att.size}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Submitted Deliverables */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#666662] mb-2">
              Submitted Deliverables
            </h3>
            {!task.deliverables?.length ? (
              <p className="text-[12px] text-[#666662]">No deliverables submitted yet.</p>
            ) : (
              <ul className="space-y-2">
                {task.deliverables.map((del) => (
                  <li
                    key={del.id}
                    className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[12px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#292929] truncate">{del.name}</span>
                      <span className="text-[10px] text-[#666662] shrink-0">{del.date}</span>
                    </div>
                    {del.completedWorkDescription && (
                      <p className="text-[11px] text-[#52524E]">{del.completedWorkDescription}</p>
                    )}
                    {del.link && (
                      <a
                        href={del.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-[11px] font-medium text-[#1F3448] underline break-all"
                      >
                        {del.link}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Review Feedback */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#666662] mb-2">
              Review Feedback
            </h3>
            {!task.reviewHistory?.length ? (
              <p className="text-[12px] text-[#666662]">No review feedback recorded yet.</p>
            ) : (
              <ul className="space-y-2">
                {task.reviewHistory.map((rev) => (
                  <li
                    key={rev.id}
                    className={[
                      'rounded-[12px] border p-3 text-[12px]',
                      rev.decision === 'Changes Requested'
                        ? 'border-[#ECC5A1] bg-[#FCE1C8]/45'
                        : 'border-[#C3DEC9] bg-[#D7E8DC]/45',
                    ].join(' ')}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#292929]">{rev.reviewer}</span>
                      <StatusBadge label={rev.decision} />
                    </div>
                    <p className="mt-1.5 text-[12px] text-[#292929]">{rev.note}</p>
                    <span className="mt-1 block text-[10px] text-[#666662]">{rev.timestamp}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Activity Timeline */}
          <div>
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#666662] mb-2">
              Activity Timeline
            </h3>
            <ol className="space-y-2 border-l border-[#E4E1E0] pl-3.5 text-[12px]">
              {(task.timeline || []).map((ev) => (
                <li key={ev.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-[#292929]"
                  />
                  <p className="text-[#292929]">{ev.text}</p>
                  <span className="text-[10px] text-[#8A8A85]">{ev.timestamp}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-[#E4E1E0] px-5 py-3.5 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#666662]">
              <IconLock className="w-[12px] h-[12px]" />
              <span>Authorized reviewer approval required</span>
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {task.status === 'Pending' && (
                <button
                  type="button"
                  onClick={() => onStartTask(task)}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  <span>Start Task</span>
                  <IconArrowRight className="w-[13px] h-[13px] text-[#F5D66F]" />
                </button>
              )}

              {canSubmit && (
                <button
                  type="button"
                  onClick={() => onOpenSubmitModal(task)}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  <span>
                    {task.status === 'Changes Requested' ? 'Resubmit Work' : 'Submit Work'}
                  </span>
                  <IconArrowRight className="w-[13px] h-[13px] text-[#F5D66F]" />
                </button>
              )}

              {isWaitingReview && (
                <span className="rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-1.5 text-[11px] font-medium text-[#52524E]">
                  In Review ({task.status})
                </span>
              )}

              {task.status === 'Completed' && (
                <StatusBadge label="Completed" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
