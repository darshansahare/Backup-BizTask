import { useEffect } from 'react';
import StatusBadge from '../dashboard/StatusBadge';
import { IconCheckCircle, IconClose, IconLock } from '../icons/NavIcons';

/**
 * Confirmation modal for Team Lead Approve Work and Request Changes review decisions.
 * Preserves history, validates client-approval boundaries, and prepares notifications.
 */
export default function ReviewDecisionConfirmModal({
  decisionState,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!decisionState) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [decisionState, onCancel]);

  if (!decisionState) return null;

  const { review, decisionType, comment } = decisionState;
  const isApprove = decisionType === 'approve-internal';
  const nextStageLabel = isApprove
    ? review.clientApprovalRequired
      ? 'Client Review'
      : 'Completed'
    : 'Changes Requested';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isApprove
          ? `Confirm Approve Work for ${review.taskId}`
          : `Confirm Request Changes for ${review.taskId}`
      }
    >
      <div
        onClick={onCancel}
        aria-hidden="true"
        className="fixed inset-0 bg-[#292929]/45"
      />

      <div className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-[#292929]">
              {isApprove ? 'Confirm Work Approval' : 'Confirm Change Request'}
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-[#666662]">
              {review.taskId} · {review.title}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3.5 text-[12px]">
          <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6E6E6B]">Submitted By</span>
              <span className="font-semibold text-[#292929]">
                {review.employeeName} ({review.latestVersionLabel})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6E6E6B]">Next Task Stage</span>
              <StatusBadge label={nextStageLabel} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6E6E6B]">Client Approval</span>
              <span className="font-medium text-[#292929]">
                {review.clientApprovalRequired ? 'Required' : 'Not Required'}
              </span>
            </div>
          </div>

          {isApprove ? (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-[#C3DEC9] bg-[#D7E8DC]/50 px-3.5 py-2.5 text-[#1F4A2E]">
              <IconCheckCircle className="w-[15px] h-[15px] mt-0.5 shrink-0" />
              <p className="text-[12px] leading-snug">
                {review.clientApprovalRequired
                  ? `Work will be marked Internally Approved and routed to ${review.clientName} for required Client Review.`
                  : 'Work will be marked Internally Approved and Completed. Prior version history remains preserved.'}
              </p>
            </div>
          ) : (
            <div className="rounded-[12px] border border-[#E9C1C1] bg-[#FBE4E4]/45 px-3.5 py-2.5 space-y-1.5 text-[#7A3519]">
              <p className="font-semibold text-[12px]">
                Returning {review.taskId} to {review.employeeName} for revision
              </p>
              <p className="text-[12px] text-[#292929] rounded-[10px] border border-[#E4E1E0] bg-white px-3 py-2">
                &ldquo;{comment}&rdquo;
              </p>
              <p className="text-[11px] text-[#52524E]">
                Original {review.latestVersionLabel} deliverables and review feedback remain locked in submission history.
              </p>
            </div>
          )}

          {comment && isApprove && (
            <div className="rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2">
              <p className="text-[10px] font-medium uppercase tracking-wide text-[#6E6E6B]">
                Reviewer Feedback
              </p>
              <p className="mt-0.5 text-[12px] text-[#292929]">{comment}</p>
            </div>
          )}

          <p className="flex items-center gap-1.5 text-[11px] text-[#666662]">
            <IconLock className="w-[12px] h-[12px] shrink-0" />
            <span>
              Prepares notification event for {review.employeeName}
              {isApprove && review.clientApprovalRequired ? ` & ${review.clientName}` : ''}.
            </span>
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E4E1E0] px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={[
              'h-[36px] rounded-[8px] px-4 text-[12px] font-medium cursor-pointer',
              isApprove
                ? 'bg-[#292929] text-white hover:bg-[#3A3A3A]'
                : 'bg-[#8E2A2A] text-white hover:bg-[#742020]',
            ].join(' ')}
          >
            {isApprove ? 'Confirm Approval' : 'Confirm Request Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
