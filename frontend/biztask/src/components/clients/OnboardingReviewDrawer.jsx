import { useEffect } from 'react';
import StatusBadge from '../dashboard/StatusBadge';
import { IconClose } from '../icons/NavIcons';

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
 * Right-side drawer displaying full Google Forms onboarding submission details for Super Admin review.
 */
export default function OnboardingReviewDrawer({
  request,
  onClose,
  onApprove,
  onReject,
}) {
  useEffect(() => {
    if (!request) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [request, onClose]);

  if (!request) return null;

  const isPending = request.approvalStatus === 'Pending';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Onboarding review for ${request.companyName}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[520px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[12px] font-semibold text-[#6E6E6B]">{request.id}</span>
            <StatusBadge label={request.approvalStatus} />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding review"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
          >
            <IconClose />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <h2 className="text-[17px] font-semibold text-[#292929]">{request.companyName}</h2>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              {request.source} · Submitted {formatDate(request.submittedDate)}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Contact Person</span>
              <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                {request.contactPerson}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Industry</span>
              <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                {request.industry}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Email Address</span>
              <p className="mt-1 text-[13px] font-medium text-[#292929] break-all">
                {request.email}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">Phone Number</span>
              <p className="mt-1 text-[13px] font-medium text-[#292929]">{request.phone}</p>
            </div>
          </div>

          <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
            <span className="block text-[11px] font-medium text-[#6E6E6B]">Website</span>
            <p className="mt-1 text-[13px] text-[#292929]">
              {request.website ? (
                <a
                  href={request.website}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  {request.website}
                </a>
              ) : (
                <span className="text-[#8A8A85]">Not provided</span>
              )}
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
            <span className="block text-[11px] font-medium text-[#6E6E6B]">
              Requested Services
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {request.requestedServices.map((srv) => (
                <span
                  key={srv}
                  className="rounded-full bg-[#CBD9E6]/65 px-2.5 py-0.5 text-[11px] font-medium text-[#292929]"
                >
                  {srv}
                </span>
              ))}
            </div>
          </div>

          {request.notes && (
            <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">
                Submission Notes
              </span>
              <p className="mt-1 text-[12px] leading-relaxed text-[#292929]">{request.notes}</p>
            </div>
          )}

          {request.approvalStatus === 'Rejected' && request.rejectionReason && (
            <div className="rounded-[14px] border border-[#E6B8B8] bg-[#FBE4E4] p-3.5">
              <span className="block text-[11px] font-semibold text-[#8E2A2A]">
                Internal Rejection Reason
              </span>
              <p className="mt-1 text-[12px] text-[#8E2A2A]">{request.rejectionReason}</p>
            </div>
          )}

          <div className="rounded-[14px] border border-[#D7CCB1] bg-[#E7DDC5]/50 p-3.5">
            <p className="text-[11px] leading-relaxed text-[#52524E]">
              Google Sheets API synchronization, client portal credential generation, and onboarding email delivery are handled by the backend upon approval.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Close
          </button>
          {isPending && (
            <>
              <button
                type="button"
                onClick={() => onReject(request)}
                className="h-[36px] rounded-[8px] border border-[#E6B8B8] bg-[#FBE4E4] px-4 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#F7D0D0] cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => onApprove(request)}
                className="h-[36px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-[#F5D66F] hover:bg-[#3A3A3A] cursor-pointer"
              >
                Approve Client
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
