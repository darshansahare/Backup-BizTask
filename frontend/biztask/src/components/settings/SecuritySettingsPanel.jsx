import { useState } from 'react';
import { validateChangePasswordForm } from '../../data/settingsNotificationsData';
import { IconEye, IconLock, IconLogout } from '../icons/NavIcons';

/**
 * Security settings with Change Password form (Show/Hide controls & validation).
 * Never stores, logs, or simulates real passwords, and never claims a password change
 * succeeded before backend confirmation.
 */
export default function SecuritySettingsPanel({ user, onLogout }) {
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [visibility, setVisibility] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [errors, setErrors] = useState({});
  const [statusNotice, setStatusNotice] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateChangePasswordForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatusNotice(null);
      return;
    }

    // Clear ephemeral form state immediately; never store or log password values
    setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setErrors({});
    setStatusNotice(
      'Password input validated. Actual password update requires backend authentication API confirmation (and supports first-login password reset policy).',
    );
  };

  const renderPasswordInput = (id, label, fieldKey, visKey, placeholder) => (
    <div>
      <label htmlFor={id} className="block text-[12px] font-medium text-[#292929] mb-1">
        {label} <span className="text-[#8E2A2A]">*</span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={visibility[visKey] ? 'text' : 'password'}
          autoComplete="off"
          value={form[fieldKey]}
          onChange={(e) => {
            setForm((p) => ({ ...p, [fieldKey]: e.target.value }));
            if (errors[fieldKey]) {
              setErrors((er) => ({ ...er, [fieldKey]: undefined }));
            }
          }}
          placeholder={placeholder}
          className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white pl-3.5 pr-16 text-[13px] text-[#292929]"
        />
        <button
          type="button"
          onClick={() => setVisibility((v) => ({ ...v, [visKey]: !v[visKey] }))}
          aria-label={visibility[visKey] ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-[8px] px-2 py-1 text-[11px] font-medium text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
        >
          <IconEye className="w-[13px] h-[13px]" />
          <span>{visibility[visKey] ? 'Hide' : 'Show'}</span>
        </button>
      </div>
      {errors[fieldKey] && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors[fieldKey]}</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4"
      >
        <div className="border-b border-[#E4E1E0] pb-3.5">
          <h3 className="text-[16px] font-semibold text-[#292929]">Change Password</h3>
          <p className="mt-0.5 text-[12px] text-[#666662]">
            Minimum 8 characters with uppercase, lowercase, and at least one numeric digit.
          </p>
        </div>

        {statusNotice && (
          <div
            role="status"
            className="rounded-[12px] border border-[#B8C9DA] bg-[#CBD9E6]/45 px-3.5 py-2.5 text-[12px] text-[#1F3448]"
          >
            {statusNotice}
          </div>
        )}

        <div className="space-y-3.5 max-w-[460px]">
          {renderPasswordInput(
            'sec-curr-pw',
            'Current Password',
            'currentPassword',
            'current',
            'Enter current password',
          )}
          {renderPasswordInput(
            'sec-new-pw',
            'New Password',
            'newPassword',
            'next',
            'Enter new password',
          )}
          {renderPasswordInput(
            'sec-confirm-pw',
            'Confirm New Password',
            'confirmPassword',
            'confirm',
            'Re-enter new password',
          )}
        </div>

        <div className="flex items-start gap-2 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[11px] text-[#52524E]">
          <IconLock className="w-[14px] h-[14px] mt-0.5 shrink-0" />
          <span>
            Passwords are never stored or persisted in browser storage. Mandatory first-login
            password changes and password hashing are enforced by backend authentication services.
          </span>
        </div>

        <div className="flex justify-end border-t border-[#E4E1E0] pt-4">
          <button
            type="submit"
            className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            Validate Password Update
          </button>
        </div>
      </form>

      {/* Active Session Information */}
      <section className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-[#292929]">Active Session</h3>
            <p className="text-[12px] text-[#666662]">
              Signed in as <strong className="text-[#292929]">{user.name}</strong> ({user.roleTitle})
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] border border-[#E9C1C1] bg-white px-4 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
          >
            <IconLogout className="w-[14px] h-[14px]" />
            <span>Sign Out Session</span>
          </button>
        </div>
        <p className="text-[11px] text-[#6E6E6B]">
          Session tokens and revocation checks are handled server-side once authentication APIs are
          connected.
        </p>
      </section>
    </div>
  );
}
