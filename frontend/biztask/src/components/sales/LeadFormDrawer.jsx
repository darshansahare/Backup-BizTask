import { useEffect, useState } from 'react';
import { addDaysToDateStr, getTodayDateStr } from '../../utils/dateTime';
import {
  AVAILABLE_SERVICES,
  getEligibleSalesReps,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  PIPELINE_STAGES,
  validateLeadForm,
} from '../../data/salesPipelineData';
import { IconClose } from '../icons/NavIcons';

function buildInitialForm(editingLead, reps) {
  if (editingLead) {
    return {
      companyName: editingLead.companyName || '',
      contactPerson: editingLead.contactPerson || '',
      email: editingLead.email || '',
      phone: editingLead.phone || '',
      leadSource: editingLead.leadSource || LEAD_SOURCES[0],
      services: editingLead.services ? [...editingLead.services] : [],
      estimatedValue:
        editingLead.estimatedValue !== undefined && editingLead.estimatedValue !== null
          ? String(editingLead.estimatedValue)
          : '',
      assignedRepId: editingLead.assignedRepId || reps[0]?.id || '',
      followUpDate: editingLead.followUpDate || '',
      priority: editingLead.priority || 'Medium',
      stage: editingLead.stage || 'New',
      notes: editingLead.notes || '',
    };
  }

  return {
    companyName: '',
    contactPerson: '',
    email: '',
    phone: '',
    leadSource: LEAD_SOURCES[0],
    services: [AVAILABLE_SERVICES[0]],
    estimatedValue: '',
    assignedRepId: reps[0]?.id || '',
    followUpDate: addDaysToDateStr(getTodayDateStr(), 2),
    priority: 'Medium',
    stage: 'New', // Default new leads to New stage
    notes: '',
  };
}

/**
 * Right-side drawer (full-screen on mobile) for Add Lead / Edit Lead.
 */
