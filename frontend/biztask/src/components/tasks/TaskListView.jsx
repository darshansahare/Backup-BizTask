import { getDefaultTaskProgress, isTaskOverdue } from '../../data/taskManagementData';
import DashboardPanel from '../dashboard/DashboardPanel';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import { IconEdit, IconEye, IconTrash } from '../icons/NavIcons';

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
 * Clean, responsive Task List Table with container-level horizontal scroll and pagination.
 */
export default function TaskListView({
  tasks,
  totalFilteredCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  onViewDetails,
  onEditTask,
  onRequestDelete,
  canEdit,
  canDelete,
  onClearFilters,
  showDepartmentColumns = true,
  showProgressColumn = false,
  onAssignTask = null,
  onReassignTask = null,
}) {
  const startIdx = totalFilteredCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalFilteredCount, page * pageSize);

  return (
    <DashboardPanel>
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">
            No matching tasks found
          </p>
          <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
            Try adjusting your search query or active filters, or create a new task.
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
          <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
            <table
              className={[
                'w-full border-collapse text-left',
                showDepartmentColumns ? 'min-w-[980px]' : 'min-w-[840px]',
              ].join(' ')}
            >
              <thead>
                <tr className="border-b border-[#E4E1E0]">
                  <th className="py-2.5 pr-3 text-[11px] font-medium text-[#6E6E6B]">Task ID</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Task Name</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Project &amp; Client</th>
                  {showDepartmentColumns && (
                    <>
                      <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Department</th>
                      <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Team Lead</th>
                    </>
                  )}
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Employee</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Priority</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Due Date</th>
                  {showProgressColumn && (
                    <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Progress</th>
                  )}
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-2.5 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75">
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <tr
                      key={task.id}
                      className={[
                        'h-[52px] transition-colors duration-150',
                        overdue ? 'bg-[#FBE4E4]/25 hover:bg-[#FBE4E4]/40' : 'hover:bg-[#F8F8F6]',
                      ].join(' ')}
                    >
                      <td className="py-2.5 pr-3 text-[12px] font-semibold text-[#52524E] whitespace-nowrap">
                        {task.id}
                      </td>

                      <td className="py-2.5 px-3 max-w-[230px]">
                        <button
                          type="button"
                          onClick={() => onViewDetails(task)}
                          className="text-left text-[12px] font-semibold text-[#292929] hover:underline underline-offset-2 line-clamp-1 cursor-pointer"
                        >
                          {task.title}
                        </button>
                      </td>

                      <td className="py-2.5 px-3 text-[12px] whitespace-nowrap">
                        <span className="block font-medium text-[#292929]">
                          {task.projectName || 'General Task'}
                        </span>
                        <span className="block text-[11px] text-[#6E6E6B]">
                          {task.clientName || 'Internal'}
                        </span>
                      </td>

                      {showDepartmentColumns && (
                        <>
                          <td className="py-2.5 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                            {task.department}
                          </td>

                          <td className="py-2.5 px-3 text-[12px] font-medium text-[#292929] whitespace-nowrap">
                            {task.teamLeadName}
                          </td>
                        </>
                      )}

                      <td className="py-2.5 px-3 text-[12px] whitespace-nowrap">
                        {task.assignedEmployee ? (
                          <span className="font-medium text-[#292929]">{task.assignedEmployee}</span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-[#F5D66F]/55 px-2 py-0.5 text-[10px] font-semibold text-[#292929]">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge label={task.priority} />
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={[
                              'text-[12px]',
                              overdue ? 'font-semibold text-[#8E2A2A]' : 'text-[#52524E]',
                            ].join(' ')}
                          >
                            {formatShortDate(task.dueDate)}
                          </span>
                          {overdue && <StatusBadge label="Overdue" />}
                        </div>
                      </td>

                      {showProgressColumn && (
                        <td className="py-2.5 px-3 min-w-[110px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1">
                              <ProgressBar
                                value={getDefaultTaskProgress(task)}
                                tone={overdue ? 'warning' : 'default'}
                                label={`${task.id} progress`}
                              />
                            </div>
                            <span className="text-[11px] font-semibold text-[#292929]">
                              {getDefaultTaskProgress(task)}%
                            </span>
                          </div>
                        </td>
                      )}

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusBadge label={task.status} />
                      </td>

                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onAssignTask && !task.assignedEmployee && task.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => onAssignTask(task)}
                              className="h-[28px] rounded-[8px] bg-[#292929] px-2.5 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                            >
                              Assign
                            </button>
                          )}

                          {onReassignTask && task.assignedEmployee && task.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => onReassignTask(task)}
                              className="h-[28px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                            >
                              Reassign
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onViewDetails(task)}
                            aria-label={`View details for ${task.id}`}
                            title="View Details"
                            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                          >
                            <IconEye />
                          </button>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onEditTask(task)}
                              aria-label={`Edit ${task.id}`}
                              title="Edit Task"
                              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F5D66F]/50 cursor-pointer"
                            >
                              <IconEdit />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onRequestDelete(task)}
                              aria-label={`Delete ${task.id}`}
                              title="Delete Task"
                              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#8E2A2A] hover:bg-[#FBE4E4] cursor-pointer"
                            >
                              <IconTrash />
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

          {/* Pagination */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E1E0] pt-4">
            <p className="text-[12px] text-[#666662]">
              Showing <strong className="text-[#292929]">{startIdx}</strong>&ndash;
              <strong className="text-[#292929]">{endIdx}</strong> of{' '}
              <strong className="text-[#292929]">{totalFilteredCount}</strong> tasks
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
