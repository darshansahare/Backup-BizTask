import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconChevronLeft, IconChevronRight } from '../icons/NavIcons';

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const STATUS_CELL_CLASSES = {
  present: 'bg-[#D7E8DC] text-[#1F4A2E]',
  absent: 'bg-[#FBE4E4] text-[#8E2A2A]',
  leave: 'bg-[#F5D66F]/85 text-[#292929]',
  wfh: 'bg-[#CBD9E6] text-[#1F3448]',
  halfDay: 'bg-[#FCE1C8] text-[#9A4A12]',
  weekly_off: 'bg-[#E4E1E0]/85 text-[#666662]',
  upcoming: 'text-[#9E9E99]',
};

const STATUS_LABELS = {
  present: 'Present',
  absent: 'Absent',
  leave: 'Leave',
  wfh: 'WFH',
  halfDay: 'Half-Day',
  weekly_off: 'Weekly Off',
  upcoming: 'Upcoming',
};

const LEGEND_ITEMS = [
  { key: 'present', label: 'Present', dotClass: 'bg-[#5FA878]' },
  { key: 'absent', label: 'Absent', dotClass: 'bg-[#D95353]' },
  { key: 'leave', label: 'Leave', dotClass: 'bg-[#E5B82A]' },
  { key: 'wfh', label: 'WFH', dotClass: 'bg-[#6F9CC9]' },
  { key: 'halfDay', label: 'Half-Day', dotClass: 'bg-[#E08A3C]' },
  { key: 'weekly_off', label: 'Weekly Off', dotClass: 'bg-[#9E9E99]' },
];

/**
 * Compact ~280px monthly attendance calendar popover.
 * Supports inline absolute anchoring (cards/drawers) and viewport-clamped portal
 * anchoring (`anchorEl`) so table `overflow-x-auto` containers never clip it.
 */
export default function AttendanceCalendarPopover({
  year,
  monthIndex,
  monthData,
  canPrev,
  canNext,
  onPrevMonth,
  onNextMonth,
  anchorEl = null,
}) {
  const popoverRef = useRef(null);
  const [coords, setCoords] = useState(null);

  useLayoutEffect(() => {
    if (!anchorEl) return undefined;

    const updatePosition = () => {
      if (!anchorEl) return;
      const rect = anchorEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(280, vw - 24);
      const height = popoverRef.current?.offsetHeight || 340;

      let left = rect.right - width;
      left = Math.max(12, Math.min(left, vw - width - 12));

      let top = rect.bottom + 8;
      if (top + height > vh - 12) {
        const flippedTop = rect.top - height - 8;
        if (flippedTop >= 12 && flippedTop + height <= vh - 12) {
          top = flippedTop;
        } else {
          top = Math.max(12, vh - height - 12);
        }
      }

      setCoords({ top, left, width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [anchorEl, year, monthIndex]);

  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const leadingBlanks = Array.from({ length: firstDayOfWeek }, (_, i) => `blank-${i}`);

  const content = (
    <div
      ref={popoverRef}
      role="dialog"
      data-attendance-popover="true"
      aria-label={`${monthData.monthLabel} attendance calendar`}
      style={
        anchorEl
          ? {
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              width: coords ? `${coords.width}px` : '280px',
            }
          : undefined
      }
      className={
        anchorEl
          ? 'z-[60] rounded-[16px] border border-[#E4E1E0] bg-white p-3.5 shadow-md'
          : 'absolute right-0 top-[calc(100%+8px)] z-30 w-[280px] max-w-[calc(100vw-48px)] rounded-[16px] border border-[#E4E1E0] bg-white p-3.5 shadow-sm'
      }
    >
      {/* Month & Year Header with Prev/Next */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4E1E0]">
        <button
          type="button"
          onClick={onPrevMonth}
          disabled={!canPrev}
          aria-label="Previous month"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <IconChevronLeft />
        </button>

        <span className="text-[12px] font-semibold text-[#292929]">
          {monthData.monthLabel}
        </span>

        <button
          type="button"
          onClick={onNextMonth}
          disabled={!canNext}
          aria-label="Next month"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <IconChevronRight />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="mt-2.5 grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((wd) => (
          <span
            key={wd}
            className="text-[10px] font-medium text-[#7A7A76] py-0.5"
          >
            {wd}
          </span>
        ))}
      </div>

      {/* Date Grid */}
      <div className="mt-1 grid grid-cols-7 gap-1 text-center">
        {leadingBlanks.map((blankId) => (
          <span key={blankId} aria-hidden="true" className="h-[28px]" />
        ))}

        {monthData.days.map(({ day, status }) => (
          <span
            key={day}
            title={`${monthData.monthLabel} ${day}: ${STATUS_LABELS[status] || status}`}
            className={[
              'flex h-[28px] items-center justify-center rounded-[8px] text-[11px] font-medium select-none',
              STATUS_CELL_CLASSES[status] || STATUS_CELL_CLASSES.upcoming,
            ].join(' ')}
          >
            {day}
          </span>
        ))}
      </div>

      {/* Minimal Color Legend */}
      <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-1.5 border-t border-[#E4E1E0] pt-2.5">
        {LEGEND_ITEMS.map((item) => (
          <div key={item.key} className="flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
            />
            <span className="truncate text-[10px] font-medium text-[#52524E]">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  if (anchorEl && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
}
