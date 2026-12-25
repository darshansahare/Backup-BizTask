import { useEffect, useMemo, useState } from 'react';
import {
  ATTENDANCE_REFERENCE_TODAY,
  resolveAttendanceRecord,
} from '../../data/attendanceData';
import { getEmployeeActiveTaskCount } from '../../data/taskManagementData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconClose, IconSearch } from '../icons/NavIcons';

/**
 * Confirmation modal for reassigning an assigned team task while preserving
 * task ID, deliverables, timeline, and assignment history.
 */
export default function TeamTaskReassignModal({
  task,
  teamMembers = [],
  allTasks = [],
  attendanceRecords = {},
  onCancel,
  onConfirmReassign,
}) {
  useEffect(() => {
    if (!task) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onCancel]);

  if (!task) return null;

  return (
    <TeamTaskReassignContent
      key={task.id}
      task={task}
      teamMembers={teamMembers}
      allTasks={allTasks}
      attendanceRecords={attendanceRecords}
      onCancel={onCancel}
      onConfirmReassign={onConfirmReassign}
    />
  );
}

function TeamTaskReassignContent({
  task,
  teamMembers,
  allTasks,
  attendanceRecords,
  onCancel,
  onConfirmReassign,
}) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamMembers.filter((emp) => {
      if (emp.status !== 'Active') return false;
      if (emp.fullName === task.assignedEmployee) return false;
      if (!q) return true;
      return `${emp.fullName} ${emp.designation}`.toLowerCase().includes(q);
    });
  }, [teamMembers, task.assignedEmployee, search]);

  const picked = useMemo(
    () => teamMembers.find((e) => e.id === selectedId) || null,
    [teamMembers, selectedId],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!picked) nextErrors.employee = 'Select a new active assignee from your team.';
    if (!reason.trim()) nextErrors.reason = 'Provide a brief reason for reassignment.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onConfirmReassign(task, picked, reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Reassign task ${task.id}`}
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-[480px] flex-col rounded-[20px] border border-[#E4E1E0] bg-white overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-[#292929]">Reassign Task</h2>
            <p className="mt-0.5 truncate text-[12px] text-[#666662]">
              {task.id} · {task.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close reassign modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        <form id="team-reassign-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[12px]">
            <span className="text-[#666662]">Current Assignee: </span>
            <strong className="font-semibold text-[#292929]">{task.assignedEmployee}</strong>
            <p className="mt-0.5 text-[11px] text-[#666662]">
              Existing deliverables, review comments, and activity history will be preserved on {task.id}.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-[12px] font-medium text-[#292929]">
              New Assignee <span className="text-[#8E2A2A]">*</span>
            </label>
            <div className="relative">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-[#8A8A85]" />
              <input
                type="search"
                aria-label="Search new assignee"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search eligible team member..."
                className="h-[34px] w-full rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] pl-8 pr-3 text-[12px] text-[#292929]"
              />
            </div>

            <div className="max-h-[160px] overflow-y-auto space-y-1.5">
              {candidates.length === 0 ? (
                <p className="py-3 text-center text-[12px] text-[#666662]">
                  No other active team members available.
                </p>
              ) : (
                candidates.map((emp) => {
                  const active = selectedId === emp.id;
                  const count = getEmployeeActiveTaskCount(allTasks, emp.fullName);
                  const att = resolveAttendanceRecord(
                    emp,
                    ATTENDANCE_REFERENCE_TODAY,
                    attendanceRecords,
                  );
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(emp.id);
                        setErrors((er) => ({ ...er, employee: undefined }));
                      }}
                      className={[
                        'flex w-full items-center justify-between gap-2 rounded-[8px] border p-2.5 text-left cursor-pointer',
                        active
                          ? 'border-[#292929] bg-[#F5D66F]/25'
                          : 'border-[#E4E1E0] bg-white hover:bg-[#F8F8F6]',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EmployeeAvatar
                          name={emp.fullName}
                          initials={emp.initials}
                          avatarUrl={emp.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-semibold text-[#292929]">
                            {emp.fullName}
                          </p>
                          <p className="truncate text-[10px] text-[#666662]">
                            {count} active {count === 1 ? 'task' : 'tasks'}
                          </p>
                        </div>
                      </div>
                      <StatusBadge label={att.status} />
                    </button>
                  );
                })
              )}
            </div>
            {errors.employee && <p className="text-[11px] text-[#8E2A2A]">{errors.employee}</p>}
          </div>

          <div>
            <label htmlFor="reassign-reason" className="block text-[12px] font-medium text-[#292929] mb-1">
              Reassignment Reason <span className="text-[#8E2A2A]">*</span>
            </label>
            <textarea
              id="reassign-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((er) => ({ ...er, reason: undefined }));
              }}
              placeholder="e.g., Balancing workload ahead of sprint deadline..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white p-3 text-[12px] text-[#292929]"
            />
            {errors.reason && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.reason}</p>}
          </div>
        </form>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E1E0] px-5 py-3.5 bg-white">
          <button
            type="button"
            onClick={onCancel}
            className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="team-reassign-form"
            className="h-[34px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            Confirm Reassign
          </button>
        </div>
      </div>
    </div>
  );
}
