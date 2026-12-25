import {
  formatCurrencyINR,
  isFollowUpOverdue,
  PIPELINE_STAGES,
} from '../../data/salesPipelineData';
import DashboardPanel from '../dashboard/DashboardPanel';
import StatusBadge from '../dashboard/StatusBadge';
import { IconEdit, IconEye } from '../icons/NavIcons';

function formatShortDate(dateStr) {
  if (!dateStr) return 'Not set';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Alternative responsive Lead List View with sorting, pagination, and accessible stage controls.
 */
export default function LeadListView({
  leads,
  totalFilteredCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  onSelectLead,
  onEditLead,
  onRequestStageChange,
  onClearFilters,
}) {
  const startIdx = totalFilteredCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalFilteredCount, page * pageSize);

  return (
    <DashboardPanel>
      {leads.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">No leads match your filters</p>
          <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
            Clear your search or filters, or add a new lead to the pipeline.
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Compact Lead Cards (< 768px) */}
          <div className="md:hidden space-y-3">
            {leads.map((lead) => {
              const overdue = isFollowUpOverdue(lead);
              return (
                <article
                  key={lead.id}
                  className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectLead(lead)}
                      className="min-w-0 text-left cursor-pointer"
                    >
                      <p className="truncate text-[13px] font-semibold text-[#292929]">
                        {lead.companyName}
                      </p>
                      <p className="truncate text-[11px] text-[#666662]">
                        {lead.contactPerson} · {lead.leadSource}
                      </p>
                    </button>
                    <StatusBadge label={lead.priority} />
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-[#52524E]">
                    <div className="truncate">
                      <span className="text-[#8A8A85]">Value: </span>
                      <span className="font-semibold text-[#292929]">
                        {formatCurrencyINR(lead.estimatedValue)}
                      </span>
                    </div>
                    <div className="truncate">
                      <span className="text-[#8A8A85]">Rep: </span>
                      <span className="font-medium text-[#292929]">{lead.assignedRepName}</span>
                    </div>
                    <div className="col-span-2 truncate">
                      <span className="text-[#8A8A85]">Follow-up: </span>
                      <span className={overdue ? 'font-semibold text-[#8E2A2A]' : ''}>
                        {formatShortDate(lead.followUpDate)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-[#E4E1E0]">
                    <select
                      aria-label={`Stage for ${lead.companyName}`}
                      value={lead.stage}
                      onChange={(e) => onRequestStageChange(lead, e.target.value)}
                      className="h-[32px] rounded-[12px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] font-medium text-[#292929]"
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead)}
                        className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditLead(lead)}
                        className="h-[32px] rounded-[8px] bg-[#292929] px-3 text-[11px] font-medium text-white cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tablet & Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[1060px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0]">
                  <th className="py-2.5 pr-3 text-[11px] font-medium text-[#6E6E6B]">Lead Name</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Company</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Contact Info</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Source</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Interested Service</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Deal Value</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Assigned Rep</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Stage</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Follow-up</th>
                  <th className="py-2.5 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75">
                {leads.map((lead) => {
                  const overdue = isFollowUpOverdue(lead);
                  return (
                    <tr
                      key={lead.id}
                      className="h-[54px] hover:bg-[#F8F8F6] transition-colors duration-150"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead)}
                          className="text-left text-[12px] font-semibold text-[#292929] hover:underline underline-offset-2 cursor-pointer"
                        >
                          {lead.contactPerson}
                        </button>
                      </td>

                      <td className="py-2 px-3 text-[12px] font-medium text-[#292929] whitespace-nowrap">
                        {lead.companyName}
                      </td>

                      <td className="py-2 px-3 text-[11px] whitespace-nowrap">
                        <span className="block text-[#292929]">{lead.email}</span>
                        <span className="block text-[#666662]">{lead.phone}</span>
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {lead.leadSource}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#292929] whitespace-nowrap">
                        {lead.services[0]}
                        {lead.services.length > 1 ? ` +${lead.services.length - 1}` : ''}
                      </td>

                      <td className="py-2 px-3 text-[12px] font-semibold text-[#292929] whitespace-nowrap">
                        {formatCurrencyINR(lead.estimatedValue)}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {lead.assignedRepName}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Change stage for ${lead.companyName}`}
                          value={lead.stage}
                          onChange={(e) => onRequestStageChange(lead, e.target.value)}
                          className="h-[30px] rounded-[24px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
                        >
                          {PIPELINE_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={[
                              'text-[12px]',
                              overdue ? 'font-semibold text-[#8E2A2A]' : 'text-[#52524E]',
                            ].join(' ')}
                          >
                            {formatShortDate(lead.followUpDate)}
                          </span>
                          {overdue && <StatusBadge label="Overdue" />}
                        </div>
                      </td>

                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead)}
                            aria-label={`View ${lead.companyName}`}
                            title="View Details"
                            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                          >
                            <IconEye />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditLead(lead)}
                            aria-label={`Edit ${lead.companyName}`}
                            title="Edit Lead"
                            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F5D66F]/50 cursor-pointer"
                          >
                            <IconEdit />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E1E0] pt-4">
            <p className="text-[12px] text-[#666662]">
              Showing <strong className="text-[#292929]">{startIdx}</strong>&ndash;
              <strong className="text-[#292929]">{endIdx}</strong> of{' '}
              <strong className="text-[#292929]">{totalFilteredCount}</strong> leads
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-45 disabled:cursor-not-allowed hover:border-[#292929] cursor-pointer"
              >
                Prev
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                const active = pageNum === page;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => onPageChange(pageNum)}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'h-[34px] min-w-[34px] rounded-[8px] px-2.5 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                      active
                        ? 'bg-[#292929] text-[#F5D66F]'
                        : 'border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6]',
                    ].join(' ')}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-45 disabled:cursor-not-allowed hover:border-[#292929] cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </DashboardPanel>
  );
}
