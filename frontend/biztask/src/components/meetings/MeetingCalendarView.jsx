import { useMemo, useState } from 'react';
import { getTodayDateStr } from '../../utils/dateTime';
import {
  formatDuration,
  formatFullDate,
  formatTime12h,
  MEETING_TYPE_META,
} from '../../data/meetingsData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconChevronLeft, IconChevronRight, IconPlus } from '../icons/NavIcons';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Native JavaScript Date monthly calendar for Meetings Management.
 * Rendered only when Calendar view is active.
 */
export default function MeetingCalendarView({
  meetings,
  onSelectMeeting,
  onScheduleForDate,
}) {
  const todayStr = getTodayDateStr();
  const [refYear, refMonth] = todayStr.split('-').map(Number);
  const [viewYear, setViewYear] = useState(refYear);
  const [viewMonthIndex, setViewMonthIndex] = useState(refMonth - 1);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const meetingsByDate = useMemo(() => {
    const map = new Map();
    meetings.forEach((m) => {
      if (!m.date) return;
      if (!map.has(m.date)) map.set(m.date, []);
      map.get(m.date).push(m);
    });
    map.forEach((list) => {
      list.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    });
    return map;
  }, [meetings]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonthIndex, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonthIndex + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDow; i += 1) {
      cells.push({ type: 'empty', key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = toDateKey(viewYear, viewMonthIndex, day);
      cells.push({
        type: 'day',
        key: dateKey,
        day,
        dateKey,
        dayMeetings: meetingsByDate.get(dateKey) || [],
      });
    }
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i += 1) {
      cells.push({ type: 'empty', key: `empty-end-${i}` });
    }
    return cells;
  }, [viewYear, viewMonthIndex, meetingsByDate]);

  const selectedDayMeetings = meetingsByDate.get(selectedDate) || [];

  const goPrevMonth = () => {
    if (viewMonthIndex === 0) {
      setViewYear((y) => y - 1);
      setViewMonthIndex(11);
    } else {
      setViewMonthIndex((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonthIndex === 11) {
      setViewYear((y) => y + 1);
      setViewMonthIndex(0);
    } else {
      setViewMonthIndex((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(refYear);
    setViewMonthIndex(refMonth - 1);
    setSelectedDate(getTodayDateStr());
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px]">
      {/* Monthly Grid */}
      <section
        aria-label="Monthly meetings calendar"
        className="lg:col-span-8 min-w-0 rounded-[14px] border border-[#E4E1E0] bg-white p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-semibold text-[#292929]">
              {MONTH_NAMES[viewMonthIndex]} {viewYear}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={goToday}
              className="h-[32px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] transition-colors cursor-pointer"
            >
              Today
            </button>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="flex h-[32px] w-[32px] items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
              >
                <IconChevronLeft className="w-[14px] h-[14px]" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="flex h-[32px] w-[32px] items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
              >
                <IconChevronRight className="w-[14px] h-[14px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Color Legend */}
        <div className="mt-3 mb-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-[#52524E]">
          {Object.values(MEETING_TYPE_META).map((meta) => (
            <span key={meta.label} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
              {meta.label}
            </span>
          ))}
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 text-center py-1.5">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6E6E6B]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell) => {
            if (cell.type === 'empty') {
              return (
                <div
                  key={cell.key}
                  className="min-h-[58px] sm:min-h-[86px] rounded-[10px] bg-[#F8F8F6]/50"
                />
              );
            }

            const isToday = cell.dateKey === getTodayDateStr();
            const isSelected = cell.dateKey === selectedDate;
            const count = cell.dayMeetings.length;

            return (
              <div
                key={cell.key}
                onClick={() => setSelectedDate(cell.dateKey)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDate(cell.dateKey);
                  }
                }}
                aria-label={`${formatFullDate(cell.dateKey)}, ${count} ${count === 1 ? 'meeting' : 'meetings'}`}
                aria-pressed={isSelected}
                className={[
                  'min-h-[58px] sm:min-h-[86px] rounded-[10px] border p-1.5 text-left transition-colors cursor-pointer flex flex-col justify-between min-w-0',
                  isSelected
                    ? 'border-[#292929] bg-[#F5D66F]/20'
                    : isToday
                      ? 'border-[#E7C658] bg-[#F5D66F]/10 hover:border-[#292929]/50'
                      : 'border-[#E4E1E0] bg-white hover:bg-[#F8F8F6]',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={[
                      'inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-semibold',
                      isToday
                        ? 'bg-[#292929] text-[#F5D66F]'
                        : 'text-[#292929]',
                    ].join(' ')}
                  >
                    {cell.day}
                  </span>

                  {count > 1 && (
                    <span
                      title={`${count} meetings scheduled`}
                      className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#292929]/10 px-1 text-[10px] font-semibold text-[#292929]"
                    >
                      {count}
                    </span>
                  )}
                </div>

                {/* Desktop/tablet compact event chips */}
                <div className="hidden sm:flex flex-col gap-1 mt-1 min-w-0">
                  {cell.dayMeetings.slice(0, 2).map((mtg) => {
                    const meta = MEETING_TYPE_META[mtg.type] || MEETING_TYPE_META.Internal;
                    return (
                      <button
                        key={mtg.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDate(cell.dateKey);
                          onSelectMeeting(mtg);
                        }}
                        title={`${mtg.title} (${formatTime12h(mtg.startTime)})`}
                        className={[
                          'w-full truncate rounded-[6px] border px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-85 cursor-pointer',
                          meta.calendarPillClass,
                          mtg.status === 'Cancelled' ? 'line-through opacity-60' : '',
                        ].join(' ')}
                      >
                        {mtg.title}
                      </button>
                    );
                  })}
                  {count > 2 && (
                    <span className="text-[10px] font-semibold text-[#52524E] px-1">
                      +{count - 2} more
                    </span>
                  )}
                </div>

                {/* Mobile compact dot indicator */}
                {count > 0 && (
                  <div className="flex sm:hidden items-center gap-1 mt-1 flex-wrap">
                    {cell.dayMeetings.slice(0, 3).map((mtg) => {
                      const meta = MEETING_TYPE_META[mtg.type] || MEETING_TYPE_META.Internal;
                      return (
                        <span
                          key={mtg.id}
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Selected Day Schedule Panel */}
      <aside
        aria-label="Selected date meetings"
        className="lg:col-span-4 min-w-0 rounded-[14px] border border-[#E4E1E0] bg-white p-4 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#6E6E6B]">
                Selected Date
              </p>
              <h3 className="mt-0.5 text-[15px] font-semibold text-[#292929]">
                {formatFullDate(selectedDate)}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onScheduleForDate(selectedDate)}
              className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-[24px] bg-[#292929] px-3 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              <IconPlus className="w-[12px] h-[12px] text-[#F5D66F]" />
              <span>Add</span>
            </button>
          </div>

          {selectedDayMeetings.length > 0 ? (
            <ul className="mt-3 space-y-2.5">
              {selectedDayMeetings.map((mtg) => {
                const meta = MEETING_TYPE_META[mtg.type] || MEETING_TYPE_META.Internal;
                return (
                  <li key={mtg.id}>
                    <button
                      type="button"
                      onClick={() => onSelectMeeting(mtg)}
                      className="w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3 text-left hover:border-[#292929] hover:bg-[#F8F8F6] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.pillClass}`}
                        >
                          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                          {mtg.type}
                        </span>
                        <StatusBadge label={mtg.status} />
                      </div>
                      <p className="text-[13px] font-semibold text-[#292929] leading-snug">
                        {mtg.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[#52524E]">
                        {formatTime12h(mtg.startTime)} – {formatTime12h(mtg.endTime)} ·{' '}
                        {formatDuration(mtg.startTime, mtg.endTime)} · {mtg.mode}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-10 text-center">
              <p className="text-[13px] font-medium text-[#292929]">No meetings scheduled</p>
              <p className="mt-1 text-[12px] text-[#666662]">
                Select another date or schedule a new meeting for this day.
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 border-t border-[#E4E1E0] pt-3 text-[11px] text-[#6E6E6B]">
          Click any meeting entry to inspect agenda, participants, notes, or join links.
        </p>
      </aside>
    </div>
  );
}
