import { formatFullDate, formatTime12h, PLATFORM_META } from '../../data/contentCalendarData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconEdit, IconEye, IconTrash } from '../icons/NavIcons';

/**
 * Responsive List view for Shared Content Calendar (table on desktop/tablet, compact cards on mobile).
 */
export default function ContentListView({
  items,
  permissions,
  onSelect,
  onEdit,
  onRequestDelete,
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No matching content items</p>
        <p className="mt-1 text-[12px] text-[#666662]">
          Adjust your filters or create a new scheduled content record.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
              <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Content</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Client & Project</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Platform</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Type</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Schedule</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
              <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E1E0]/75">
            {items.map((item) => {
              const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;
              return (
                <tr key={item.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                  <td className="py-3 px-4 max-w-[260px]">
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className="text-left text-[13px] font-semibold text-[#292929] hover:underline cursor-pointer line-clamp-1"
                    >
                      {item.title}
                    </button>
                    <p className="text-[11px] text-[#666662]">
                      {item.id}
                      {permissions.canViewEmployeeDetails && item.assignedEmployeeName
                        ? ` · ${item.assignedEmployeeName}`
                        : ''}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#292929]">
                    <p className="font-medium">{item.clientName}</p>
                    <p className="text-[11px] text-[#666662]">{item.projectName || '—'}</p>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.pillClass}`}
                    >
                      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                      {item.platform}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                    {item.contentType}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                    <p className="font-medium text-[#292929]">{formatFullDate(item.publishDate)}</p>
                    <p className="text-[11px]">{formatTime12h(item.publishTime)}</p>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge label={item.status} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        aria-label={`View ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        <IconEye className="w-[14px] h-[14px]" />
                      </button>
                      {permissions.canEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(item)}
                          aria-label={`Edit ${item.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer"
                        >
                          <IconEdit className="w-[14px] h-[14px]" />
                        </button>
                      )}
                      {permissions.canDelete && (
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item)}
                          aria-label={`Delete ${item.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#8E2A2A] hover:border-[#8E2A2A] cursor-pointer"
                        >
                          <IconTrash className="w-[14px] h-[14px]" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {items.map((item) => {
          const meta = PLATFORM_META[item.platform] || PLATFORM_META.Instagram;
          return (
            <article
              key={item.id}
              className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.pillClass}`}
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                  {item.platform} · {item.contentType}
                </span>
                <StatusBadge label={item.status} />
              </div>

              <button
                type="button"
                onClick={() => onSelect(item)}
                className="text-left text-[14px] font-semibold text-[#292929] leading-snug hover:underline cursor-pointer"
              >
                {item.title}
              </button>

              <p className="text-[12px] text-[#52524E]">
                {item.clientName}
                {item.projectName ? ` · ${item.projectName}` : ''}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-2.5 text-[11px] text-[#52524E]">
                <span>
                  {formatFullDate(item.publishDate)} · {formatTime12h(item.publishTime)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="h-[30px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                  >
                    View
                  </button>
                  {permissions.canEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="h-[30px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
