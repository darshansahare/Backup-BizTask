import { useEffect, useMemo } from 'react';
import {
  formatFullDate,
  formatTime12h,
  PLATFORM_META,
} from '../../data/contentCalendarData';
import { getClientApprovalLabel } from '../../data/taskManagementData';
import StatusBadge from '../dashboard/StatusBadge';
import {
  IconAttendance,
  IconCalendar,
  IconClose,
  IconEdit,
  IconPaperclip,
  IconTrash,
} from '../icons/NavIcons';

/**
 * Right-side drawer presenting full content schedule metadata, media preview,
 * linked task approval status, internal notes (role-gated), activity history, and actions.
 */
export default function ContentDetailsDrawer({
  item,
  tasks,
  permissions,
  onClose,
  onEdit,
  onReschedule,
  onRequestDelete,
}) {
  useEffect(() => {
    if (!item) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [item, onClose]);

  const linkedTask = useMemo(
    () => (item?.linkedTaskId ? tasks.find((t) => t.id === item.linkedTaskId) || null : null),
    [item, tasks],
  );

  if (!item) return null;

  const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Content details for ${item.title}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[540px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <span className="text-[11px] font-semibold text-[#6E6E6B]">{item.id}</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.pillClass}`}
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                  {item.platform} · {item.contentType}
                </span>
                <StatusBadge label={item.status} />
              </div>

              <h2 className="text-[18px] font-semibold leading-snug text-[#292929]">
                {item.title}
              </h2>
              <p className="mt-1 text-[12px] text-[#666662]">
                {item.clientName}
                {item.projectName ? ` · ${item.projectName}` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close content details"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929] cursor-pointer"
            >
              <IconClose className="w-[16px] h-[16px]" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {permissions.isReadOnly && (
            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2 text-[11px] text-[#52524E]">
              {permissions.isClientPortal
                ? 'Client view (read-only): Showing content records linked to your account.'
                : 'Read-only access: Editing and schedule updates are managed by Super Admin, Admin, or Team Leads.'}
            </div>
          )}

          {/* Schedule & Assignment Summary */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="flex items-start gap-2">
                <IconCalendar className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Publishing Date</p>
                  <p className="font-semibold text-[#292929]">{formatFullDate(item.publishDate)}</p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <IconAttendance className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Publishing Time</p>
                  <p className="font-semibold text-[#292929]">{formatTime12h(item.publishTime)}</p>
                </div>
              </div>

              {item.teamName && (
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Assigned Team</p>
                  <p className="font-semibold text-[#292929]">{item.teamName}</p>
                </div>
              )}

              {permissions.canViewEmployeeDetails && item.assignedEmployeeName && (
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Assigned Employee</p>
                  <p className="font-semibold text-[#292929]">{item.assignedEmployeeName}</p>
                </div>
              )}
            </div>

            {linkedTask && (
              <div className="border-t border-[#E4E1E0] pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#52524E]">
                  Linked Task: <strong className="text-[#292929]">{linkedTask.id}</strong> (
                  {linkedTask.status})
                </span>
                <StatusBadge label={getClientApprovalLabel(linkedTask)} />
              </div>
            )}
          </section>

          {/* Caption / Description */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">
              Caption / Description
            </h3>
            <p className="rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-3 text-[13px] leading-relaxed text-[#292929]">
              {item.caption}
            </p>
          </section>

          {/* Attached Media Preview */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
              Media Attachments ({item.attachments?.length || 0})
            </h3>
            {item.attachments && item.attachments.length > 0 ? (
              <div className="space-y-2.5">
                {item.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/65 p-3 space-y-2"
                  >
                    {att.kind === 'image' && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="max-h-[220px] w-full rounded-[10px] object-cover border border-[#E4E1E0] bg-white"
                      />
                    ) : att.kind === 'video' && att.previewUrl ? (
                      <video
                        src={att.previewUrl}
                        controls
                        className="max-h-[220px] w-full rounded-[10px] bg-black"
                      />
                    ) : null}
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <IconPaperclip className="w-[14px] h-[14px] shrink-0 text-[#6E6E6B]" />
                        <span className="truncate font-medium text-[#292929]">{att.name}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#666662]">{att.size}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-[#666662]">No media files attached yet.</p>
            )}
          </section>

          {/* Internal Notes (Never shown in Client portal) */}
          {permissions.canViewInternalNotes && (
            <section>
              <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">Internal Notes</h3>
              <p className="rounded-[12px] border border-[#E4E1E0] bg-[#E7DDC5]/35 px-3.5 py-2.5 text-[12px] text-[#3F3522]">
                {item.internalNotes || 'No internal production notes recorded.'}
              </p>
            </section>
          )}

          {/* Activity History */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">Activity History</h3>
            <ol className="space-y-2.5">
              {(item.activityHistory || []).map((entry, idx) => (
                <li key={`${entry.timestamp}-${idx}`} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#292929]"
                  />
                  <div>
                    <p className="text-[12px] text-[#292929]">{entry.text}</p>
                    <p className="text-[10px] text-[#8A8A85]">{entry.timestamp}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Permitted Footer Actions */}
        {(permissions.canEdit || permissions.canReschedule || permissions.canDelete) && (
          <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {permissions.canEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                  >
                    <IconEdit className="w-[13px] h-[13px] text-[#F5D66F]" />
                    <span>Edit Content</span>
                  </button>
                )}

                {permissions.canReschedule && (
                  <button
                    type="button"
                    onClick={() => onReschedule(item)}
                    className="inline-flex h-[36px] items-center rounded-[8px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                  >
                    Reschedule
                  </button>
                )}
              </div>

              {permissions.canDelete && (
                <button
                  type="button"
                  onClick={() => onRequestDelete(item)}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] border border-[#E9C1C1] bg-white px-3.5 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
                >
                  <IconTrash className="w-[13px] h-[13px]" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
