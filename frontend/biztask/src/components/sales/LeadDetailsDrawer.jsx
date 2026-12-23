import { useEffect, useState } from 'react';
import { addDaysToDateStr, getTodayDateStr } from '../../utils/dateTime';
import {
  formatCurrencyINR,
  isFollowUpOverdue,
  PIPELINE_STAGES,
} from '../../data/salesPipelineData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconArrowRight, IconClose, IconEdit } from '../icons/NavIcons';

function formatDate(dateStr) {
  if (!dateStr) return 'Not scheduled';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Right-side Lead Details Drawer (full-screen on mobile).
 * Allows updating details, changing stage, scheduling follow-ups, and logging internal notes.
 */
export default function LeadDetailsDrawer({
  lead,
  employees,
  onClose,
  onEdit,
  onRequestStageChange,
  onScheduleFollowUp,
  onAddNote,
  onNavigateOnboarding,
}) {
  if (!lead) return null;
  return (
    <LeadDetailsDrawerContent
      key={lead.id}
      lead={lead}
      employees={employees}
      onClose={onClose}
      onEdit={onEdit}
      onRequestStageChange={onRequestStageChange}
      onScheduleFollowUp={onScheduleFollowUp}
      onAddNote={onAddNote}
      onNavigateOnboarding={onNavigateOnboarding}
    />
  );
}

function LeadDetailsDrawerContent({
  lead,
  employees,
  onClose,
  onEdit,
  onRequestStageChange,
  onScheduleFollowUp,
  onAddNote,
  onNavigateOnboarding,
}) {
  const [followUpDate, setFollowUpDate] = useState(lead.followUpDate || addDaysToDateStr(getTodayDateStr(), 2));
  const [followUpNote, setFollowUpNote] = useState(lead.followUpNote || '');
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const repObj = employees.find((e) => e.id === lead.assignedRepId);
  const overdue = isFollowUpOverdue(lead);

  const handleFollowUpSubmit = (e) => {
    e.preventDefault();
    if (!followUpDate) return;
    onScheduleFollowUp(lead.id, followUpDate, followUpNote.trim());
  };

  const handleNoteSubmit = (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    onAddNote(lead.id, newNote.trim());
    setNewNote('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Lead details for ${lead.companyName}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[600px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[12px] font-semibold text-[#6E6E6B]">{lead.id}</span>
            <StatusBadge label={lead.stage} />
            <StatusBadge label={lead.priority} />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(lead)}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              <IconEdit className="w-[14px] h-[14px]" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close lead details"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
            >
              <IconClose />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Company & Contact Header */}
          <div>
            <h2 className="text-[17px] font-semibold text-[#292929]">{lead.companyName}</h2>
            <p className="mt-0.5 text-[12px] text-[#52524E]">
              {lead.contactPerson} · {lead.email} · {lead.phone}
            </p>
            <p className="mt-0.5 text-[11px] text-[#666662]">Source: {lead.leadSource}</p>
          </div>

          {/* Converted / Lost Banner */}
          {lead.stage === 'Converted' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-[#B8D8C2] bg-[#D7E8DC]/60 px-4 py-3">
              <div>
                <p className="text-[12px] font-semibold text-[#1F4A2E]">
                  Converted Lead — Pending Client Onboarding Approval
                </p>
                <p className="text-[11px] text-[#1F4A2E]">
                  Client account activation requires Super Admin/Admin approval in Client Management.
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateOnboarding}
                className="inline-flex h-[30px] items-center gap-1 rounded-[24px] bg-[#292929] px-3 text-[11px] font-medium text-[#F5D66F] cursor-pointer"
              >
                <span>Client Onboarding</span>
                <IconArrowRight className="w-[12px] h-[12px]" />
              </button>
            </div>
          )}

          {lead.stage === 'Lost' && (
            <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 py-3">
              <span className="block text-[11px] font-semibold text-[#52524E]">
                Marked Lost (History Retained)
              </span>
              <p className="mt-0.5 text-[12px] text-[#292929]">
                {lead.lostReason || 'No reason recorded.'}
              </p>
            </div>
          )}

          {/* Key Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">
                Estimated Deal Value
              </span>
              <p className="mt-1 text-[16px] font-bold text-[#292929]">
                {formatCurrencyINR(lead.estimatedValue)}
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">
                Assigned Representative
              </span>
              <div className="mt-1.5 flex items-center gap-2">
                <EmployeeAvatar
                  name={lead.assignedRepName}
                  initials={repObj?.initials}
                  avatarUrl={repObj?.avatarUrl}
                  size="sm"
                />
                <span className="text-[13px] font-semibold text-[#292929]">
                  {lead.assignedRepName}
                </span>
              </div>
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <span className="block text-[11px] font-medium text-[#6E6E6B]">
                Interested Services
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {lead.services.map((srv) => (
                  <span
                    key={srv}
                    className="rounded-full bg-[#CBD9E6]/65 px-2.5 py-0.5 text-[11px] font-medium text-[#292929]"
                  >
                    {srv}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
              <label
                htmlFor="details-stage-select"
                className="block text-[11px] font-medium text-[#6E6E6B]"
              >
                Pipeline Stage
              </label>
              <select
                id="details-stage-select"
                value={lead.stage}
                onChange={(e) => onRequestStageChange(lead, e.target.value)}
                className="mt-1.5 h-[34px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Schedule Follow-up */}
          <form
            onSubmit={handleFollowUpSubmit}
            className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-semibold text-[#292929]">Upcoming Follow-up</h3>
                <p
                  className={[
                    'text-[11px]',
                    overdue ? 'font-semibold text-[#8E2A2A]' : 'text-[#666662]',
                  ].join(' ')}
                >
                  Current: {formatDate(lead.followUpDate)}
                  {overdue ? ' (Overdue)' : ''}
                </p>
              </div>
              <span className="rounded-full bg-white border border-[#E4E1E0] px-2.5 py-0.5 text-[10px] font-medium text-[#52524E]">
                Notification Ready
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="date"
                aria-label="Follow-up date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="h-[36px] rounded-[12px] border border-[#E4E1E0] bg-white px-2.5 text-[12px] text-[#292929]"
              />
              <input
                type="text"
                aria-label="Follow-up note"
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="Follow-up agenda..."
                className="h-[36px] sm:col-span-2 rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-[32px] rounded-[24px] bg-[#292929] px-3.5 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
              >
                Schedule Follow-up
              </button>
            </div>
          </form>

          {/* Internal Notes */}
          <div className="rounded-[14px] border border-[#E4E1E0] p-4 space-y-2.5">
            <h3 className="text-[13px] font-semibold text-[#292929]">Internal Notes</h3>
            <p className="text-[12px] text-[#52524E]">
              {lead.notes || 'No internal notes recorded yet.'}
            </p>
            <form onSubmit={handleNoteSubmit} className="flex flex-wrap gap-2 pt-1">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Add internal interaction note (backend integration ready)..."
                aria-label="Add internal note"
                className="h-[34px] flex-1 min-w-[180px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newNote.trim()}
                className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] disabled:opacity-45 cursor-pointer"
              >
                Log Note
              </button>
            </form>
          </div>

          {/* Communication History */}
          <div>
            <h3 className="text-[14px] font-semibold text-[#292929]">Communication History</h3>
            {lead.communicationHistory?.length > 0 ? (
              <ul className="mt-2.5 space-y-2">
                {lead.communicationHistory.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#292929]">
                        {item.channel}
                      </span>
                      <span className="text-[10px] text-[#7A7A76]">{item.timestamp}</span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#52524E]">{item.summary}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-[12px] text-[#8A8A85]">
                No communication history logged yet.
              </p>
            )}
          </div>

          {/* Activity Timeline */}
          <div>
            <h3 className="text-[14px] font-semibold text-[#292929]">Activity Timeline</h3>
            <ol className="mt-2.5 space-y-2.5">
              {(lead.timeline || []).map((entry, idx) => (
                <li key={entry.id} className="relative flex items-start gap-2.5">
                  {idx !== lead.timeline.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[5px] top-4 bottom-[-10px] w-[1px] bg-[#E4E1E0]"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-[#292929]"
                  />
                  <div className="min-w-0">
                    <p className="text-[12px] text-[#292929]">{entry.text}</p>
                    <span className="text-[10px] text-[#8A8A85]">{entry.timestamp}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
