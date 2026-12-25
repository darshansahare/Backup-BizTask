import { useEffect, useState } from 'react';
import { buildInitials } from '../../data/employeeManagementData';
import { validateProfileSettingsForm } from '../../data/settingsNotificationsData';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconLock, IconUpload } from '../icons/NavIcons';

/**
 * My Profile settings section with photo upload preview, validated editable fields,
 * strictly read-only role display, and Save Changes / Cancel actions.
 */
export default function ProfileSettingsPanel({ user, onSaveProfile, apiLoading = false }) {
  const [form, setForm] = useState({
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
    avatarUrl: user.avatarUrl || null,
  });
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  useEffect(() => setForm({ name: user.name || '', email: user.email || '', phone: user.phone || '', avatarUrl: user.avatarUrl || null }), [user.name, user.email, user.phone, user.avatarUrl]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 1_400_000) {
      setFeedback({ type: 'error', message: 'Image must be smaller than 1.4 MB.' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, avatarUrl: reader.result }));
        setFeedback(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCancel = () => {
    setForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      avatarUrl: user.avatarUrl || null,
    });
    setErrors({});
    setFeedback({ type: 'info', message: 'Reverted unsaved profile changes.' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateProfileSettingsForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setFeedback({ type: 'error', message: 'Please fix the highlighted profile fields.' });
      return;
    }

    const trimmedName = form.name.trim();
    try { await onSaveProfile({
      name: trimmedName,
      initials: buildInitials(trimmedName),
      email: form.email.trim(),
      phone: form.phone.trim(),
      avatarUrl: form.avatarUrl,
    }); } catch (error) { setFeedback({ type: 'error', message: error.message || 'Could not save profile.' }); return; }
    setErrors({});
    setFeedback({
      type: 'success',
      message: 'Profile details saved.',
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-5"
    >
      <div className="border-b border-[#E4E1E0] pb-3.5">
        <h3 className="text-[16px] font-semibold text-[#292929]">My Profile</h3>
        <p className="mt-0.5 text-[12px] text-[#666662]">
          Manage your personal contact information and profile avatar.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={[
            'rounded-[12px] border px-3.5 py-2.5 text-[12px]',
            feedback.type === 'error'
              ? 'border-[#E9C1C1] bg-[#FBE4E4]/65 text-[#8E2A2A]'
              : feedback.type === 'info'
                ? 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E]'
                : 'border-[#C3DEC9] bg-[#D7E8DC]/55 text-[#1F4A2E]',
          ].join(' ')}
        >
          {feedback.message}
        </div>
      )}

      {/* Avatar Upload & Preview */}
      <div className="flex flex-wrap items-center gap-4">
        <EmployeeAvatar
          name={form.name || user.name}
          initials={buildInitials(form.name || user.name)}
          avatarUrl={form.avatarUrl}
          size="lg"
        />

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer">
              <IconUpload className="w-[14px] h-[14px]" />
              <span>Upload Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>

            {form.avatarUrl && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, avatarUrl: null }))}
                className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[12px] font-medium text-[#8E2A2A] hover:border-[#8E2A2A] cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#6E6E6B]">PNG or JPG recommended for profile avatar.</p>
        </div>
      </div>

      {/* Form Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="prof-name" className="block text-[12px] font-medium text-[#292929] mb-1">
            Full Name <span className="text-[#8E2A2A]">*</span>
          </label>
          <input
            id="prof-name"
            type="text"
            value={form.name}
            onChange={(e) => {
              setForm((p) => ({ ...p, name: e.target.value }));
              if (errors.name) setErrors((er) => ({ ...er, name: undefined }));
            }}
            className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929]"
          />
          {errors.name && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="prof-email" className="block text-[12px] font-medium text-[#292929] mb-1">
            Email Address <span className="text-[#8E2A2A]">*</span>
          </label>
          <input
            id="prof-email"
            type="email"
            value={form.email}
            onChange={(e) => {
              setForm((p) => ({ ...p, email: e.target.value }));
              if (errors.email) setErrors((er) => ({ ...er, email: undefined }));
            }}
            className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929]"
          />
          {errors.email && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="prof-phone" className="block text-[12px] font-medium text-[#292929] mb-1">
            Contact Number <span className="text-[#8E2A2A]">*</span>
          </label>
          <input
            id="prof-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => {
              setForm((p) => ({ ...p, phone: e.target.value }));
              if (errors.phone) setErrors((er) => ({ ...er, phone: undefined }));
            }}
            className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929]"
          />
          {errors.phone && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="prof-role" className="block text-[12px] font-medium text-[#292929] mb-1">
            Current Role (Read-Only)
          </label>
          <div className="relative">
            <input
              id="prof-role"
              type="text"
              readOnly
              value={user.roleTitle || 'Super Admin'}
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 pr-9 text-[13px] font-medium text-[#52524E]"
            />
            <IconLock className="w-[14px] h-[14px] text-[#6E6E6B] absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {user.department && (
          <div>
            <label htmlFor="prof-dept" className="block text-[12px] font-medium text-[#292929] mb-1">
              Department (Read-Only)
            </label>
            <div className="relative">
              <input
                id="prof-dept"
                type="text"
                readOnly
                value={user.department}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 pr-9 text-[13px] font-medium text-[#52524E]"
              />
              <IconLock className="w-[14px] h-[14px] text-[#6E6E6B] absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        )}

        {user.teamName && (
          <div>
            <label htmlFor="prof-team" className="block text-[12px] font-medium text-[#292929] mb-1">
              Assigned Team (Read-Only)
            </label>
            <div className="relative">
              <input
                id="prof-team"
                type="text"
                readOnly
                value={user.teamName}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 pr-9 text-[13px] font-medium text-[#52524E]"
              />
              <IconLock className="w-[14px] h-[14px] text-[#6E6E6B] absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4E1E0] pt-4">
        <button
          type="button"
          onClick={handleCancel}
          className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={apiLoading}
          className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
        >
          {apiLoading ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
