import { useEffect, useState } from 'react';
import { formatFullDate, formatTime12h } from '../../data/meetingsData';

/**
 * Confirmation modal before cancelling a scheduled meeting, with cancellation reason input.
 */
export default function MeetingCancelModal({ meeting, onClose, onConfirmCancel }) {
  if (!meeting) return null;
  return (
    <MeetingCancelModalContent
      key={meeting.id}
      meeting={meeting}
      onClose={onClose}
      onConfirmCancel={onConfirmCancel}
    />
  );
}

function MeetingCancelModalContent({ meeting, onClose, onConfirmCancel }) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirmCancel(meeting, reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Cancel meeting ${meeting.title}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[440px] rounded-[16px] border border-[#E4E1E0] bg-white p-5"
      >
        <h3 className="text-[16px] font-semibold text-[#292929]">Cancel Meeting</h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[#52524E]">
          Confirm cancellation of{' '}
          <span className="font-semibold text-[#292929]">{meeting.title}</span> scheduled on{' '}
          {formatFullDate(meeting.date)} at {formatTime12h(meeting.startTime)}.
        </p>

        <div className="mt-4">
          <label
            htmlFor="cancel-meeting-reason"
            className="block text-[12px] font-medium text-[#292929] mb-1"
          >
            Cancellation Reason (optional)
          </label>
          <textarea
            id="cancel-meeting-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Stakeholder unavailable; will reschedule for next week."
            className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
          />
        </div>

        <p className="mt-2 text-[11px] text-[#666662]">
          Participant cancellation alerts will be dispatched by backend & Socket.IO services upon
          integration.
        </p>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Keep Meeting
          </button>
          <button
            type="submit"
            className="h-[36px] rounded-[8px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742121] cursor-pointer"
          >
            Confirm Cancellation
          </button>
        </div>
      </form>
    </div>
  );
}
