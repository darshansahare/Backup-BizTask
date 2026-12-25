import { useEffect, useState } from 'react';
import { formatAttendanceDate } from '../../data/attendanceData';

/**
 * Confirmation modal before approving or rejecting a Leave / WFH / Half-Day request.
 * Prevents silently overwriting already confirmed attendance records.
 */
export default function LeaveRequestActionModal({
  pendingAction, // { request, action: 'approve' | 'reject', confirmedConflicts: string[] }
  onClose,
  onConfirm,
}) {
  if (!pendingAction) return null;
  return (
    <LeaveRequestActionModalContent
      key={`${pendingAction.request.id}-${pendingAction.action}`}
      pendingAction={pendingAction}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function LeaveRequestActionModalContent({ pendingAction, onClose, onConfirm }) {
  const { request, action, confirmedConflicts = [] } = pendingAction;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const isReject = action === 'reject';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isReject && !reason.trim()) {
      setError('Provide a reason before rejecting this request.');
      return;
    }
    onConfirm(request, action, reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${isReject ? 'Reject' : 'Approve'} ${request.requestType} request`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[460px] rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-3.5"
      >
        <h3 className="text-[16px] font-semibold text-[#292929]">
          {isReject ? 'Reject' : 'Approve'} {request.requestType} Request
        </h3>

        <p className="text-[12px] leading-relaxed text-[#52524E]">
          {isReject ? 'Rejecting' : 'Approving'} <strong className="text-[#292929]">{request.employeeName}</strong>&rsquo;s{' '}
          {request.requestType} request for{' '}
          <strong className="text-[#292929]">
            {request.startDate === request.endDate
              ? formatAttendanceDate(request.startDate)
              : `${formatAttendanceDate(request.startDate)} – ${formatAttendanceDate(request.endDate)}`}
          </strong>
          .
        </p>

        {!isReject && confirmedConflicts.length > 0 && (
          <div
            role="alert"
            className="rounded-[12px] border border-[#D8A55A] bg-[#FCE1C8]/55 px-3.5 py-2.5 text-[11px] text-[#7A3519]"
          >
            <p className="font-semibold">Confirmed Attendance Record Protection</p>
            <p className="mt-1">
              Confirmed attendance already exists on {confirmedConflicts.join(', ')}. To prevent
              silently overwriting verified attendance logs, only unconfirmed dates will be
              updated automatically.
            </p>
          </div>
        )}

        <div>
          <label
            htmlFor="req-decision-reason"
            className="block text-[12px] font-medium text-[#292929] mb-1"
          >
            {isReject ? 'Rejection Reason' : 'Approval Note (optional)'}{' '}
            {isReject && <span className="text-[#8E2A2A]">*</span>}
          </label>
          <textarea
            id="req-decision-reason"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder={
              isReject
                ? 'Explain why this request cannot be accommodated...'
                : 'Optional approval note for HR & Team Lead logs...'
            }
            className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
          />
          {error && <p className="mt-1 text-[11px] text-[#8E2A2A]">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className={[
              'h-[36px] rounded-[8px] px-4 text-[12px] font-medium text-white cursor-pointer',
              isReject ? 'bg-[#8E2A2A] hover:bg-[#742121]' : 'bg-[#292929] hover:bg-[#3A3A3A]',
            ].join(' ')}
          >
            {isReject ? 'Confirm Rejection' : 'Confirm Approval'}
          </button>
        </div>
      </form>
    </div>
  );
}
