import { buildInitials } from '../../data/employeeManagementData';
import { isTaskOverdue } from '../../data/taskManagementData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconCalendar, IconEye, IconPaperclip } from '../icons/NavIcons';

function getVersionTypePill(rev) {
  if (rev.isRevisedSubmission) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E5D9E9] px-2.5 py-0.5 text-[10px] font-semibold text-[#3C2847]">
        Revised · {rev.latestVersionLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#CBD9E6]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#1F3448]">
      New · {rev.latestVersionLabel}
    </span>
  );
}

/**
 * Responsive Task Reviews list/table & submission cards view.
 * Shared across Super Admin Reviews & Reports (list default) and Team Lead Task Reviews (cards/list).
 */
export default function TaskReviewsView({
  reviews,
  onSelectReview,
  viewMode = 'list',
  actionLabel = 'View Submission',
  emptyTitle = 'No task submissions found',
  emptyDescription = 'Adjust your search or review filters to view submitted tasks.',
}) {
  if (reviews.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">{emptyTitle}</p>
        <p className="mt-1 text-[12px] text-[#666662]">{emptyDescription}</p>
      </div>
    );
  }

  if (viewMode === 'cards') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
        {reviews.map((rev) => {
          const overdue = isTaskOverdue(rev.task);
          const initials = rev.employeeInitials || buildInitials(rev.employeeName);
          return (
            <article
              key={rev.id}
              className="flex flex-col justify-between rounded-[14px] border border-[#E4E1E0] bg-white p-4 transition-colors hover:border-[#292929]/50 space-y-3"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#6E6E6B]">{rev.taskId}</span>
                    {getVersionTypePill(rev)}
                    <StatusBadge label={rev.priority} />
                  </div>
                  <StatusBadge label={rev.reviewStatus} />
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onSelectReview(rev)}
                    className="text-left text-[15px] font-semibold leading-snug text-[#292929] hover:underline cursor-pointer"
                  >
                    {rev.title}
                  </button>
                  <p className="mt-1 text-[12px] text-[#666662]">
                    {rev.projectName} · {rev.clientName}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E4E1E0]/80 bg-[#F8F8F6] px-3 py-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmployeeAvatar
                      name={rev.employeeName}
                      initials={initials}
                      avatarUrl={rev.employeeAvatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-[#292929]">
                        {rev.employeeName}
                      </p>
                      <p className="truncate text-[11px] text-[#666662]">
                        Submitted {rev.submittedAt}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E4E1E0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#52524E]">
                    <IconPaperclip className="w-[12px] h-[12px]" />
                    <span>
                      {rev.attachmentCount} {rev.attachmentCount === 1 ? 'file' : 'files'}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0]/80 pt-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#666662]">
                  <span className="inline-flex items-center gap-1">
                    <IconCalendar className="w-[12px] h-[12px]" />
                    <span className={overdue ? 'font-semibold text-[#8E2A2A]' : ''}>
                      Due {rev.dueDate || '—'}
                      {overdue ? ' (Overdue)' : ''}
                    </span>
                  </span>
                  {rev.clientApprovalRequired && (
                    <span className="rounded-full bg-[#E7DDC5]/75 px-2 py-0.5 text-[10px] font-medium text-[#3F3522]">
                      Client Approval
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectReview(rev)}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer"
                >
                  <IconEye className="w-[14px] h-[14px] text-[#F5D66F]" />
                  <span>{actionLabel}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
        <table className="w-full min-w-[940px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
              <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Task</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Project & Client</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Employee</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Version</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Files</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Submitted</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Review Status</th>
              <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E1E0]/75">
            {reviews.map((rev) => {
              const initials = rev.employeeInitials || buildInitials(rev.employeeName);
              return (
                <tr key={rev.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                  <td className="py-3 px-4 max-w-[240px]">
                    <button
                      type="button"
                      onClick={() => onSelectReview(rev)}
                      className="text-left text-[13px] font-semibold text-[#292929] hover:underline line-clamp-1 cursor-pointer"
                    >
                      {rev.title}
                    </button>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="text-[11px] text-[#666662]">{rev.taskId}</span>
                      <StatusBadge label={rev.priority} />
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#292929]">
                    <p className="font-medium">{rev.projectName}</p>
                    <p className="text-[11px] text-[#666662]">{rev.clientName}</p>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <EmployeeAvatar
                        name={rev.employeeName}
                        initials={initials}
                        avatarUrl={rev.employeeAvatarUrl}
                        size="sm"
                      />
                      <span className="text-[12px] font-medium text-[#292929]">
                        {rev.employeeName}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {getVersionTypePill(rev)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-[12px] text-[#52524E]">
                    <span className="inline-flex items-center gap-1">
                      <IconPaperclip className="w-[12px] h-[12px]" />
                      <span>{rev.attachmentCount}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[11px] text-[#52524E] whitespace-nowrap">
                    {rev.submittedAt}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge label={rev.reviewStatus} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectReview(rev)}
                      className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                    >
                      <IconEye className="w-[13px] h-[13px]" />
                      <span>{actionLabel}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {reviews.map((rev) => {
          const initials = rev.employeeInitials || buildInitials(rev.employeeName);
          return (
            <article
              key={rev.id}
              className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#6E6E6B]">{rev.taskId}</span>
                  {getVersionTypePill(rev)}
                </div>
                <StatusBadge label={rev.reviewStatus} />
              </div>

              <button
                type="button"
                onClick={() => onSelectReview(rev)}
                className="text-left text-[14px] font-semibold text-[#292929] leading-snug hover:underline cursor-pointer"
              >
                {rev.title}
              </button>

              <p className="text-[12px] text-[#52524E]">
                {rev.projectName} · {rev.clientName}
              </p>

              <div className="flex items-center justify-between gap-2 text-[11px] text-[#52524E]">
                <div className="flex items-center gap-2 min-w-0">
                  <EmployeeAvatar
                    name={rev.employeeName}
                    initials={initials}
                    avatarUrl={rev.employeeAvatarUrl}
                    size="sm"
                  />
                  <span className="truncate font-medium text-[#292929]">{rev.employeeName}</span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[#666662]">
                  <IconPaperclip className="w-[12px] h-[12px]" />
                  <span>{rev.attachmentCount} files</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-2.5">
                <span className="text-[11px] text-[#666662]">{rev.submittedAt}</span>
                <button
                  type="button"
                  onClick={() => onSelectReview(rev)}
                  className="h-[32px] rounded-[8px] bg-[#292929] px-3.5 text-[11px] font-medium text-white cursor-pointer"
                >
                  {actionLabel}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
