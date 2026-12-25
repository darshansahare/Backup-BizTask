import { useEffect, useMemo, useState } from 'react';
import {
  ATTENDANCE_REFERENCE_TODAY,
  resolveAttendanceRecord,
} from '../../data/attendanceData';
import {
  getClientApprovalLabel,
  getEmployeeActiveTaskCount,
  getTaskAssignedBy,
} from '../../data/taskManagementData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconClose, IconLock, IconSearch } from '../icons/NavIcons';

function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Compact responsive drawer (full-screen on mobile) for Team Lead task delegation.
 * Priority, deadline, project, and approval flags remain locked to Super Admin / Admin values.
 */
export default function TeamTaskAssignmentDrawer({
  isOpen,
  preselectedTask = null,
  preselectedEmployee = null,
  eligibleTasks = [],
  teamMembers = [],
  allTasks = [],
  attendanceRecords = {},
  onClose,
  onAssign,
}) {
  if (!isOpen) return null;

  return (
    <TeamTaskAssignmentContent
      key={`${preselectedTask?.id || 'assign-selector'}-${preselectedEmployee?.id || ''}`}
      preselectedTask={preselectedTask}
      preselectedEmployee={preselectedEmployee}
      eligibleTasks={eligibleTasks}
      teamMembers={teamMembers}
      allTasks={allTasks}
      attendanceRecords={attendanceRecords}
      onClose={onClose}
      onAssign={onAssign}
    />
  );
}

