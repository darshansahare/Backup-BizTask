import { useEffect, useState } from 'react';
import { formatAttendanceDate } from '../../data/attendanceData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconClose, IconLock, IconPaperclip } from '../icons/NavIcons';

/**
 * Right-side drawer presenting a daily employee work report:
 * completed activities, work in progress, related tasks, blockers, Lead review notes,
 * and attendance checkout prerequisite state.
 */
export default function DailyReportDetailsDrawer({
  report,
  savedLeadNote = '',
  onSaveLeadNote,
  readOnlyReview = false,
  onClose,
}) {
  if (!report) return null;
  return (
    <DailyReportDetailsDrawerContent
      key={report.id}
      report={report}
      savedLeadNote={savedLeadNote || report.leadNotes || ''}
      onSaveLeadNote={onSaveLeadNote}
      readOnlyReview={readOnlyReview}
      onClose={onClose}
    />
  );
}

function DailyReportDetailsDrawerContent({
  report,
  savedLeadNote,
  onSaveLeadNote,
  readOnlyReview,
  onClose,
}) {
  const [leadNoteDraft, setLeadNoteDraft] = useState(savedLeadNote);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSave = () => {
    onSaveLeadNote(report.id, leadNoteDraft.trim());
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Daily work report for ${report.employeeName}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[520px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <EmployeeAvatar
              name={report.employeeName}
              initials={report.employeeInitials}
              avatarUrl={report.employeeAvatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                <h2 className="text-[17px] font-semibold text-[#292929] truncate">
                  {report.employeeName}
                </h2>
                <StatusBadge
                  label={report.reportStatus}
                  variant={
                    report.reportStatus === 'Submitted'
                      ? 'Approved'
                      : report.reportStatus === 'Pending'
                        ? 'Rescheduled'
                        : 'Missing'
                  }
                />
              </div>
              <p className="text-[12px] text-[#666662] truncate">
                {report.employeeId} · {report.department} · {report.teamName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily report drawer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Meta */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 grid grid-cols-2 gap-3 text-[12px]">
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Report Date</p>
              <p className="font-semibold text-[#292929]">
                {formatAttendanceDate(report.reportDate)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Submission Time</p>
              <p className="font-semibold text-[#292929]">
                {report.submittedAt
                  ? `${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(report.submittedAt))} IST`
                  : 'Submission timestamp unavailable'}
              </p>
            </div>
            <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0] pt-2.5 text-[11px] text-[#52524E]">
              <span>{report.checkoutBlockedNote}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#52524E]">
                <IconLock className="w-[10px] h-[10px]" />
                <span>Original report read-only</span>
              </span>
            </div>
          </section>

          {/* Completed Activities */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">
              Completed Activities
            </h3>
            <ul className="space-y-1.5 rounded-[12px] border border-[#E4E1E0] bg-white p-3.5 text-[12px] text-[#292929]">
              {report.completedActivities.map((act, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#292929]" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Work in Progress & Progress Updates */}
          <section className="space-y-3">
            <div>
              <h3 className="text-[13px] font-semibold text-[#292929] mb-1">Work in Progress</h3>
              <p className="rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2.5 text-[12px] text-[#52524E]">
                {report.workInProgress}
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#292929] mb-1">Progress Updates</h3>
              <p className="rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2.5 text-[12px] text-[#52524E]">
                {report.progressUpdates}
              </p>
            </div>

            {report.challenges && (
              <div>
                <h3 className="text-[13px] font-semibold text-[#292929] mb-1">
                  Challenges / Blockers
                </h3>
                <p className="rounded-[12px] border border-[#E7C658] bg-[#F5D66F]/20 px-3.5 py-2.5 text-[12px] text-[#292929]">
                  {report.challenges}
                </p>
              </div>
            )}
          </section>

          {/* Related Tasks */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
              Related Tasks ({report.relatedTasks.length})
            </h3>
            {report.relatedTasks.length > 0 ? (
              <ul className="space-y-2">
                {report.relatedTasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#292929]">{t.title}</p>
                      <p className="text-[11px] text-[#666662]">
                        {t.id} · {t.projectName || 'Internal'}
                      </p>
                    </div>
                    <StatusBadge label={t.status} className="shrink-0" />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-[#666662]">No assigned tasks linked for this day.</p>
            )}
          </section>

          {/* Attachments (when available) */}
          {Array.isArray(report.attachments) && report.attachments.length > 0 && (
            <section>
              <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
                Report Attachments ({report.attachments.length})
              </h3>
              <ul className="space-y-1.5">
                {report.attachments.map((att, idx) => (
                  <li
                    key={att.id || idx}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E4E1E0] bg-white px-3 py-2 text-[12px]"
                  >
                    <span className="flex items-center gap-1.5 truncate font-medium text-[#292929]">
                      <IconPaperclip className="w-[13px] h-[13px] shrink-0 text-[#6E6E6B]" />
                      <span className="truncate">{att.name}</span>
                    </span>
                    {att.size && <span className="text-[11px] text-[#666662] shrink-0">{att.size}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Team Lead / Review Notes */}
          <section>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-[13px] font-semibold text-[#292929]">
                Team Lead Review Feedback
              </h3>
              {savedNotice && <span className="text-[11px] font-medium text-[#1F4A2E]">Review saved</span>}
            </div>
            {readOnlyReview ? (
              <p className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[12px] text-[#52524E]">
                {savedLeadNote || 'No Team Lead feedback recorded yet.'}
              </p>
            ) : (
              <>
                <textarea
                  rows={2}
                  aria-label="Team Lead review feedback"
                  value={leadNoteDraft}
                  onChange={(e) => setLeadNoteDraft(e.target.value)}
                  placeholder="Record review feedback for this employee report without altering original submission..."
                  className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#666662]">
                    {savedLeadNote ? 'Status: Reviewed' : 'Status: Pending Review'}
                  </span>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={!leadNoteDraft.trim() || leadNoteDraft === savedLeadNote}
                    className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] disabled:opacity-50 cursor-pointer"
                  >
                    Save Review Feedback
                  </button>
                </div>
              </>
            )}
          </section>
        </div>

        <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
