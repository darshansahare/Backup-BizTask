import { useEffect } from 'react';
import {
  getAllowedNextStatuses,
  getClientApprovalLabel,
  getDefaultTaskProgress,
  getTaskAssignedBy,
  isTaskOverdue,
} from '../../data/taskManagementData';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import { IconArrowRight, IconClose, IconEdit, IconPaperclip } from '../icons/NavIcons';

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
 * Right-side Task Details Drawer (full-screen on mobile).
 * Shows metadata, assignments, client approval config, deliverables, reviews, and timeline.
 */
export default function TaskDetailsDrawer({
  task,
  onClose,
  onEdit,
  onTransitionTask,
  canEdit,
  showExtendedMeta = false,
  allowManualTransitions = true,
  onAssignTask = null,
  onReassignTask = null,
  onOpenTaskReviews = null,
}) {
  useEffect(() => {
    if (!task) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const overdue = isTaskOverdue(task);
  const allowedNext = allowManualTransitions ? getAllowedNextStatuses(task) : [];
  const clientApprovalStatus = getClientApprovalLabel(task);
  const progress = getDefaultTaskProgress(task);
  const isAwaitingReview =
    Boolean(task.assignedEmployee) &&
    (task.status === 'Submitted' || task.status === 'Internal Review');

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Task details for ${task.id}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[560px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[12px] font-semibold text-[#6E6E6B]">{task.id}</span>
            <StatusBadge label={task.status} />
            {overdue && <StatusBadge label="Overdue" />}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(task)}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <IconEdit className="w-[14px] h-[14px]" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close task details"
              className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
            >
              <IconClose />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Title & Description */}
          <div>
            <h2 className="text-[17px] font-semibold leading-snug text-[#292929]">
              {task.title}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              {task.description}
            </p>
            {showExtendedMeta && task.instructions && (
              <div className="mt-3 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.04em] text-[#6E6E6B]">
                  Original Instructions
                </span>
                <p className="mt-1 text-[12px] text-[#292929]">{task.instructions}</p>
              </div>
            )}
          </div>

          {/* Client Approval Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 py-3">
            <div>
              <span className="block text-[11px] font-medium text-[#6E6E6B]">
                Client Approval Requirement
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold text-[#292929]">
                {task.clientApprovalRequired
                  ? 'Client approval required'
                  : 'Client approval not required'}
              </span>
            </div>
            <StatusBadge
              label={clientApprovalStatus}
              variant={
                task.clientApprovalRequired
                  ? task.status === 'Completed'
                    ? 'Completed'
                    : 'Client Review'
                  : 'On Track'
              }
            />
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Department &amp; Team Lead</span>
              <p className="mt-1 text-[13px] font-semibold text-[#292929]">{task.teamLeadName}</p>
              <p className="text-[12px] text-[#666662]">{task.department}</p>
              {showExtendedMeta && (
                <p className="mt-1 text-[11px] text-[#666662]">
                  Assigned by: <strong className="font-medium text-[#292929]">{getTaskAssignedBy(task)}</strong>
                </p>
              )}
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Assigned Employee</span>
              <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                {task.assignedEmployee || 'Unassigned · Awaiting Team Lead'}
              </p>
              <p className="text-[12px] text-[#666662]">
                {task.clientName ? `${task.clientName} · ${task.projectName || 'General'}` : task.projectName || 'Internal Task'}
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Priority</span>
              <div className="mt-1.5">
                <StatusBadge label={task.priority} />
              </div>
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Timeline</span>
              <p className="mt-1 text-[12px] font-medium text-[#292929]">
                {formatDate(task.startDate)} &rarr;{' '}
                <span className={overdue ? 'text-[#8E2A2A] font-semibold' : ''}>
                  {formatDate(task.dueDate)}
                </span>
              </p>
            </div>
          </div>

          {showExtendedMeta && (
            <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#292929]">Current Progress</span>
                <span className="font-bold text-[#292929]">{progress}%</span>
              </div>
              <ProgressBar
                value={progress}
                tone={overdue ? 'warning' : 'default'}
                label={`${task.id} current progress`}
              />
            </div>
          )}

          {/* Workflow Stage & Delegation Actions */}
          <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4 space-y-2.5">
            <span className="block text-[12px] font-semibold text-[#292929]">
              Workflow &amp; Delegation Actions
            </span>

            <div className="flex flex-wrap gap-2">
              {onAssignTask && !task.assignedEmployee && task.status !== 'Completed' && (
                <button
                  type="button"
                  onClick={() => onAssignTask(task)}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  <span>Assign Employee</span>
                  <IconArrowRight className="w-[12px] h-[12px] text-[#F5D66F]" />
                </button>
              )}

              {onReassignTask && task.assignedEmployee && task.status !== 'Completed' && (
                <button
                  type="button"
                  onClick={() => onReassignTask(task)}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] border border-[#292929] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:bg-[#F5D66F]/45 cursor-pointer"
                >
                  <span>Reassign Task</span>
                </button>
              )}

              {onOpenTaskReviews && isAwaitingReview && (
                <button
                  type="button"
                  onClick={() => onOpenTaskReviews(task)}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  <span>Go to Task Reviews</span>
                  <IconArrowRight className="w-[12px] h-[12px] text-[#F5D66F]" />
                </button>
              )}

              {allowedNext.map((nextStage) => (
                <button
                  key={nextStage}
                  type="button"
                  onClick={() => onTransitionTask(task.id, nextStage)}
                  className="h-[34px] rounded-[8px] border border-[#292929] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:bg-[#F5D66F] transition-colors duration-150 cursor-pointer"
                >
                  Move to {nextStage}
                </button>
              ))}
            </div>

            {!allowManualTransitions && !isAwaitingReview && task.status !== 'Completed' && (
              <p className="text-[11px] text-[#666662]">
                Stage updates occur automatically through employee submissions and authorized review workflows.
              </p>
            )}

            {task.status === 'Completed' && (
              <p className="text-[12px] text-[#666662]">
                All required approvals are complete. Task is marked Completed.
              </p>
            )}
          </div>

          {/* Attachments & Deliverables */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <h3 className="text-[12px] font-semibold text-[#292929]">Attachments</h3>
              {task.attachments?.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {task.attachments.map((file) => (
                    <li key={file.id} className="flex items-center gap-1.5 text-[12px] text-[#292929]">
                      <IconPaperclip className="shrink-0 text-[#52524E]" />
                      <span className="truncate">{file.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[11px] text-[#8A8A85]">No attachments</p>
              )}
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <h3 className="text-[12px] font-semibold text-[#292929]">Submitted Deliverables</h3>
              {task.deliverables?.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {task.deliverables.map((del) => (
                    <li key={del.id} className="text-[12px]">
                      <span className="block font-medium text-[#292929] truncate">{del.name}</span>
                      <span className="block text-[10px] text-[#7A7A76]">
                        {del.submittedBy} · {del.date}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[11px] text-[#8A8A85]">No deliverables submitted yet</p>
              )}
            </div>
          </div>

          {/* Assignment History (when available) */}
          {showExtendedMeta && (task.assignmentHistory?.length || 0) > 0 && (
            <div>
              <h3 className="text-[14px] font-semibold text-[#292929]">Assignment History</h3>
              <ul className="mt-2.5 space-y-2">
                {task.assignmentHistory.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[12px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#292929]">
                        {item.fromAssignee ? `${item.fromAssignee} → ${item.toAssignee}` : `Assigned to ${item.toAssignee}`}
                      </span>
                      <span className="text-[10px] text-[#7A7A76]">{item.timestamp}</span>
                    </div>
                    {item.reason && (
                      <p className="mt-1 text-[11px] text-[#52524E]">Reason: {item.reason}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Review History */}
          <div>
            <h3 className="text-[14px] font-semibold text-[#292929]">Review History &amp; Feedback</h3>
            {task.reviewHistory?.length > 0 ? (
              <ul className="mt-2.5 space-y-2">
                {task.reviewHistory.map((rev) => (
                  <li
                    key={rev.id}
                    className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#292929]">{rev.reviewer}</span>
                      <span className="text-[10px] text-[#7A7A76]">{rev.timestamp}</span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#52524E]">{rev.note}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[12px] text-[#8A8A85]">No review feedback recorded yet.</p>
            )}
          </div>

          {/* Activity Timeline */}
          <div>
            <h3 className="text-[14px] font-semibold text-[#292929]">Task Activity Timeline</h3>
            <ol className="mt-2.5 space-y-2.5">
              {(task.timeline || []).map((entry, idx) => (
                <li key={entry.id} className="relative flex items-start gap-2.5">
                  {idx !== task.timeline.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[5px] top-4 bottom-[-10px] w-[1px] bg-[#E4E1E0]"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-[#292929]"
                  />
                  <div className="min-w-0">
                    <p className="text-[12px] text-[#292929]">{entry.text}</p>
                    <span className="text-[10px] text-[#8A8A85]">{entry.timestamp}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
