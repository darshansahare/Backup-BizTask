import { useEffect } from 'react';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconClose } from '../icons/NavIcons';

function formatWhatsAppUrl(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

/**
 * Centered User Details modal (replacing right-side drawer) displaying
 * Name, Designation, Role, Contact Number, Email ID, Joining Date,
 * and WhatsApp / Email action buttons.
 */
export default function UserAccountDetailsDrawer({
  account,
  onClose,
}) {
  useEffect(() => {
    if (!account) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [account, onClose]);

  if (!account) return null;

  const whatsappUrl = formatWhatsAppUrl(account.contactNumber);
  const mailtoUrl = account.email ? `mailto:${account.email}` : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Account details for ${account.fullName}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/45" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white p-5 sm:p-6 shadow-xl">
        {/* Top Close "X" + Name & Designation */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <EmployeeAvatar
              name={account.fullName}
              initials={account.initials}
              avatarUrl={account.avatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <h2 className="truncate text-[18px] font-semibold text-[#292929]">
                {account.fullName}
              </h2>
              <p className="truncate text-[12px] text-[#666662]">
                {account.designation || 'Team Member'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close user details"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        {/* Details Grid */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
          <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3">
            <span className="block text-[11px] font-medium text-[#666662]">Role</span>
            <p className="mt-1 font-semibold text-[#292929]">{account.role || '—'}</p>
          </div>

          <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3">
            <span className="block text-[11px] font-medium text-[#666662]">Contact Number</span>
            <p className="mt-1 font-semibold text-[#292929]">
              {account.contactNumber || 'Not provided'}
            </p>
          </div>

          <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3 sm:col-span-2">
            <span className="block text-[11px] font-medium text-[#666662]">Email ID</span>
            <p className="mt-1 font-semibold text-[#292929] break-all">
              {account.email || '—'}
            </p>
          </div>

          <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3 sm:col-span-2">
            <span className="block text-[11px] font-medium text-[#666662]">Joining Date</span>
            <p className="mt-1 font-semibold text-[#292929]">
              {account.joiningDate || 'Not recorded'}
            </p>
          </div>
        </div>

        {/* Bottom Actions: WhatsApp & Email */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4E1E0] pt-4">
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[8px] border border-[#C3DEC9] bg-[#D7E8DC] px-4 text-[13px] font-medium text-[#1F4A2E] hover:bg-[#C6DEC9] transition-colors"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[15px] h-[15px]" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              <span>WhatsApp</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[13px] font-medium text-[#8A8A85] cursor-not-allowed"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[15px] h-[15px]" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              <span>WhatsApp</span>
            </button>
          )}

          {mailtoUrl ? (
            <a
              href={mailtoUrl}
              className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[8px] border border-[#292929] bg-[#292929] px-4 text-[13px] font-medium text-white hover:bg-[#3A3A3A] transition-colors"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-[15px] h-[15px]" aria-hidden="true">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path strokeLinecap="round" strokeLinejoin="round" d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <span>Email</span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
