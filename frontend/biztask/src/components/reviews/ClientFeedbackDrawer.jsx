import { useEffect, useMemo } from 'react';
import { formatAttendanceDate } from '../../data/attendanceData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconClose, IconPaperclip } from '../icons/NavIcons';

/**
 * Right-side drawer displaying full client review comments, deliverables,
 * revision history, and associated task details.
 */
export default function ClientFeedbackDrawer({ feedback, tasks, onClose }) {
  useEffect(() => {
    if (!feedback) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [feedback, onClose]);

  const linkedTask = useMemo(
    () => (feedback?.taskId ? tasks.find((t) => t.id === feedback.taskId) || null : null),
    [feedback, tasks],
  );

  if (!feedback) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Client feedback from ${feedback.clientName}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[520px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className="text-[11px] font-semibold text-[#6E6E6B]">{feedback.id}</span>
              <StatusBadge label={feedback.outcome} />
            </div>
            <h2 className="text-[18px] font-semibold text-[#292929] leading-snug">
              {feedback.clientName} — {feedback.projectName}
            </h2>
            <p className="mt-1 text-[12px] text-[#666662]">
              {formatAttendanceDate(feedback.feedbackDate)} · Team: {feedback.assignedTeam}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close client feedback drawer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">
              Client Review Comments
            </h3>
            <p className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 text-[13px] leading-relaxed text-[#292929]">
              {feedback.fullComments}
            </p>
          </section>

          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
              Associated Deliverable & Task
            </h3>
            <div className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5 text-[12px]">
              <div className="flex items-center gap-2">
                <IconPaperclip className="w-[14px] h-[14px] text-[#6E6E6B]" />
                <span className="font-semibold text-[#292929]">{feedback.deliverableName}</span>
              </div>
              {linkedTask && (
                <div className="border-t border-[#E4E1E0] pt-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#292929]">
                      {linkedTask.id} · {linkedTask.title}
                    </span>
                    <StatusBadge label={linkedTask.status} />
                  </div>
                  <p className="text-[11px] text-[#666662]">
                    Lead: {linkedTask.teamLeadName}
                    {linkedTask.assignedEmployee ? ` · Assignee: ${linkedTask.assignedEmployee}` : ''}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">Revision History</h3>
            <ul className="space-y-2">
              {feedback.revisions.map((rev, idx) => (
                <li
                  key={`${rev.version}-${idx}`}
                  className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/60 px-3.5 py-2.5 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#292929]">{rev.version}</span>
                    <span className="text-[10px] text-[#8A8A85]">{rev.date}</span>
                  </div>
                  <p className="mt-1 text-[#52524E]">{rev.note}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