export default function LeadFormDrawer({
  isOpen,
  editingLead,
  leads,
  employees,
  onClose,
  onSave,
}) {
  if (!isOpen) return null;
  return (
    <LeadFormDrawerContent
      key={editingLead?.id || 'new-lead'}
      editingLead={editingLead}
      leads={leads}
      employees={employees}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function LeadFormDrawerContent({ editingLead, leads, employees, onClose, onSave }) {
  const reps = getEligibleSalesReps(employees);
  const [form, setForm] = useState(() => buildInitialForm(editingLead, reps));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const toggleService = (service) => {
    setForm((prev) => {
      const exists = prev.services.includes(service);
      return {
        ...prev,
        services: exists
          ? prev.services.filter((s) => s !== service)
          : [...prev.services, service],
      };
    });
    if (errors.services) setErrors((p) => ({ ...p, services: undefined }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateLeadForm(form, leads, editingLead?.id || null);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const repObj = reps.find((r) => r.id === form.assignedRepId);
    onSave({
      companyName: form.companyName.trim(),
      contactPerson: form.contactPerson.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      leadSource: form.leadSource,
      services: form.services,
      estimatedValue: form.estimatedValue ? Number(form.estimatedValue) : 0,
      assignedRepId: form.assignedRepId,
      assignedRepName: repObj?.fullName || '',
      followUpDate: form.followUpDate,
      priority: form.priority,
      stage: form.stage,
      notes: form.notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={editingLead ? 'Edit Lead' : 'Add Lead'}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[560px] flex-col bg-white border-l border-[#E4E1E0]">
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div>
            <h2 className="text-[17px] font-semibold text-[#292929]">
              {editingLead ? `Edit ${editingLead.companyName}` : 'Add New Lead'}
            </h2>
            <p className="text-[11px] text-[#666662]">
              Capture prospect details and assign a sales representative
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lead form"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
          >
            <IconClose />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="lead-company" className="block text-[12px] font-medium text-[#292929]">
                  Company Name <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="lead-company"
                  type="text"
                  value={form.companyName}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, companyName: e.target.value }));
                    if (errors.companyName) setErrors((p) => ({ ...p, companyName: undefined }));
                  }}
                  placeholder="e.g., Horizon Foods"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.companyName && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.companyName}</p>
                )}
              </div>

              <div>
                <label htmlFor="lead-contact" className="block text-[12px] font-medium text-[#292929]">
                  Contact Person <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="lead-contact"
                  type="text"
                  value={form.contactPerson}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, contactPerson: e.target.value }));
                    if (errors.contactPerson)
                      setErrors((p) => ({ ...p, contactPerson: undefined }));
                  }}
                  placeholder="e.g., Maya Kulkarni"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.contactPerson && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.contactPerson}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="lead-email" className="block text-[12px] font-medium text-[#292929]">
                  Email Address <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="lead-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, email: e.target.value }));
                    if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                  }}
                  placeholder="contact@company.com"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="lead-phone" className="block text-[12px] font-medium text-[#292929]">
                  Phone Number <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="lead-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, phone: e.target.value }));
                    if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  placeholder="+91 98201 00000"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.phone && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.phone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="lead-source" className="block text-[12px] font-medium text-[#292929]">
                  Lead Source <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="lead-source"
                  value={form.leadSource}
                  onChange={(e) => setForm((p) => ({ ...p, leadSource: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {LEAD_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="lead-value" className="block text-[12px] font-medium text-[#292929]">
                  Estimated Deal Value (₹)
                </label>
                <input
                  id="lead-value"
                  type="number"
                  min="0"
                  step="1000"
                  value={form.estimatedValue}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, estimatedValue: e.target.value }));
                    if (errors.estimatedValue)
                      setErrors((p) => ({ ...p, estimatedValue: undefined }));
                  }}
                  placeholder="e.g., 250000"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.estimatedValue && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.estimatedValue}
                  </p>
                )}
              </div>
            </div>

            {/* Interested Services */}
            <div>
              <span className="block text-[12px] font-medium text-[#292929]">
                Interested Services <span className="text-[#8E2A2A]">*</span>
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {AVAILABLE_SERVICES.map((srv) => {
                  const active = form.services.includes(srv);
                  return (
                    <button
                      key={srv}
                      type="button"
                      onClick={() => toggleService(srv)}
                      className={[
                        'h-[30px] rounded-[24px] px-3 text-[11px] font-medium transition-colors duration-150 cursor-pointer',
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
              {errors.services && (
                <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.services}</p>
              )}
            </div>

            {/* Rep, Follow-up, Priority, Stage */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="lead-rep" className="block text-[12px] font-medium text-[#292929]">
                  Assigned Representative <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="lead-rep"
                  value={form.assignedRepId}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, assignedRepId: e.target.value }));
                    if (errors.assignedRepId)
                      setErrors((p) => ({ ...p, assignedRepId: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  <option value="">Select representative</option>
                  {reps.map((rep) => (
                    <option key={rep.id} value={rep.id}>
                      {rep.fullName} ({rep.department})
                    </option>
                  ))}
                </select>
                {errors.assignedRepId && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.assignedRepId}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="lead-followup" className="block text-[12px] font-medium text-[#292929]">
                  Follow-up Date
                </label>
                <input
                  id="lead-followup"
                  type="date"
                  value={form.followUpDate}
                  onChange={(e) => setForm((p) => ({ ...p, followUpDate: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lead-priority" className="block text-[12px] font-medium text-[#292929]">
                  Priority
                </label>
                <select
                  id="lead-priority"
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {LEAD_PRIORITIES.map((pri) => (
                    <option key={pri} value={pri}>
                      {pri}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="lead-stage" className="block text-[12px] font-medium text-[#292929]">
                  Pipeline Stage
                </label>
                <select
                  id="lead-stage"
                  value={form.stage}
                  onChange={(e) => setForm((p) => ({ ...p, stage: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {(editingLead
                    ? PIPELINE_STAGES.filter((s) => s !== 'Converted' && s !== 'Lost' || s === editingLead.stage)
                    : ['New', 'Contacted', 'Interested']
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="lead-notes" className="block text-[12px] font-medium text-[#292929]">
                Additional Notes
              </label>
              <textarea
                id="lead-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Context, prospect requirements, or follow-up agenda..."
                className="mt-1.5 w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              {editingLead ? 'Save Lead' : 'Add Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
