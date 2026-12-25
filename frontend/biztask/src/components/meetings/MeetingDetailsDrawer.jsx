import { useEffect, useMemo, useState } from 'react';
import { getTodayDateStr } from '../../utils/dateTime';
import {
  formatAttachmentSize,
  formatDuration,
  formatFullDate,
  formatTime12h,
  getAttachmentExtension,
  getParticipantDisplayList,
  isMeetingEligibleToJoin,
  isValidMeetingUrl,
  MEETING_TYPE_META,
} from '../../data/meetingsData';
import { downloadMeetingAttachment } from '../../services/meetingService';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import {
  IconAttendance,
  IconCalendar,
  IconClose,
  IconEdit,
  IconExternalLink,
  IconMapPin,
  IconMeetings,
  IconPaperclip,
  IconTrash,
} from '../icons/NavIcons';

/**
 * Right-side drawer presenting meeting agenda, organizer, participants,
 * join/location details, interactive notes, follow-up action items, and contextual controls.
 */
export default function MeetingDetailsDrawer({
  meeting,
  employees,
  authToken = '',
  canModify = true,
  onClose,
  onEdit,
  onReschedule,
  onMarkCompleted,
  onRequestCancel,
  onDelete,
  onSaveNotes,
  onAddActionItem,
  onToggleActionItem,
}) {
  if (!meeting) return null;
  return (
    <MeetingDetailsDrawerContent
      key={meeting.id}
      meeting={meeting}
      employees={employees}
      authToken={authToken}
      canModify={canModify}
      onClose={onClose}
      onEdit={onEdit}
      onReschedule={onReschedule}
      onMarkCompleted={onMarkCompleted}
      onRequestCancel={onRequestCancel}
      onDelete={onDelete}
      onSaveNotes={onSaveNotes}
      onAddActionItem={onAddActionItem}
      onToggleActionItem={onToggleActionItem}
    />
  );
}

