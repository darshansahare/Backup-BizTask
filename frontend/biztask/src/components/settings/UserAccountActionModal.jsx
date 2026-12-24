import { useEffect } from 'react';

/**
 * Confirmation modal for Resend Invitation, Password Reset, and Account Activation/Deactivation.
 */
export default function UserAccountActionModal({ modalState, onCancel, onConfirm }) {
  useEffect(() => {
    if (!modalState) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalState, onCancel]);

  if (!modalState?.account) return null;

  const { type, account } = modalState;
  const isResend = type === 'resend-invite';
  const isReset = type === 'reset-password';
  const isDeactivating = type === 'toggle-status' && account.accountStatus !== 'Inactive';

  const title = isResend
    ? 'Resend Portal Invitation?'
    : isReset
      ? 'Trigger Password Reset?'
      : isDeactivating
        ? 'Deactivate User Account?'
        : 'Activate User Account?';

  const body = isResend
    ? `Send a new secure password setup link to ${account.email}. This works for active accounts that have not completed password setup.`
    : isReset
      ? `Mark ${account.fullName} (${account.email}) as Password Change Required and dispatch a secure backend reset link. No password is displayed in this interface.`
      : isDeactivating
        ? `Deactivate portal access for ${account.fullName} (${account.role})? Their synced directory profile will also be marked Inactive.`
        : `Restore portal access for ${account.fullName} (${account.role})?`;

  const confirmLabel = isResend
    ? 'Resend Invitation'
    : isReset
      ? 'Send Reset Link'
      : isDeactivating
        ? 'Deactivate Account'
        : 'Activate Account';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#292929]">{title}</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">{body}</p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(modalState)}
            className={[
              'h-[36px] rounded-[24px] px-4 text-[12px] font-medium text-white cursor-pointer',
              isDeactivating
                ? 'bg-[#8E2A2A] hover:bg-[#742020]'
                : 'bg-[#292929] hover:bg-[#3A3A3A]',
            ].join(' ')}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
