import { formatAttendanceDate, formatTime12hSimple } from '../../data/attendanceData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconEye } from '../icons/NavIcons';

/**
 * Responsive Daily Employee Work Reports table & mobile cards.
 * Synchronized with Attendance & Leave report submission status and Task completed counts.
 */
export default function DailyReportsView({
  reports,
  onSelectReport,
  showReviewStatus = false,
  reviewMetaMap = {},
  actionLabel = 'View Report',
}) {
  if (reports.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No daily reports found</p>
        <p className="mt-1 text-[12px] text-[#666662]">
          No active employee reporting records match your date, department, or search filter.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
              <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Employee</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Department</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Report Date</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Submission Time</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Completed Tasks</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Report Status</th>
              {showReviewStatus && (
                <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Review Status</th>
              )}
              <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E1E0]/75">
            {reports.map((rep) => (
              <tr key={rep.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmployeeAvatar
                      name={rep.employeeName}
                      initials={rep.employeeInitials}
                      avatarUrl={rep.employeeAvatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectReport(rep)}
                        className="text-left text-[13px] font-semibold text-[#292929] hover:underline cursor-pointer"
                      >
                        {rep.employeeName}
                      </button>
                      <p className="text-[11px] text-[#666662]">{rep.employeeId}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                  {rep.department}
                </td>
                <td className="py-3 px-3 text-[12px] text-[#292929] whitespace-nowrap">
                  {formatAttendanceDate(rep.reportDate)}
                </td>
                <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                  {rep.submissionTime === '—' ? '—' : formatTime12hSimple(rep.submissionTime)}
                </td>
                <td className="py-3 px-3 text-[12px] font-semibold text-[#292929] whitespace-nowrap">
                  {rep.completedTaskCount}
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <StatusBadge
                    label={rep.reportStatus}
                    variant={
                      rep.reportStatus === 'Submitted'
                        ? 'Approved'
                        : rep.reportStatus === 'Pending'
                          ? 'Rescheduled'
                          : 'Missing'
                    }
                  />
                </td>
                {showReviewStatus && (
                  <td className="py-3 px-3 whitespace-nowrap">
                    {(() => {
                      const meta = reviewMetaMap[rep.id];
                      const reviewLabel =
                        rep.reportStatus !== 'Submitted'
                          ? 'Awaiting Report'
                          : meta?.reviewed || rep.leadNotes
                            ? 'Reviewed'
                            : 'Pending Review';
                      return (
                        <StatusBadge
                          label={reviewLabel}
                          variant={
                            reviewLabel === 'Reviewed'
                              ? 'Approved'
                              : reviewLabel === 'Pending Review'
                                ? 'Pending Internal Review'
                                : 'Unrecorded'
                          }
                        />
                      );
                    })()}
                  </td>
                )}
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSelectReport(rep)}
                    className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                  >
                    <IconEye className="w-[13px] h-[13px]" />
                    <span>{actionLabel}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {reports.map((rep) => (
          <article
            key={rep.id}
            className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <EmployeeAvatar
                  name={rep.employeeName}
                  initials={rep.employeeInitials}
                  avatarUrl={rep.employeeAvatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#292929]">
                    {rep.employeeName}
                  </p>
                  <p className="truncate text-[11px] text-[#666662]">{rep.department}</p>
                </div>
              </div>

              <StatusBadge
                label={rep.reportStatus}
                variant={
                  rep.reportStatus === 'Submitted'
                    ? 'Approved'
                    : rep.reportStatus === 'Pending'
                      ? 'Rescheduled'
                      : 'Missing'
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-[#52524E]">
              <div>
                <span className="text-[#6E6E6B]">Date:</span>{' '}
                {formatAttendanceDate(rep.reportDate)}
              </div>
              <div>
                <span className="text-[#6E6E6B]">Time:</span>{' '}
                {rep.submissionTime === '—' ? '—' : formatTime12hSimple(rep.submissionTime)}
              </div>
              <div className="col-span-2">
                <span className="text-[#6E6E6B]">Completed Tasks:</span>{' '}
                <strong className="text-[#292929]">{rep.completedTaskCount}</strong>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-2.5">
              {showReviewStatus ? (
                <span className="text-[11px] text-[#666662]">
                  Review:{' '}
                  <strong className="text-[#292929]">
                    {rep.reportStatus !== 'Submitted'
                      ? 'Awaiting Report'
                      : reviewMetaMap[rep.id]?.reviewed || rep.leadNotes
                        ? 'Reviewed'
                        : 'Pending Review'}
                  </strong>
                </span>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => onSelectReport(rep)}
                className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
              >
                {actionLabel}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
