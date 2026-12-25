import { useEffect, useState } from 'react';

/**
 * Confirmation modal before moving a lead to Converted or Lost.
 * - Converted: prepares onboarding handoff without auto-creating an active client account.
 * - Lost: optional reason field while preserving lead history.
 */
export default function LeadStageConfirmModal({
  modalState, // { lead, targetStage: 'Converted' | 'Lost' }
  onCancel,
  onConfirmConvert,
  onConfirmLost,
}) {
  if (!modalState) return null;
  return (
    <LeadStageConfirmModalContent
      key={`${modalState.lead.id}-${modalState.targetStage}`}
      modalState={modalState}
      onCancel={onCancel}
      onConfirmConvert={onConfirmConvert}
      onConfirmLost={onConfirmLost}
    />
  );
}

function LeadStageConfirmModalContent({
  modalState,
  onCancel,
  onConfirmConvert,
  onConfirmLost,
}) {
  const { lead, targetStage } = modalState;
  const [lostReason, setLostReason] = useState('');
  const [queueOnboarding, setQueueOnboarding] = useState(true);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  const isConvert = targetStage === 'Converted';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isConvert ? 'Confirm lead conversion' : 'Confirm marking lead lost'}
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 w-full max-w-[450px] rounded-[20px] border border-[#E4E1E0] bg-white p-5">
        {isConvert ? (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">
              Mark Lead as Converted?
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Confirm converting <strong className="text-[#292929]">{lead.companyName}</strong> ({lead.contactPerson}). This prepares lead data for the Client Management onboarding queue and does <strong>not</strong> automatically activate a client account.
            </p>

            <label className="mt-3.5 flex items-start gap-2.5 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={queueOnboarding}
                onChange={(e) => setQueueOnboarding(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#292929] cursor-pointer"
              />
              <div>
                <span className="block text-[12px] font-semibold text-[#292929]">
                  Queue in Client Management &rarr; Onboarding Requests
                </span>
                <span className="block text-[11px] text-[#666662]">
                  Requires Admin/Super Admin approval before creating a client portal account.
                </span>
              </div>
            </label>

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
                onClick={() => onConfirmConvert(lead.id, queueOnboarding)}
                className="h-[36px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-[#F5D66F] hover:bg-[#3A3A3A] cursor-pointer"
              >
                Confirm Conversion
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">Mark Lead as Lost?</h2>
            <p className="mt-1.5 text-[12px] text-[#52524E]">
              Move <strong className="text-[#292929]">{lead.companyName}</strong> to Lost? Full communication and activity history will be retained.
            </p>

            <div className="mt-3.5">
              <label htmlFor="lost-reason-input" className="block text-[12px] font-medium text-[#292929]">
                Reason (Optional)
              </label>
              <textarea
                id="lost-reason-input"
                rows={3}
                value={lostReason}
                onChange={(e) => setLostReason(e.target.value)}
                placeholder="e.g., Budget constraints, timeline deferred, or competitor selected..."
                className="mt-1.5 w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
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
                type="button"
                onClick={() => onConfirmLost(lead.id, lostReason.trim())}
                className="h-[36px] rounded-[8px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742020] cursor-pointer"
              >
                Confirm Lost
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
