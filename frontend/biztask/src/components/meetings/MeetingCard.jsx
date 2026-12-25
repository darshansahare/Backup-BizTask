import { useEffect, useRef, useState } from 'react';
import {
  formatDuration,
  formatMeetingDateShort,
  formatTime12h,
  isMeetingEligibleToJoin,
  MEETING_TYPE_META,
} from '../../data/meetingsData';
import StatusBadge from '../dashboard/StatusBadge';
import {
  IconAttendance,
  IconCalendar,
  IconExternalLink,
  IconMapPin,
  IconMeetings,
  IconMoreVertical,
  IconTeams,
} from '../icons/NavIcons';

/**
 * Compact meeting schedule card with subtle type indicator and contextual actions.
 */
export default function MeetingCard({
  meeting,
  onSelect,
  onEdit,
  onReschedule,
  onMarkCompleted,
  onRequestCancel,
  canModify = true,
  compact = false,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const typeMeta = MEETING_TYPE_META[meeting.type] || MEETING_TYPE_META.Internal;
  const participantCount =
    (meeting.participantIds?.length || 0) + (meeting.externalParticipants?.length || 0);
  const canJoin = isMeetingEligibleToJoin(meeting);
  const isActive = meeting.status === 'Scheduled' || meeting.status === 'Rescheduled';

  return (
    <article
      className={[
        'relative flex flex-col justify-between rounded-[14px] border border-[#E4E1E0] bg-white transition-colors duration-150 hover:border-[#C9C5C0]',
        compact ? 'p-3.5' : 'p-4',
      ].join(' ')}
    >
      {/* Subtle left accent strip differentiating Internal / Employee / Client */}
      <span
        aria-hidden="true"
        className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${typeMeta.barClass}`}
      />

      <div className="pl-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-[1.3] ${typeMeta.pillClass}`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${typeMeta.dotClass}`} />
                {meeting.type}
              </span>
              <StatusBadge label={meeting.status} />
            </div>

            <button
              type="button"
              onClick={() => onSelect(meeting)}
              className="text-left text-[14px] font-semibold leading-snug text-[#292929] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929] cursor-pointer break-words"
            >
              {meeting.title}
            </button>

            {(meeting.clientName || meeting.projectName || meeting.teamName) && (
              <p className="mt-0.5 truncate text-[12px] text-[#666662]">
                {meeting.clientName
                  ? `${meeting.clientName}${meeting.projectName ? ` · ${meeting.projectName}` : ''}`
                  : meeting.projectName || meeting.teamName}
              </p>
            )}
          </div>

          {/* Contextual action menu */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={`Actions for ${meeting.title}`}
              aria-expanded={menuOpen}
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-transparent text-[#52524E] hover:border-[#E4E1E0] hover:bg-[#F8F8F6] hover:text-[#292929] transition-colors cursor-pointer"
            >
              <IconMoreVertical className="w-[15px] h-[15px]" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-9 z-30 w-44 rounded-[12px] border border-[#E4E1E0] bg-white p-1.5 shadow-sm"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSelect(meeting);
                  }}
                  className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                >
                  View Details
                </button>
                {canModify && meeting.status !== 'Cancelled' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(meeting);
                    }}
                    className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                  >
                    Edit Meeting
                  </button>
                )}
                {canModify && isActive && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onReschedule(meeting);
                      }}
                      className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onMarkCompleted(meeting);
                      }}
                      className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#1F4A2E] hover:bg-[#D7E8DC]/40 cursor-pointer"
                    >
                      Mark as Completed
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onRequestCancel(meeting);
                      }}
                      className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/60 cursor-pointer"
                    >
                      Cancel Meeting
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Core Metadata */}
        <div className="mt-3 grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-1.5 text-[12px] text-[#52524E]">
          <div className="flex items-center gap-1.5 min-w-0">
            <IconCalendar className="w-[14px] h-[14px] shrink-0 text-[#6E6E6B]" />
            <span className="truncate font-medium text-[#292929]">
              {formatMeetingDateShort(meeting.date)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <IconAttendance className="w-[14px] h-[14px] shrink-0 text-[#6E6E6B]" />
            <span className="truncate">
              {formatTime12h(meeting.startTime)} · {formatDuration(meeting.startTime, meeting.endTime)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <IconTeams className="w-[14px] h-[14px] shrink-0 text-[#6E6E6B]" />
            <span className="truncate">
              {participantCount} {participantCount === 1 ? 'participant' : 'participants'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            {meeting.mode === 'Online' ? (
              <IconMeetings className="w-[14px] h-[14px] shrink-0 text-[#6E6E6B]" />
            ) : (
              <IconMapPin className="w-[14px] h-[14px] shrink-0 text-[#6E6E6B]" />
            )}
            <span className="truncate">{meeting.mode}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-3">
          <button
            type="button"
            onClick={() => onSelect(meeting)}
            className="inline-flex h-[32px] items-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] transition-colors cursor-pointer"
          >
            View Details
          </button>

          {canJoin ? (
            <a
              href={meeting.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[32px] items-center gap-1.5 rounded-[24px] bg-[#292929] px-3.5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer"
            >
              <span>Join Meeting</span>
              <IconExternalLink className="w-[12px] h-[12px] text-[#F5D66F]" />
            </a>
          ) : (
            <span className="text-[11px] font-medium text-[#6E6E6B]">
              {meeting.mode === 'In-person'
                ? 'In-person session'
                : meeting.status === 'Completed'
                  ? 'Session completed'
                  : meeting.status === 'Cancelled'
                    ? 'Cancelled'
                    : 'No valid join link'}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
