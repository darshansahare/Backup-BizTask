import { useMemo } from 'react';
import { getTodayDateStr } from '../../utils/dateTime';
import {
  formatFullDate,
  formatTime12h,
  PLATFORM_META,
} from '../../data/contentCalendarData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconPlus } from '../icons/NavIcons';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseDateUTC(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toDateKeyUTC(dt) {
  return dt.toISOString().slice(0, 10);
}

/**
 * Shared Month and Week calendar views built using native JavaScript Date.
 * Includes selected-day detail agenda and permission-aware Create Content button.
 */
export default function ContentCalendarGrid({
  viewMode, // 'month' | 'week'
  anchorDate,
  selectedDate,
  items,
  permissions,
  onSelectDate,
  onSelectItem,
  onCreateForDate,
}) {
  const itemsByDate = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      if (!item.publishDate) return;
      if (!map.has(item.publishDate)) map.set(item.publishDate, []);
      map.get(item.publishDate).push(item);
    });
    map.forEach((list) => {
      list.sort((a, b) => (a.publishTime || '').localeCompare(b.publishTime || ''));
    });
    return map;
  }, [items]);

  const monthCells = useMemo(() => {
    const anchor = parseDateUTC(anchorDate);
    const year = anchor.getUTCFullYear();
    const monthIndex = anchor.getUTCMonth();
    const firstDow = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

    const cells = [];
    for (let i = 0; i < firstDow; i += 1) {
      cells.push({ type: 'empty', key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        type: 'day',
        key: dateKey,
        day,
        dateKey,
        dayItems: itemsByDate.get(dateKey) || [],
      });
    }
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i += 1) {
      cells.push({ type: 'empty', key: `empty-end-${i}` });
    }
    return cells;
  }, [anchorDate, itemsByDate]);

  const weekDays = useMemo(() => {
    const anchor = parseDateUTC(anchorDate);
    const dow = anchor.getUTCDay();
    const sunday = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate() - dow));
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const dt = new Date(Date.UTC(sunday.getUTCFullYear(), sunday.getUTCMonth(), sunday.getUTCDate() + i));
      const dateKey = toDateKeyUTC(dt);
      days.push({
        key: dateKey,
        dateKey,
        weekday: WEEKDAYS[i],
        dayNum: dt.getUTCDate(),
        monthShort: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(dt),
        dayItems: itemsByDate.get(dateKey) || [],
      });
    }
    return days;
  }, [anchorDate, itemsByDate]);

  const selectedDayItems = itemsByDate.get(selectedDate) || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px]">
      {/* Main Calendar Canvas (Month or Week) */}
      <section
        aria-label={viewMode === 'week' ? 'Weekly content calendar' : 'Monthly content calendar'}
        className="lg:col-span-8 min-w-0 rounded-[14px] border border-[#E4E1E0] bg-white p-4"
      >
        {/* Minimal Platform Legend */}
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 pb-3 border-b border-[#E4E1E0] text-[11px] font-medium text-[#52524E]">
          {Object.values(PLATFORM_META).map((meta) => (
            <span key={meta.label} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
              {meta.label}
            </span>
          ))}
        </div>

        {viewMode === 'month' ? (
          <>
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

            <div className="grid grid-cols-7 gap-1">
              {monthCells.map((cell) => {
                if (cell.type === 'empty') {
                  return (
                    <div
                      key={cell.key}
                      className="min-h-[60px] sm:min-h-[92px] rounded-[10px] bg-[#F8F8F6]/50"
                    />
                  );
                }

                const isToday = cell.dateKey === getTodayDateStr();
                const isSelected = cell.dateKey === selectedDate;
                const count = cell.dayItems.length;

                return (
                  <div
                    key={cell.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectDate(cell.dateKey)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectDate(cell.dateKey);
                      }
                    }}
                    aria-label={`${formatFullDate(cell.dateKey)}, ${count} ${count === 1 ? 'content item' : 'content items'}`}
                    aria-pressed={isSelected}
                    className={[
                      'min-h-[60px] sm:min-h-[92px] rounded-[10px] border p-1.5 text-left transition-colors cursor-pointer flex flex-col justify-between min-w-0',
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
                          isToday ? 'bg-[#292929] text-[#F5D66F]' : 'text-[#292929]',
                        ].join(' ')}
                      >
                        {cell.day}
                      </span>

                      {count > 1 && (
                        <span
                          title={`${count} scheduled items`}
                          className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#292929]/10 px-1 text-[10px] font-semibold text-[#292929]"
                        >
                          {count}
                        </span>
                      )}
                    </div>

                    {/* Desktop/tablet event chips */}
                    <div className="hidden sm:flex flex-col gap-1 mt-1 min-w-0">
                      {cell.dayItems.slice(0, 2).map((item) => {
                        const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectDate(cell.dateKey);
                              onSelectItem(item);
                            }}
                            title={`${item.title} (${item.platform} · ${formatTime12h(item.publishTime)})`}
                            className={`w-full truncate rounded-[6px] border px-1.5 py-0.5 text-left text-[10px] font-medium transition-opacity hover:opacity-85 cursor-pointer ${meta.pillClass}`}
                          >
                            {item.title}
                          </button>
                        );
                      })}
                      {count > 2 && (
                        <span className="text-[10px] font-semibold text-[#52524E] px-1">
                          +{count - 2} more
                        </span>
                      )}
                    </div>

                    {/* Mobile compact platform dots */}
                    {count > 0 && (
                      <div className="flex sm:hidden items-center gap-1 mt-1 flex-wrap">
                        {cell.dayItems.slice(0, 3).map((item) => {
                          const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;
                          return (
                            <span
                              key={item.id}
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
          </>
        ) : (
          /* Week View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
            {weekDays.map((d) => {
              const isToday = d.dateKey === getTodayDateStr();
              const isSelected = d.dateKey === selectedDate;
              return (
                <div
                  key={d.key}
                  className={[
                    'rounded-[12px] border p-2.5 flex flex-col gap-2 min-w-0 min-h-[120px] lg:min-h-[260px]',
                    isSelected
                      ? 'border-[#292929] bg-[#F5D66F]/15'
                      : isToday
                        ? 'border-[#E7C658] bg-[#F5D66F]/10'
                        : 'border-[#E4E1E0] bg-[#F8F8F6]/45',
                  ].join(' ')}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDate(d.dateKey)}
                    className="flex items-center justify-between gap-1 text-left cursor-pointer border-b border-[#E4E1E0] pb-1.5"
                  >
                    <span className="text-[11px] font-semibold uppercase text-[#6E6E6B]">
                      {d.weekday}
                    </span>
                    <span
                      className={[
                        'inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
                        isToday ? 'bg-[#292929] text-[#F5D66F]' : 'text-[#292929]',
                      ].join(' ')}
                    >
                      {d.monthShort} {d.dayNum}
                    </span>
                  </button>

                  {d.dayItems.length > 0 ? (
                    <div className="flex flex-col gap-1.5 min-w-0">
                      {d.dayItems.map((item) => {
                        const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectDate(d.dateKey);
                              onSelectItem(item);
                            }}
                            className="rounded-[8px] border border-[#E4E1E0] bg-white p-2 text-left hover:border-[#292929] transition-colors cursor-pointer min-w-0"
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${meta.pillClass}`}
                              >
                                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                                {meta.shortLabel}
                              </span>
                              <span className="text-[10px] text-[#666662]">
                                {formatTime12h(item.publishTime)}
                              </span>
                            </div>
                            <p className="line-clamp-2 text-[11px] font-semibold text-[#292929] leading-snug">
                              {item.title}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="my-auto text-center text-[11px] text-[#8A8A85]">No posts</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Date Daily Content Panel */}
      <aside
        aria-label="Selected date scheduled content"
        className="lg:col-span-4 min-w-0 rounded-[14px] border border-[#E4E1E0] bg-white p-4 flex flex-col justify-between"
      >
        <div>
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#6E6E6B]">
                Publishing Schedule
              </p>
              <h3 className="mt-0.5 text-[15px] font-semibold text-[#292929]">
                {formatFullDate(selectedDate)}
              </h3>
            </div>
            {permissions.canCreate && (
              <button
                type="button"
                onClick={() => onCreateForDate(selectedDate)}
                className="inline-flex h-[32px] shrink-0 items-center gap-1 rounded-[24px] bg-[#292929] px-3 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
              >
                <IconPlus className="w-[12px] h-[12px] text-[#F5D66F]" />
                <span>Create</span>
              </button>
            )}
          </div>

          {selectedDayItems.length > 0 ? (
            <ul className="mt-3 space-y-2.5">
              {selectedDayItems.map((item) => {
                const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3 text-left hover:border-[#292929] hover:bg-[#F8F8F6] transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.pillClass}`}
                        >
                          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                          {item.platform} · {item.contentType}
                        </span>
                        <StatusBadge label={item.status} />
                      </div>
                      <p className="text-[13px] font-semibold text-[#292929] leading-snug">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[#52524E]">
                        {item.clientName}
                        {item.projectName ? ` · ${item.projectName}` : ''} ·{' '}
                        {formatTime12h(item.publishTime)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-10 text-center">
              <p className="text-[13px] font-medium text-[#292929]">No content scheduled</p>
              <p className="mt-1 text-[12px] text-[#666662]">
                Select another date{permissions.canCreate ? ' or create a content item for this date.' : '.'}
              </p>
            </div>
          )}
        </div>

        <p className="mt-4 border-t border-[#E4E1E0] pt-3 text-[11px] text-[#6E6E6B]">
          Click any content entry to preview media, workflow status, and schedule details.
        </p>
      </aside>
    </div>
  );
}