function MeetingDetailsDrawerContent({
  meeting,
  employees,
  authToken = '',
  canModify,
  onClose,
  onEdit,
  onReschedule,
  onMarkCompleted,
  onRequestCancel,
  onDelete,
  onSaveNotes,
  onAddActionItem,
  onToggleActionItem,
}) {
  const [notesDraft, setNotesDraft] = useState(meeting.notes || '');
  const [notesSavedToast, setNotesSavedToast] = useState(false);
  const [newActionText, setNewActionText] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const participants = useMemo(
    () => getParticipantDisplayList(meeting, employees),
    [meeting, employees],
  );

  const typeMeta = MEETING_TYPE_META[meeting.type] || MEETING_TYPE_META.Internal;
  const canJoin = isMeetingEligibleToJoin(meeting);
  const hasValidLink = meeting.mode === 'Online' && isValidMeetingUrl(meeting.meetingLink);
  const isActive = meeting.status === 'Scheduled' || meeting.status === 'Rescheduled';
  const canMarkCompleted = isActive && meeting.date <= getTodayDateStr();

  const handleConfirmDelete = async () => {
    if (!onDelete || deleting) return;
    setDeleting(true);
    try {
      await onDelete(meeting);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const handleSaveNotesClick = () => {
    onSaveNotes(meeting.id, notesDraft.trim());
    setNotesSavedToast(true);
    setTimeout(() => setNotesSavedToast(false), 2000);
  };

  const handleAddActionSubmit = (e) => {
    e.preventDefault();
    const text = newActionText.trim();
    if (!text) return;
    onAddActionItem(meeting.id, text);
    setNewActionText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Meeting details for ${meeting.title}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[540px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <header className="border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <span className="text-[11px] font-semibold text-[#6E6E6B]">{meeting.id}</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${typeMeta.pillClass}`}
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${typeMeta.dotClass}`} />
                  {meeting.type}
                </span>
                <StatusBadge label={meeting.status} />
              </div>
              <h2 className="text-[18px] font-semibold leading-snug text-[#292929]">
                {meeting.title}
              </h2>
              <p className="mt-1 text-[12px] text-[#666662]">
                Organized by <span className="font-medium text-[#292929]">{meeting.organizerName}</span>
                {meeting.teamName ? ` · ${meeting.teamName}` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close meeting details"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929] cursor-pointer"
            >
              <IconClose className="w-[16px] h-[16px]" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {meeting.status === 'Cancelled' && (
            <div className="rounded-[12px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3.5 py-2.5 text-[12px] text-[#8E2A2A]">
              <p className="font-semibold">Meeting Cancelled</p>
              <p className="mt-0.5">
                {meeting.cancellationReason || 'No cancellation reason recorded.'}
              </p>
            </div>
          )}

          {/* Key Schedule Info */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="flex items-start gap-2">
                <IconCalendar className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Scheduled Date</p>
                  <p className="font-semibold text-[#292929]">{formatFullDate(meeting.date)}</p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <IconAttendance className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Time & Duration</p>
                  <p className="font-semibold text-[#292929]">
                    {formatTime12h(meeting.startTime)} – {formatTime12h(meeting.endTime)} (
                    {formatDuration(meeting.startTime, meeting.endTime)})
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 sm:col-span-2">
                {meeting.mode === 'Online' ? (
                  <IconMeetings className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                ) : (
                  <IconMapPin className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-[#6E6E6B]">
                    {meeting.mode === 'Online' ? 'Online Meeting Link' : 'Physical Location'}
                  </p>
                  {meeting.mode === 'Online' ? (
                    hasValidLink ? (
                      <a
                        href={meeting.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 break-all font-medium text-[#292929] underline underline-offset-2 hover:text-[#52524E]"
                      >
                        <span>{meeting.meetingLink}</span>
                        <IconExternalLink className="w-[12px] h-[12px] shrink-0" />
                      </a>
                    ) : (
                      <p className="font-medium text-[#666662]">No valid link provided</p>
                    )
                  ) : (
                    <p className="font-semibold text-[#292929]">{meeting.location || '—'}</p>
                  )}
                </div>
              </div>
            </div>

            {(meeting.clientName || meeting.projectName || meeting.reminder) && (
              <div className="flex flex-wrap gap-2 border-t border-[#E4E1E0] pt-3 text-[11px] text-[#52524E]">
                {meeting.clientName && (
                  <span className="rounded-full bg-white border border-[#E4E1E0] px-2.5 py-0.5">
                    Client: <strong className="text-[#292929]">{meeting.clientName}</strong>
                  </span>
                )}
                {meeting.projectName && (
                  <span className="rounded-full bg-white border border-[#E4E1E0] px-2.5 py-0.5">
                    Project: <strong className="text-[#292929]">{meeting.projectName}</strong>
                  </span>
                )}
                {meeting.reminder && (
                  <span className="rounded-full bg-white border border-[#E4E1E0] px-2.5 py-0.5">
                    Reminder: <strong className="text-[#292929]">{meeting.reminder}</strong>
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Agenda */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">Agenda</h3>
            <p className="text-[13px] leading-relaxed text-[#52524E]">
              {meeting.agenda || 'No written agenda provided.'}
            </p>
          </section>

          {/* Attachments */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-semibold text-[#292929]">
                Attachments ({Array.isArray(meeting.attachments) ? meeting.attachments.length : 0})
              </h3>
            </div>
            {!Array.isArray(meeting.attachments) || meeting.attachments.length === 0 ? (
              <p className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 px-3.5 py-2.5 text-[12px] text-[#666662]">
                No attachments uploaded for this meeting.
              </p>
            ) : (
              <ul className="divide-y divide-[#E4E1E0]/75 rounded-[14px] border border-[#E4E1E0] bg-white">
                {meeting.attachments.map((att) => (
                  <li key={att.id} className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929]">
                        <IconPaperclip className="w-[14px] h-[14px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-[#292929]">
                          {att.originalName}
                        </p>
                        <p className="truncate text-[11px] text-[#666662]">
                          {getAttachmentExtension(att.originalName).replace('.', '').toUpperCase() || 'FILE'} ·{' '}
                          {formatAttachmentSize(att.fileSize)}
                          {att.uploadedByName ? ` · ${att.uploadedByName}` : ''}
                        </p>
                      </div>
                    </div>
                    {authToken && (
                      <button
                        type="button"
                        onClick={() => downloadMeetingAttachment(authToken, meeting.id, att)}
                        className="shrink-0 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-1.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        Download
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Participants */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-semibold text-[#292929]">
                Participants ({participants.length})
              </h3>
            </div>
            <ul className="divide-y divide-[#E4E1E0]/75 rounded-[14px] border border-[#E4E1E0] bg-white">
              {participants.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmployeeAvatar
                      name={p.name}
                      initials={p.initials}
                      avatarUrl={p.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-[#292929]">{p.name}</p>
                      <p className="truncate text-[11px] text-[#666662]">{p.subtitle}</p>
                    </div>
                  </div>
                  {p.isExternal && (
                    <span className="shrink-0 rounded-full bg-[#CBD9E6]/60 px-2 py-0.5 text-[10px] font-medium text-[#1F3448]">
                      External
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Meeting Notes */}
          <section>
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-[13px] font-semibold text-[#292929]">Meeting Notes</h3>
              {notesSavedToast && (
                <span className="text-[11px] font-medium text-[#1F4A2E]">Notes saved</span>
              )}
            </div>
            <textarea
              rows={3}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Capture decisions, key takeaways, or discussion notes..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2.5 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveNotesClick}
                disabled={notesDraft === (meeting.notes || '')}
                className="h-[32px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Save Notes
              </button>
            </div>
          </section>

          {/* Follow-up Action Items */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
              Follow-up Action Items
            </h3>
            <form onSubmit={handleAddActionSubmit} className="flex gap-2 mb-2.5">
              <input
                type="text"
                value={newActionText}
                onChange={(e) => setNewActionText(e.target.value)}
                placeholder="Add follow-up action item..."
                aria-label="Add follow-up action item"
                className="h-[36px] flex-1 min-w-0 rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              <button
                type="submit"
                className="h-[36px] shrink-0 rounded-[24px] bg-[#292929] px-3.5 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
              >
                Add
              </button>
            </form>

            {meeting.actionItems && meeting.actionItems.length > 0 ? (
              <ul className="space-y-1.5">
                {meeting.actionItems.map((item) => (
                  <li key={item.id}>
                    <label className="flex items-start gap-2.5 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6]/60 px-3 py-2 cursor-pointer hover:bg-[#F8F8F6]">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => onToggleActionItem(meeting.id, item.id)}
                        className="mt-0.5 h-4 w-4 rounded border-[#C9C5C0] accent-[#292929]"
                      />
                      <span
                        className={[
                          'text-[12px] leading-snug',
                          item.done ? 'line-through text-[#8A8A85]' : 'text-[#292929]',
                        ].join(' ')}
                      >
                        {item.text}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-[#666662]">No follow-up action items recorded yet.</p>
            )}
          </section>

          {/* Activity History */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">Activity History</h3>
            <ol className="space-y-2.5">
              {(meeting.activityHistory || []).map((entry, idx) => (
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

        {/* Contextual Footer Actions */}
        <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canJoin && (
                <a
                  href={meeting.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer"
                >
                  <span>Join Meeting</span>
                  <IconExternalLink className="w-[13px] h-[13px] text-[#F5D66F]" />
                </a>
              )}

              {canModify && meeting.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => onEdit(meeting)}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                >
                  <IconEdit className="w-[13px] h-[13px]" />
                  <span>Edit</span>
                </button>
              )}

              {canModify && isActive && (
                <button
                  type="button"
                  onClick={() => onReschedule(meeting)}
                  className="inline-flex h-[36px] items-center rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                >
                  Reschedule
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canModify && isActive && canMarkCompleted && (
                <button
                  type="button"
                  onClick={() => onMarkCompleted(meeting)}
                  className="inline-flex h-[36px] items-center rounded-[24px] bg-[#D7E8DC] px-3.5 text-[12px] font-semibold text-[#1F4A2E] hover:bg-[#C6DEC9] cursor-pointer"
                >
                  Mark Completed
                </button>
              )}
              {canModify && isActive && (
                <button
                  type="button"
                  onClick={() => onRequestCancel(meeting)}
                  className="inline-flex h-[36px] items-center rounded-[24px] border border-[#E9C1C1] bg-white px-3.5 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
                >
                  Cancel Meeting
                </button>
              )}
              {canModify && onDelete && !confirmingDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex h-[36px] items-center gap-1 rounded-[24px] border border-[#E9C1C1] bg-white px-3 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/60 cursor-pointer"
                >
                  <IconTrash className="w-[13px] h-[13px]" />
                  <span>Delete</span>
                </button>
              )}
              {canModify && onDelete && confirmingDelete && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleConfirmDelete}
                    className="inline-flex h-[36px] items-center rounded-[24px] bg-[#8E2A2A] px-3.5 text-[12px] font-semibold text-white hover:bg-[#732121] cursor-pointer disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmingDelete(false)}
                    className="inline-flex h-[36px] items-center rounded-[24px] border border-[#E4E1E0] bg-white px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              )}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
