import { useEffect, useState } from 'react';

/**
 * Confirmation modals for Onboarding Approve / Reject (with required reason)
 * and Client Account Activate / Deactivate.
 */
export default function OnboardingActionModal({
  modalState, // { type: 'approve' | 'reject' | 'toggle-client-status', request?, client? }
  onCancel,
  onConfirmApprove,
  onConfirmReject,
  onConfirmToggleClientStatus,
}) {
  if (!modalState) return null;
  return (
    <OnboardingActionModalContent
      key={`${modalState.type}-${modalState.request?.id || modalState.client?.id}`}
      modalState={modalState}
      onCancel={onCancel}
      onConfirmApprove={onConfirmApprove}
      onConfirmReject={onConfirmReject}
      onConfirmToggleClientStatus={onConfirmToggleClientStatus}
    />
  );
}

function OnboardingActionModalContent({
  modalState,
  onCancel,
  onConfirmApprove,
  onConfirmReject,
  onConfirmToggleClientStatus,
}) {
  const { type, request, client } = modalState;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  const handleRejectSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please enter an internal rejection reason.');
      return;
    }
    onConfirmReject(request.id, reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm client action"
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white p-5">
        {type === 'approve' && request && (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">Approve Client Onboarding?</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Approve <strong className="text-[#292929]">{request.companyName}</strong> ({request.contactPerson}) and add them to the active Client Directory?
            </p>
            <p className="mt-2 rounded-[12px] border border-[#D7CCB1] bg-[#E7DDC5]/50 px-3 py-2 text-[11px] text-[#52524E]">
              Backend integration will provision the client portal account and email temporary login credentials to {request.email}.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmApprove(request.id)}
                className="h-[36px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-[#F5D66F] hover:bg-[#3A3A3A] cursor-pointer"
              >
                Confirm Approval
              </button>
            </div>
          </>
        )}

        {type === 'reject' && request && (
          <form onSubmit={handleRejectSubmit}>
            <h2 className="text-[17px] font-semibold text-[#292929]">Reject Onboarding Request</h2>
            <p className="mt-1.5 text-[12px] text-[#52524E]">
              Record an internal rejection reason for{' '}
              <strong className="text-[#292929]">{request.companyName}</strong>.
            </p>

            <div className="mt-3.5">
              <label htmlFor="rejection-reason" className="block text-[12px] font-medium text-[#292929]">
                Internal Rejection Reason <span className="text-[#8E2A2A]">*</span>
              </label>
              <textarea
                id="rejection-reason"
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g., Duplicate submission or unverified business details..."
                className="mt-1.5 w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
              {error && (
                <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{error}</p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[36px] rounded-[8px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742020] cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        )}

        {type === 'toggle-client-status' && client && (
          <>
            {(() => {
              const nextStatus = client.status === 'Active' ? 'Inactive' : 'Active';
              return (
                <>
                  <h2 className="text-[17px] font-semibold text-[#292929]">
                    {nextStatus === 'Inactive' ? 'Deactivate Client?' : 'Activate Client?'}
                  </h2>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
                    Update status for <strong className="text-[#292929]">{client.companyName}</strong> ({client.clientCode}) to{' '}
                    <strong className="text-[#292929]">{nextStatus}</strong>? Existing projects, tasks, and invoices remain preserved.
                  </p>
                  <div className="mt-5 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={onCancel}
                      className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => onConfirmToggleClientStatus(client.id, nextStatus)}
                      className={[
                        'h-[36px] rounded-[8px] px-4 text-[12px] font-medium text-white cursor-pointer',
                        nextStatus === 'Inactive'
                          ? 'bg-[#8E2A2A] hover:bg-[#742020]'
                          : 'bg-[#292929] hover:bg-[#3A3A3A]',
                      ].join(' ')}
                    >
                      {nextStatus === 'Inactive' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </>
              );
            })()}
          </>
        )}
      </div>
    </div>
  );
}