function TeamTaskAssignmentContent({
  preselectedTask,
  preselectedEmployee,
  eligibleTasks,
  teamMembers,
  allTasks,
  attendanceRecords,
  onClose,
  onAssign,
}) {
  const [selectedTaskId, setSelectedTaskId] = useState(
    () => preselectedTask?.id || eligibleTasks[0]?.id || '',
  );
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(
    () => preselectedEmployee?.id || '',
  );
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const activeTask = useMemo(
    () =>
      eligibleTasks.find((t) => t.id === selectedTaskId) ||
      (preselectedTask?.id === selectedTaskId ? preselectedTask : null),
    [eligibleTasks, selectedTaskId, preselectedTask],
  );

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    return teamMembers.filter((emp) => {
      if (emp.status !== 'Active') return false;
      if (!q) return true;
      return `${emp.fullName} ${emp.designation} ${emp.teamName}`
        .toLowerCase()
        .includes(q);
    });
  }, [teamMembers, employeeSearch]);

  const selectedEmployee = useMemo(
    () => teamMembers.find((e) => e.id === selectedEmployeeId) || null,
    [teamMembers, selectedEmployeeId],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!activeTask) nextErrors.task = 'Select an eligible task to assign.';
    if (!selectedEmployee) nextErrors.employee = 'Select an active team member.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onAssign(activeTask, selectedEmployee, additionalInstructions.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Assign task to team member"
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[520px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold text-[#292929]">Assign Task</h2>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Delegate work to an active member of your authorized team.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assign task drawer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="team-assign-task-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Eligible Task Selector */}
          <div>
            <label htmlFor="tl-assign-task" className="block text-[12px] font-medium text-[#292929] mb-1">
              Task Received from Super Admin / Admin <span className="text-[#8E2A2A]">*</span>
            </label>
            {eligibleTasks.length === 0 && !preselectedTask ? (
              <p className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[12px] text-[#52524E]">
                All current team tasks have an assignee. Use Reassign from the list or Kanban view to transfer tasks.
              </p>
            ) : (
              <select
                id="tl-assign-task"
                value={selectedTaskId}
                onChange={(e) => {
                  setSelectedTaskId(e.target.value);
                  setErrors((er) => ({ ...er, task: undefined }));
                }}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] cursor-pointer"
              >
                {eligibleTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.title}
                  </option>
                ))}
              </select>
            )}
            {errors.task && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.task}</p>}
          </div>

          {/* Read-Only Locked Task Metadata */}
          {activeTask && (
            <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/80 p-3.5 space-y-2.5 text-[12px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52524E]">
                  <IconLock className="w-[11px] h-[11px]" />
                  <span>Original Parameters Locked</span>
                </span>
                <StatusBadge label={activeTask.priority} />
              </div>

              <p className="text-[12px] text-[#292929] leading-relaxed">{activeTask.description}</p>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E4E1E0]/75 text-[11px]">
                <div>
                  <span className="text-[#666662]">Client &amp; Project:</span>
                  <p className="font-medium text-[#292929]">
                    {activeTask.clientName || 'Internal BizLeap'}
                    {activeTask.projectName ? ` · ${activeTask.projectName}` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-[#666662]">Original Deadline:</span>
                  <p className="font-medium text-[#292929]">
                    {formatShortDate(activeTask.dueDate)}
                  </p>
                </div>
                <div>
                  <span className="text-[#666662]">Assigned By:</span>
                  <p className="font-medium text-[#292929]">{getTaskAssignedBy(activeTask)}</p>
                </div>
                <div>
                  <span className="text-[#666662]">Client Approval:</span>
                  <p className="font-medium text-[#292929]">{getClientApprovalLabel(activeTask)}</p>
                </div>
              </div>
            </div>
          )}

          {/* Searchable Authorized Employee Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[12px] font-medium text-[#292929]">
                Select Team Member <span className="text-[#8E2A2A]">*</span>
              </label>
              <span className="text-[11px] text-[#666662]">Active team roster</span>
            </div>

            <div className="relative">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-[#8A8A85]" />
              <input
                type="search"
                aria-label="Search eligible team members"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Search employee name or designation..."
                className="h-[36px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] pl-8 pr-3 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="max-h-[210px] overflow-y-auto space-y-2 pr-0.5">
              {filteredEmployees.length === 0 ? (
                <p className="py-4 text-center text-[12px] text-[#666662]">
                  No active team members match your search.
                </p>
              ) : (
                filteredEmployees.map((emp) => {
                  const isPicked = selectedEmployeeId === emp.id;
                  const activeCount = getEmployeeActiveTaskCount(allTasks, emp.fullName);
                  const attRec = resolveAttendanceRecord(
                    emp,
                    ATTENDANCE_REFERENCE_TODAY,
                    attendanceRecords,
                  );

                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        setSelectedEmployeeId(emp.id);
                        setErrors((er) => ({ ...er, employee: undefined }));
                      }}
                      className={[
                        'flex w-full items-center justify-between gap-2.5 rounded-[8px] border p-2.5 text-left transition-colors cursor-pointer',
                        isPicked
                          ? 'border-[#292929] bg-[#F5D66F]/25'
                          : 'border-[#E4E1E0] bg-white hover:bg-[#F8F8F6]',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <EmployeeAvatar
                          name={emp.fullName}
                          initials={emp.initials}
                          avatarUrl={emp.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold text-[#292929]">
                            {emp.fullName}{' '}
                            <span className="font-normal text-[#666662]">({emp.role})</span>
                          </p>
                          <p className="truncate text-[11px] text-[#666662]">
                            {emp.designation} · {activeCount} active{' '}
                            {activeCount === 1 ? 'task' : 'tasks'}
                          </p>
                        </div>
                      </div>

                      <StatusBadge label={attRec.status} />
                    </button>
                  );
                })
              )}
            </div>
            {errors.employee && (
              <p className="text-[11px] font-medium text-[#8E2A2A]">{errors.employee}</p>
            )}
          </div>

          {/* Optional Additional Instructions */}
          <div>
            <label
              htmlFor="tl-assign-notes"
              className="block text-[12px] font-medium text-[#292929] mb-1"
            >
              Additional Instructions (Optional)
            </label>
            <textarea
              id="tl-assign-notes"
              rows={2}
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="Add execution tips, file naming rules, or review checkpoints..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white p-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
          </div>

          <p className="rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 text-[11px] text-[#52524E]">
            Mock delegation updates the shared task record and queues an assignment notification
            payload for future Employee portal &amp; Socket.IO delivery.
          </p>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E1E0] px-5 py-3.5 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="team-assign-task-form"
            disabled={!activeTask}
            className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            Assign Task
          </button>
        </div>
      </div>
    </div>
  );
}
