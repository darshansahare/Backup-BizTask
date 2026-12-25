import { useEffect, useState } from 'react';
import {
  CLIENT_INDUSTRIES,
  CLIENT_SERVICES,
  validateClientEditForm,
} from '../../data/clientManagementData';
import { IconClose } from '../icons/NavIcons';

function buildInitialForm(client) {
  return {
    companyName: client?.companyName || '',
    primaryContact: client?.primaryContact || '',
    email: client?.email || '',
    phone: client?.phone || '',
    industry: client?.industry || CLIENT_INDUSTRIES[0],
    website: client?.website || '',
    services: client?.services ? [...client.services] : [],
    assignedTeamId: client?.assignedTeamId || '',
    notes: client?.notes || '',
  };
}

/**
 * Right-side drawer (full-screen on mobile) for editing an approved client's details.
 */
export default function ClientEditDrawer({
  client,
  clients,
  teams,
  onClose,
  onSave,
}) {
  if (!client) return null;
  return (
    <ClientEditDrawerContent
      key={client.id}
      client={client}
      clients={clients}
      teams={teams}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ClientEditDrawerContent({ client, clients, teams, onClose, onSave }) {
  const [form, setForm] = useState(() => buildInitialForm(client));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const toggleService = (service) => {
    setForm((prev) => ({
      ...prev,
      services: prev.services.includes(service)
        ? prev.services.filter((s) => s !== service)
        : [...prev.services, service],
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateClientEditForm(form, clients, client.id);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSave(client.id, {
      companyName: form.companyName.trim(),
      primaryContact: form.primaryContact.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      industry: form.industry,
      website: form.website.trim(),
      services: form.services,
      assignedTeamId: form.assignedTeamId,
      notes: form.notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit details for ${client.companyName}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[520px] flex-col bg-white border-l border-[#E4E1E0]">
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div>
            <h2 className="text-[17px] font-semibold text-[#292929]">
              Edit {client.clientCode}
            </h2>
            <p className="text-[11px] text-[#666662]">Update approved client profile details</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit client form"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
          >
            <IconClose />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div>
              <label htmlFor="cli-company" className="block text-[12px] font-medium text-[#292929]">
                Company Name <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="cli-company"
                type="text"
                value={form.companyName}
                onChange={(e) => {
                  setForm((p) => ({ ...p, companyName: e.target.value }));
                  if (errors.companyName) setErrors((p) => ({ ...p, companyName: undefined }));
                }}
                className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
              {errors.companyName && (
                <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.companyName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="cli-contact" className="block text-[12px] font-medium text-[#292929]">
                  Primary Contact <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="cli-contact"
                  type="text"
                  value={form.primaryContact}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, primaryContact: e.target.value }));
                    if (errors.primaryContact)
                      setErrors((p) => ({ ...p, primaryContact: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.primaryContact && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.primaryContact}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="cli-phone" className="block text-[12px] font-medium text-[#292929]">
                  Phone Number <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="cli-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, phone: e.target.value }));
                    if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.phone && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.phone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="cli-email" className="block text-[12px] font-medium text-[#292929]">
                  Email Address <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="cli-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, email: e.target.value }));
                    if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="cli-industry" className="block text-[12px] font-medium text-[#292929]">
                  Industry <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="cli-industry"
                  value={form.industry}
                  onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {CLIENT_INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="cli-website" className="block text-[12px] font-medium text-[#292929]">
                  Website
                </label>
                <input
                  id="cli-website"
                  type="url"
                  value={form.website}
                  onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))}
                  placeholder="https://example.com"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cli-team" className="block text-[12px] font-medium text-[#292929]">
                  Assigned Team
                </label>
                <select
                  id="cli-team"
                  value={form.assignedTeamId}
                  onChange={(e) => setForm((p) => ({ ...p, assignedTeamId: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  <option value="">Unassigned</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.department})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-[12px] font-medium text-[#292929]">Services</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CLIENT_SERVICES.map((srv) => {
                  const active = form.services.includes(srv);
                  return (
                    <button
                      key={srv}
                      type="button"
                      onClick={() => toggleService(srv)}
                      className={[
                        'h-[30px] rounded-[8px] px-3 text-[11px] font-medium transition-colors duration-150 cursor-pointer',
                        active
                          ? 'bg-[#292929] text-[#F5D66F]'
                          : 'border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929]',
                      ].join(' ')}
                    >
                      {srv}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="cli-notes" className="block text-[12px] font-medium text-[#292929]">
                Account Notes
              </label>
              <textarea
                id="cli-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                className="mt-1.5 w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
