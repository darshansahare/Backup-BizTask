import {
  formatActivityGroupDate,
  OUTCOME_ACCENT_BARS,
} from '../../data/activityLogsData';
import StatusBadge from '../dashboard/StatusBadge';
import {
  IconEye,
  IconLock,
  NavIcon,
} from '../icons/NavIcons';

function getIconNameForModule(moduleRouteId) {
  return moduleRouteId || 'activity-logs';
}

/**
 * Read-only Activity Feed (grouped by date, latest first) and compact Table view,
 * with pagination and subtle outcome indicators. Never renders edit/delete controls.
 */
export default function ActivityFeedView({
  logs,
  viewMode = 'feed', // 'feed' | 'table'
  totalCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  onSelectActivity,
}) {
  if (logs.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No matching activity records</p>
        <p className="mt-1 text-[12px] text-[#666662]">
          Adjust your search or filters to inspect recorded events.
        </p>
      </div>
    );
  }

  // Group chronologically sorted page items by date for Feed mode
  const dateGroups = [];
  const groupIndexMap = new Map();
  logs.forEach((entry) => {
    if (!groupIndexMap.has(entry.date)) {
      groupIndexMap.set(entry.date, dateGroups.length);
      dateGroups.push({ date: entry.date, items: [] });
    }
    dateGroups[groupIndexMap.get(entry.date)].items.push(entry);
  });

  const startNum = (page - 1) * pageSize + 1;
  const endNum = Math.min(totalCount, page * pageSize);
  const visiblePageCount = Math.min(3, totalPages);
  const firstVisiblePage = Math.max(1, Math.min(page, totalPages - visiblePageCount + 1));
  const visiblePages = Array.from({ length: visiblePageCount }, (_, idx) => firstVisiblePage + idx);

  return (
    <div className="space-y-4">
      {viewMode === 'table' ? (
        <>
          <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
                  <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Event ID</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Activity Description</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">User & Role</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Module</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Timestamp</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Outcome</th>
                  <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75 text-[12px]">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#6E6E6B] whitespace-nowrap">
                      {entry.id}
                    </td>
                    <td className="py-3 px-3 max-w-[300px]">
                      <button
                        type="button"
                        onClick={() => onSelectActivity(entry)}
                        className="text-left font-medium text-[#292929] hover:underline line-clamp-2 cursor-pointer"
                      >
                        {entry.actionDescription}
                      </button>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="font-semibold text-[#292929]">{entry.userName}</p>
                      <p className="text-[11px] text-[#666662]">{entry.userRole}</p>
                    </td>
                    <td className="py-3 px-3 text-[#52524E] whitespace-nowrap">{entry.module}</td>
                    <td className="py-3 px-3 text-[#52524E] whitespace-nowrap">
                      {entry.date} · {entry.timeLabel}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge label={entry.outcome} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectActivity(entry)}
                        aria-label={`Inspect ${entry.id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        <IconEye className="w-[14px] h-[14px]" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile fallback in table mode shares feed card styling */}
          <div className="space-y-3 md:hidden">
            {logs.map((entry) => {
              const barClass = OUTCOME_ACCENT_BARS[entry.outcome] || 'bg-[#6F96BD]';
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectActivity(entry)}
                  className="relative flex w-full flex-col gap-2 rounded-[8px] border border-[#E4E1E0] bg-white p-3.5 pl-4 text-left hover:border-[#292929] cursor-pointer"
                >
                  <span aria-hidden="true" className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${barClass}`} />
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-[#6E6E6B]">{entry.id} · {entry.module}</span>
                    <StatusBadge label={entry.outcome} />
                  </div>
                  <p className="text-[13px] font-medium text-[#292929]">{entry.actionDescription}</p>
                  <p className="text-[11px] text-[#666662]">
                    {entry.userName} ({entry.userRole}) · {entry.date} · {entry.timeLabel}
                  </p>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        /* Default Chronological Feed Grouped by Date */
        <div className="space-y-5">
          {dateGroups.map((group) => (
            <section key={group.date} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-[#292929]">
                  {formatActivityGroupDate(group.date)}
                </h3>
                <span className="text-[11px] text-[#6E6E6B]">
                  {group.items.length} {group.items.length === 1 ? 'event' : 'events'}
                </span>
              </div>

              <div className="space-y-2">
                {group.items.map((entry) => {
                  const barClass = OUTCOME_ACCENT_BARS[entry.outcome] || 'bg-[#6F96BD]';
                  return (
                    <article
                      key={entry.id}
                      onClick={() => onSelectActivity(entry)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectActivity(entry);
                        }
                      }}
                      className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 pl-4 hover:border-[#292929] transition-colors cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${barClass}`}
                      />

                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929]">
                          {entry.outcome === 'Security Alert' ? (
                            <IconLock className="w-[16px] h-[16px] text-[#8E2A2A]" />
                          ) : (
                            <NavIcon
                              name={getIconNameForModule(entry.moduleRouteId)}
                              className="w-[16px] h-[16px]"
                            />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium leading-snug text-[#292929]">
                            {entry.actionDescription}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#666662]">
                            <span className="font-semibold text-[#292929]">{entry.userName}</span>
                            <StatusBadge label={entry.userRole} />
                            <span>· {entry.module}</span>
                            <span>· {entry.relatedEntityId}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0 pl-12 sm:pl-0">
                        <StatusBadge label={entry.outcome} />
                        <span className="text-[11px] font-medium text-[#6E6E6B] whitespace-nowrap">
                          {entry.timeLabel}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      {totalCount > pageSize && (
        <div className="flex flex-col items-center gap-2 rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-2.5 text-[12px]">
          <span className="text-center text-[#52524E]">
            Showing <strong className="text-[#292929]">{startNum}–{endNum}</strong> of{' '}
            <strong className="text-[#292929]">{totalCount}</strong> activity records
          </span>

          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="h-8 rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>

            {visiblePages.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={[
                  'h-8 min-w-[32px] rounded-[6px] px-2 text-[12px] font-semibold cursor-pointer',
                  p === page
                    ? 'bg-[#292929] text-[#F5D66F]'
                    : 'border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6]',
                ].join(' ')}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="h-8 rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
