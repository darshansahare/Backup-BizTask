import { useEffect, useMemo, useState } from 'react';
import { formatAttendanceDate, REQUEST_STATUSES } from '../../data/attendanceData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';

/**
 * Leave & WFH Request management tab with Pending/Approved/Rejected filters
 * and guarded Approve/Reject confirmation actions.
 */
export default function LeaveWfhRequestsView({
  requests,
  employees,
  focusRequestId = null,
  onRequestAction,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  useEffect(() => {
    if (!focusRequestId) return;
    const request = requests.find((item) => String(item.id) === String(focusRequestId));
    if (!request) return;
    setStatusFilter('all');
    const timer = window.setTimeout(() => {
      document.getElementById(`leave-request-${focusRequestId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [focusRequestId, requests]);

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees],
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  const counts = useMemo(() => {
    return requests.reduce(
      (acc, r) => {
        acc.all += 1;
        acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      },
      { all: 0, Pending: 0, Approved: 0, Rejected: 0 },
    );
  }, [requests]);

  return (
    <section aria-label="Leave and WFH requests" className="space-y-4">
      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {['all', ...REQUEST_STATUSES].map((status) => {
          const active = statusFilter === status;
          const label = status === 'all' ? 'All Requests' : status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              aria-pressed={active}
              className={[
                'inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border px-3.5 text-[12px] font-medium transition-colors cursor-pointer',
                active
                  ? 'border-[#292929] bg-[#292929] text-white'
                  : 'border-[#E4E1E0] bg-white text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
              ].join(' ')}
            >
              <span>{label}</span>
              <span
                className={[
                  'inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold',
                  active ? 'bg-[#F5D66F] text-[#292929]' : 'bg-[#F8F8F6] text-[#292929]',
                ].join(' ')}
              >
                {counts[status] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {filteredRequests.length === 0 ? (
        <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">No matching requests</p>
          <p className="mt-1 text-[12px] text-[#666662]">
            There are no Leave or WFH requests in this status filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[14px]">
          {filteredRequests.map((req) => {
            const emp = employeeMap.get(req.employeeId);
            const dateDisplay =
              req.startDate === req.endDate
                ? formatAttendanceDate(req.startDate)
                : `${formatAttendanceDate(req.startDate)} – ${formatAttendanceDate(req.endDate)}`;

            return (
              <article
                key={req.id}
                id={`leave-request-${req.id}`}
                className={`flex flex-col justify-between rounded-[14px] border bg-white p-4 space-y-3 ${String(req.id) === String(focusRequestId) ? 'border-[#292929] ring-2 ring-[#F5D66F]' : 'border-[#E4E1E0]'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmployeeAvatar
                      name={req.employeeName}
                      initials={emp?.initials}
                      avatarUrl={emp?.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#292929]">
                        {req.employeeName}
                      </p>
                      <p className="truncate text-[11px] text-[#666662]">
                        {req.employeeId} · {req.department}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge label={req.requestType} />
                    <StatusBadge label={req.status} />
                  </div>
                </div>

                <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3 space-y-1.5 text-[12px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#292929]">{dateDisplay}</span>
                    <span className="text-[11px] text-[#6E6E6B]">
                      Submitted {formatAttendanceDate(req.submittedDate)}
                    </span>
                  </div>
                  <p className="text-[#52524E] leading-relaxed">{req.reason}</p>
                </div>

                {req.decisionReason && (
                  <p className="text-[11px] text-[#52524E]">
                    <strong className="text-[#292929]">Review Note:</strong> {req.decisionReason}{' '}
                    {req.reviewedBy ? `(${req.reviewedBy})` : ''}
                  </p>
                )}

                {req.status === 'Pending' && (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E1E0]/75 pt-3">
                    <button
                      type="button"
                      onClick={() => onRequestAction(req, 'reject')}
                      className="h-[32px] rounded-[24px] border border-[#E9C1C1] bg-white px-3.5 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestAction(req, 'approve')}
                      className="h-[32px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                    >
                      Approve
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
