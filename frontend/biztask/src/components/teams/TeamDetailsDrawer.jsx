import { useEffect, useMemo, useRef, useState } from 'react';
import { getEmployeeMonthAttendance, isProtectedAccount } from '../../data/employeeManagementData';
import { PERFORMANCE_PERIODS } from '../../data/employeePerformanceHelper';
import { isTaskOverdue } from '../../data/taskManagementData';
import {
  computeTeamPerformance,
  computeTeamTaskStats,
  getTasksForTeam,
  getTeamLead,
  getTeamMembers,
  getTodayAttendanceStatusLabel,
} from '../../data/teamManagementData';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import AttendanceCalendarPopover from '../employees/AttendanceCalendarPopover';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import EmployeePerformanceGraph from '../employees/EmployeePerformanceGraph';
import {
  IconArrowRight,
  IconClose,
  IconContentCalendar,
  IconEdit,
  IconPlus,
  IconTrash,
} from '../icons/NavIcons';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'performance', label: 'Performance' },
  { id: 'attendance', label: 'Attendance' },
];

function formatDate(dateStr) {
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
 * Right-side Team Details Drawer with Overview, Members, Tasks, Performance, and Attendance tabs.
 */
export default function TeamDetailsDrawer({
  team,
  employees,
  tasks,
  onClose,
  onEditTeam,
  onRequestChangeLead,
  onRequestToggleStatus,
  onRequestDeleteTeam,
  onRequestAddMember,
  onRequestRemoveMember,
  onOpenTaskDetails,
}) {
  if (!team) return null;
  return (
    <TeamDetailsDrawerContent
      key={team.id}
      team={team}
      employees={employees}
      tasks={tasks}
      onClose={onClose}
      onEditTeam={onEditTeam}
      onRequestChangeLead={onRequestChangeLead}
      onRequestToggleStatus={onRequestToggleStatus}
      onRequestDeleteTeam={onRequestDeleteTeam}
      onRequestAddMember={onRequestAddMember}
      onRequestRemoveMember={onRequestRemoveMember}
      onOpenTaskDetails={onOpenTaskDetails}
    />
  );
}

function TeamDetailsDrawerContent({
  team,
  employees,
  tasks,
  onClose,
  onEditTeam,
  onRequestChangeLead,
  onRequestToggleStatus,
  onRequestDeleteTeam,
  onRequestAddMember,
  onRequestRemoveMember,
  onOpenTaskDetails,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedPerfPeriod, setSelectedPerfPeriod] = useState(null);
  const [memberToAddId, setMemberToAddId] = useState('');

  // Attendance popover state (anchored to a specific member's calendar icon)
  const [activeCalEmployeeId, setActiveCalEmployeeId] = useState(null);
  const [hoveredCalEmployeeId, setHoveredCalEmployeeId] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState({ year: 2026, monthIndex: 11 });
  const activeCalAnchorRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (activeCalEmployeeId) {
          setActiveCalEmployeeId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, activeCalEmployeeId]);

  useEffect(() => {
    if (!activeCalEmployeeId) return undefined;
    const handleOutside = (event) => {
      if (
        activeCalAnchorRef.current &&
        !activeCalAnchorRef.current.contains(event.target)
      ) {
        setActiveCalEmployeeId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [activeCalEmployeeId]);

  const lead = useMemo(() => getTeamLead(team, employees), [team, employees]);
  const members = useMemo(() => getTeamMembers(team, employees), [team, employees]);
  const teamTasks = useMemo(
    () => getTasksForTeam(team, tasks, employees),
    [team, tasks, employees],
  );
  const taskStats = useMemo(() => computeTeamTaskStats(teamTasks), [teamTasks]);

  const periodPerformance = useMemo(
    () => computeTeamPerformance(teamTasks, selectedPerfPeriod),
    [teamTasks, selectedPerfPeriod],
  );

  // Eligible department employees not currently in this team
  const addableCandidates = useMemo(() => {
    return employees.filter(
      (emp) =>
        emp.department === team.department &&
        emp.teamId !== team.id &&
        emp.role !== 'Super Admin' &&
        emp.role !== 'Admin' &&
        emp.status === 'Active',
    );
  }, [employees, team.department, team.id]);

  // Team Attendance summary & per-member status derived from shared attendance data
  const teamAttendanceRows = useMemo(() => {
    return members.map((member) => {
      const decData = getEmployeeMonthAttendance(member, 2026, 11);
      const dec18Entry = decData.days.find((d) => d.day === 18);
      const todayLabel = getTodayAttendanceStatusLabel(dec18Entry?.status);
      return {
        member,
        todayLabel,
      };
    });
  }, [members]);

  const teamAttSummary = useMemo(() => {
    const counts = { Present: 0, WFH: 0, 'Half-Day': 0, Leave: 0, Absent: 0 };
    teamAttendanceRows.forEach((row) => {
      if (counts[row.todayLabel] !== undefined) {
        counts[row.todayLabel] += 1;
      }
    });
    const total = teamAttendanceRows.length;
    const working = counts.Present + counts.WFH + counts['Half-Day'];
    const rate = total > 0 ? Math.round((working / total) * 1000) / 10 : 0;
    return { counts, total, working, rate };
  }, [teamAttendanceRows]);

  const canPrevMonth =
    calendarMonth.year > 2026 || (calendarMonth.year === 2026 && calendarMonth.monthIndex > 6);
  const canNextMonth =
    calendarMonth.year < 2026 || (calendarMonth.year === 2026 && calendarMonth.monthIndex < 11);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Team details for ${team.name}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[640px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="truncate text-[16px] font-semibold text-[#292929]">
              {team.name}
            </span>
            <StatusBadge label={team.status} />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEditTeam(team)}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              <IconEdit className="w-[14px] h-[14px]" />
              <span>Edit</span>
            </button>
            {onRequestDeleteTeam && (
              <button
                type="button"
                onClick={() => onRequestDeleteTeam(team)}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border border-[#E9C1C1] bg-white px-3 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/60 cursor-pointer"
              >
                <IconTrash className="w-[14px] h-[14px]" />
                <span>Delete</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close team details"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
            >
              <IconClose />
            </button>
          </div>
        </div>

        {/* Summary Sub-header + Tabs */}
        <div className="border-b border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3.5">
          <p className="text-[12px] text-[#52524E]">
            {team.department} · {members.length} members · Lead:{' '}
            <strong className="text-[#292929]">{lead ? lead.fullName : 'Unassigned'}</strong>
          </p>

          <div
            role="tablist"
            aria-label="Team detail tabs"
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'attendance') {
                      setActiveCalEmployeeId(null);
                    }
                  }}
                  className={[
                    'h-[32px] rounded-[24px] px-3 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                    active
                      ? 'bg-[#292929] text-[#F5D66F]'
                      : 'border border-[#E4E1E0] bg-white text-[#52524E] hover:text-[#292929]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* 1. Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
                <span className="block text-[11px] font-medium text-[#6E6E6B]">
                  Team Description
                </span>
                <p className="mt-1 text-[13px] leading-relaxed text-[#292929]">
                  {team.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Department</span>
                  <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                    {team.department}
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Team Size</span>
                  <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                    {members.length} assigned member{members.length === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Team Status</span>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <StatusBadge label={team.status} />
                    <button
                      type="button"
                      onClick={() => onRequestToggleStatus(team)}
                      className="text-[11px] font-semibold text-[#292929] underline underline-offset-2 cursor-pointer"
                    >
                      {team.status === 'Active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>

                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Created</span>
                  <p className="mt-1 text-[13px] font-medium text-[#292929]">
                    {formatDate(team.createdAt)}
                  </p>
                </div>
              </div>

              {/* Assigned Team Lead Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
                <div className="flex items-center gap-3 min-w-0">
                  {lead ? (
                    <EmployeeAvatar
                      name={lead.fullName}
                      initials={lead.initials}
                      avatarUrl={lead.avatarUrl}
                      size="md"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E4E1E0] text-[12px] font-semibold">
                      —
                    </span>
                  )}
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-[#6E6E6B]">
                      Assigned Team Lead
                    </span>
                    <p className="truncate text-[13px] font-semibold text-[#292929]">
                      {lead ? lead.fullName : 'Unassigned'}
                    </p>
                    {lead && (
                      <p className="text-[11px] text-[#666662]">{lead.designation}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRequestChangeLead(team)}
                  className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                >
                  Change Lead
                </button>
              </div>
            </div>
          )}

          {/* 2. Members Tab */}
          {activeTab === 'members' && (
            <div className="space-y-4">
              {/* Add Member Control */}
              <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3">
                <select
                  aria-label="Select employee to add"
                  value={memberToAddId}
                  onChange={(e) => setMemberToAddId(e.target.value)}
                  className="h-[36px] flex-1 min-w-[180px] rounded-[24px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
                >
                  <option value="">
                    {addableCandidates.length > 0
                      ? `Add ${team.department} employee...`
                      : `No unassigned employees in ${team.department}`}
                  </option>
                  {addableCandidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.fullName} ({cand.designation})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!memberToAddId}
                  onClick={() => {
                    const candidate = employees.find((e) => e.id === memberToAddId);
                    if (candidate) {
                      onRequestAddMember(team, candidate);
                      setMemberToAddId('');
                    }
                  }}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[24px] bg-[#292929] px-3.5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <IconPlus className="w-[14px] h-[14px] text-[#F5D66F]" />
                  <span>Add Member</span>
                </button>
              </div>

              {/* Member List */}
              {members.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-[#666662]">
                  No members currently assigned to this team.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {members.map((member) => {
                    const memberTaskCount = tasks.filter(
                      (t) =>
                        t.assignedEmployee === member.fullName ||
                        (member.id === team.teamLeadId && t.teamLeadName === member.fullName),
                    ).length;
                    const isLead = member.id === team.teamLeadId;
                    const protectedAcc = isProtectedAccount(member);

                    return (
                      <li
                        key={member.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-[14px] border border-[#E4E1E0] bg-white p-3.5"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <EmployeeAvatar
                            name={member.fullName}
                            initials={member.initials}
                            avatarUrl={member.avatarUrl}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[13px] font-semibold text-[#292929]">
                                {member.fullName}
                              </span>
                              <StatusBadge label={member.role} />
                              {isLead && (
                                <span className="rounded-full bg-[#F5D66F] px-2 py-0.5 text-[10px] font-semibold text-[#292929]">
                                  Team Lead
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[12px] text-[#52524E]">
                              {member.designation}
                            </p>
                            {member.responsibilities?.[0] && (
                              <p className="mt-1 text-[11px] text-[#666662] line-clamp-1">
                                {member.responsibilities[0]}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2.5 py-1 text-[11px] font-medium text-[#292929]">
                            {memberTaskCount} task{memberTaskCount === 1 ? '' : 's'}
                          </span>
                          {!isLead && !protectedAcc && (
                            <button
                              type="button"
                              onClick={() => onRequestRemoveMember(team, member)}
                              aria-label={`Remove ${member.fullName} from ${team.name}`}
                              title="Remove from team"
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#8E2A2A] hover:bg-[#FBE4E4] cursor-pointer"
                            >
                              <IconTrash />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* 3. Tasks Tab */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[14px] border border-[#D5C5DB] bg-[#E5D9E9] p-3">
                  <span className="block text-[11px] font-medium text-[#292929]">Completed</span>
                  <span className="mt-1 block text-[20px] font-bold text-[#292929]">
                    {taskStats.completed}
                  </span>
                </div>
                <div className="rounded-[14px] border border-[#E7C658] bg-[#F5D66F] p-3">
                  <span className="block text-[11px] font-medium text-[#292929]">Pending</span>
                  <span className="mt-1 block text-[20px] font-bold text-[#292929]">
                    {taskStats.pending}
                  </span>
                </div>
                <div className="rounded-[14px] border border-[#D7CCB1] bg-[#E7DDC5] p-3">
                  <span className="block text-[11px] font-medium text-[#292929]">Overdue</span>
                  <span className="mt-1 block text-[20px] font-bold text-[#292929]">
                    {taskStats.overdue}
                  </span>
                </div>
              </div>

              {teamTasks.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-[#666662]">
                  No tasks currently assigned to {team.name}.
                </p>
              ) : (
                <ul className="space-y-2">
                  {teamTasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    return (
                      <li
                        key={task.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#6E6E6B]">
                              {task.id}
                            </span>
                            <StatusBadge label={task.priority} />
                            <StatusBadge label={task.status} />
                            {overdue && <StatusBadge label="Overdue" />}
                          </div>
                          <p className="mt-1 truncate text-[13px] font-semibold text-[#292929]">
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#666662]">
                            Due {formatDate(task.dueDate)} ·{' '}
                            {task.assignedEmployee || `${task.teamLeadName} (TL)`}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenTaskDetails(task)}
                          className="inline-flex h-[32px] shrink-0 items-center gap-1 rounded-[24px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                        >
                          <span>Task Details</span>
                          <IconArrowRight className="w-[12px] h-[12px]" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* 4. Performance Tab */}
          {activeTab === 'performance' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[14px] font-semibold text-[#292929]">
                    Team Performance
                  </h3>
                  <p className="text-[11px] text-[#666662]">
                    {periodPerformance.dateRangeLabel}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Team performance period filter"
                  className="inline-flex items-center gap-1.5"
                >
                  {PERFORMANCE_PERIODS.map((periodOpt) => {
                    const isSelected = selectedPerfPeriod === periodOpt.id;
                    return (
                      <button
                        key={periodOpt.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          setSelectedPerfPeriod((prev) =>
                            prev === periodOpt.id ? null : periodOpt.id,
                          )
                        }
                        className={[
                          'h-[28px] rounded-[24px] px-3 text-[11px] font-medium transition-colors duration-150 cursor-pointer',
                          isSelected
                            ? 'bg-[#292929] text-[#F5D66F]'
                            : 'border border-[#E4E1E0] bg-white text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
                        ].join(' ')}
                      >
                        {periodOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className={[
                  'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                  selectedPerfPeriod
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none',
                ].join(' ')}
                aria-hidden={!selectedPerfPeriod}
              >
                <div className="overflow-hidden">
                  {selectedPerfPeriod && (
                    <EmployeePerformanceGraph
                      title={periodPerformance.graphTitle}
                      dateRangeLabel={periodPerformance.dateRangeLabel}
                      series={periodPerformance.series}
                      onClose={() => setSelectedPerfPeriod(null)}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[14px] border border-[#B8C9DA] bg-[#CBD9E6] p-4">
                  <span className="block text-[12px] font-semibold text-[#292929]">Assigned</span>
                  <span className="mt-1.5 block text-[26px] font-bold text-[#292929]">
                    {periodPerformance.metrics.total}
                  </span>
                </div>
                <div className="rounded-[14px] border border-[#D5C5DB] bg-[#E5D9E9] p-4">
                  <span className="block text-[12px] font-semibold text-[#292929]">Completed</span>
                  <span className="mt-1.5 block text-[26px] font-bold text-[#292929]">
                    {periodPerformance.metrics.completed}
                  </span>
                </div>
                <div className="rounded-[14px] border border-[#E7C658] bg-[#F5D66F] p-4">
                  <span className="block text-[12px] font-semibold text-[#292929]">Pending</span>
                  <span className="mt-1.5 block text-[26px] font-bold text-[#292929]">
                    {periodPerformance.metrics.pending}
                  </span>
                </div>
                <div className="rounded-[14px] border border-[#D7CCB1] bg-[#E7DDC5] p-4">
                  <span className="block text-[12px] font-semibold text-[#292929]">Overdue</span>
                  <span className="mt-1.5 block text-[26px] font-bold text-[#292929]">
                    {periodPerformance.metrics.overdue}
                  </span>
                </div>
              </div>

              <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#292929]">
                    Team Task Completion Rate
                  </span>
                  <span className="text-[14px] font-bold text-[#292929]">
                    {periodPerformance.metrics.completionRate}%
                  </span>
                </div>
                <ProgressBar
                  value={periodPerformance.metrics.completionRate}
                  label="Team task completion rate"
                />
              </div>
            </div>
          )}

          {/* 5. Attendance Tab */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              {/* Team Attendance Summary */}
              <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="block text-[11px] font-medium text-[#666662]">
                      Team Today&rsquo;s Attendance Rate
                    </span>
                    <span className="mt-0.5 block text-[24px] font-bold text-[#292929]">
                      {teamAttSummary.rate}%
                    </span>
                  </div>
                  <span className="text-[12px] font-medium text-[#52524E]">
                    {teamAttSummary.working} of {teamAttSummary.total} working today
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {Object.entries(teamAttSummary.counts).map(([label, count]) => (
                    <span
                      key={label}
                      className="rounded-full border border-[#E4E1E0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#292929]"
                    >
                      {label}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              </div>

              {/* Member Attendance List with Inline Calendar Icon & Reused Popover */}
              {teamAttendanceRows.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-[#666662]">
                  No team members to display attendance for.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {teamAttendanceRows.map(({ member, todayLabel }) => {
                    const isCalOpen = activeCalEmployeeId === member.id;
                    const isHovered = hoveredCalEmployeeId === member.id;
                    const memberMonthData = isCalOpen
                      ? getEmployeeMonthAttendance(
                          member,
                          calendarMonth.year,
                          calendarMonth.monthIndex,
                        )
                      : null;

                    return (
                      <li
                        key={member.id}
                        className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-[#E4E1E0] bg-white p-3.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar
                            name={member.fullName}
                            initials={member.initials}
                            avatarUrl={member.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#292929]">
                              {member.fullName}
                            </p>
                            <p className="truncate text-[11px] text-[#666662]">
                              {member.designation}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge label={todayLabel} />

                          <div
                            ref={isCalOpen ? activeCalAnchorRef : undefined}
                            className="relative"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCalEmployeeId((prev) =>
                                  prev === member.id ? null : member.id,
                                );
                                setHoveredCalEmployeeId(null);
                              }}
                              onMouseEnter={() => setHoveredCalEmployeeId(member.id)}
                              onMouseLeave={() => setHoveredCalEmployeeId(null)}
                              onFocus={() => setHoveredCalEmployeeId(member.id)}
                              onBlur={() => setHoveredCalEmployeeId(null)}
                              aria-label={`View attendance calendar for ${member.fullName}`}
                              aria-expanded={isCalOpen}
                              aria-haspopup="dialog"
                              className={[
                                'flex h-7 w-7 items-center justify-center rounded-[8px] border transition-colors duration-150 cursor-pointer',
                                isCalOpen
                                  ? 'border-[#292929] bg-[#292929] text-[#F5D66F]'
                                  : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929]',
                              ].join(' ')}
                            >
                              <IconContentCalendar className="w-[14px] h-[14px]" />
                            </button>

                            {isHovered && !isCalOpen && (
                              <div
                                role="tooltip"
                                className="pointer-events-none absolute right-0 bottom-[calc(100%+6px)] z-40 whitespace-nowrap rounded-[8px] bg-[#292929] px-2.5 py-1 text-[10px] font-medium text-white shadow-sm"
                              >
                                View Attendance Calendar
                              </div>
                            )}

                            {isCalOpen && memberMonthData && (
                              <AttendanceCalendarPopover
                                year={calendarMonth.year}
                                monthIndex={calendarMonth.monthIndex}
                                monthData={memberMonthData}
                                canPrev={canPrevMonth}
                                canNext={canNextMonth}
                                onPrevMonth={() => {
                                  if (!canPrevMonth) return;
                                  setCalendarMonth((prev) =>
                                    prev.monthIndex === 0
                                      ? { year: prev.year - 1, monthIndex: 11 }
                                      : { year: prev.year, monthIndex: prev.monthIndex - 1 },
                                  );
                                }}
                                onNextMonth={() => {
                                  if (!canNextMonth) return;
                                  setCalendarMonth((prev) =>
                                    prev.monthIndex === 11
                                      ? { year: prev.year + 1, monthIndex: 0 }
                                      : { year: prev.year, monthIndex: prev.monthIndex + 1 },
                                  );
                                }}
                              />
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
