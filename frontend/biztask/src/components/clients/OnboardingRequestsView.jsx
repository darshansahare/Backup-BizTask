import DashboardPanel from '../dashboard/DashboardPanel';
import StatusBadge from '../dashboard/StatusBadge';

function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Displays simulated Google Forms client onboarding submissions synced via Google Sheets API.
 */
export default function OnboardingRequestsView({
  requests,
  onReview,
  onApprove,
  onReject,
  onClearFilters,
}) {
  return (
    <DashboardPanel
      title="Google Forms Onboarding Submissions"
      subtitle="Simulated Google Sheets API sync queue · Unapproved requests are excluded from active client counts."
    >
      {requests.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">
            No onboarding requests match your filters
          </p>
          <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
            Adjust your search or status filter to inspect submissions.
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
          {/* Mobile Cards (< 768px) */}
          <div className="md:hidden space-y-3">
            {requests.map((req) => {
              const isPending = req.approvalStatus === 'Pending';
              return (
                <article
                  key={req.id}
                  className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[13px] font-semibold text-[#292929]">
                        {req.companyName}
                      </h3>
                      <p className="text-[11px] text-[#666662]">
                        {req.contactPerson} · {req.industry}
                      </p>
                    </div>
                    <StatusBadge label={req.approvalStatus} />
                  </div>

                  <div className="mt-2.5 space-y-1 text-[11px] text-[#52524E]">
                    <p className="truncate">{req.email} · {req.phone}</p>
                    <p>Submitted: {formatShortDate(req.submittedDate)}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {req.requestedServices.map((srv) => (
                        <span
                          key={srv}
                          className="rounded-full bg-white border border-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#292929]"
                        >
                          {srv}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#E4E1E0]">
                    <button
                      type="button"
                      onClick={() => onReview(req)}
                      className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                    >
                      Review
                    </button>
                    {isPending && (
                      <>
                        <button
                          type="button"
                          onClick={() => onApprove(req)}
                          className="h-[32px] rounded-[8px] bg-[#292929] px-3 text-[11px] font-medium text-[#F5D66F] cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onReject(req)}
                          className="h-[32px] rounded-[8px] border border-[#E6B8B8] bg-[#FBE4E4] px-3 text-[11px] font-medium text-[#8E2A2A] cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tablet & Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0]">
                  <th className="py-2.5 pr-3 text-[11px] font-medium text-[#6E6E6B]">Company</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Contact Person</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Email &amp; Phone</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Industry</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Requested Services</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Website</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Submitted</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-2.5 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75">
                {requests.map((req) => {
                  const isPending = req.approvalStatus === 'Pending';
                  return (
                    <tr
                      key={req.id}
                      className="h-[56px] hover:bg-[#F8F8F6] transition-colors duration-150"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onReview(req)}
                          className="text-left text-[12px] font-semibold text-[#292929] hover:underline underline-offset-2 cursor-pointer"
                        >
                          {req.companyName}
                        </button>
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#292929] whitespace-nowrap">
                        {req.contactPerson}
                      </td>

                      <td className="py-2 px-3 text-[12px] whitespace-nowrap">
                        <span className="block text-[#292929]">{req.email}</span>
                        <span className="block text-[11px] text-[#666662]">{req.phone}</span>
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {req.industry}
                      </td>

                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {req.requestedServices.map((srv) => (
                            <span
                              key={srv}
                              className="rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#292929] whitespace-nowrap"
                            >
                              {srv}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-2 px-3 text-[12px] whitespace-nowrap">
                        {req.website ? (
                          <a
                            href={req.website}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#292929] underline underline-offset-2 hover:opacity-75"
                          >
                            {req.website.replace(/^https?:\/\//, '')}
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#8A8A85]">Not provided</span>
                        )}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {formatShortDate(req.submittedDate)}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <StatusBadge label={req.approvalStatus} />
                      </td>

                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReview(req)}
                            className="h-[30px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                          >
                            Review
                          </button>
                          {isPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => onApprove(req)}
                                className="h-[30px] rounded-[8px] bg-[#292929] px-3 text-[11px] font-medium text-[#F5D66F] hover:bg-[#3A3A3A] cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => onReject(req)}
                                className="h-[30px] rounded-[8px] border border-[#E6B8B8] bg-[#FBE4E4] px-3 text-[11px] font-medium text-[#8E2A2A] hover:bg-[#F7D0D0] cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </DashboardPanel>
  );
}
