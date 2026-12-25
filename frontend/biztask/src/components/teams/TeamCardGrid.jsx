import { useEffect, useRef, useState } from 'react';
import {
  computeTeamTaskStats,
  getTasksForTeam,
  getTeamLead,
  getTeamMembers,
} from '../../data/teamManagementData';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconMoreVertical, IconTeams } from '../icons/NavIcons';

const ICON_ACCENT_CLASSES = {
  blue: 'bg-[#CBD9E6] text-[#292929]',
  lavender: 'bg-[#E5D9E9] text-[#292929]',
  yellow: 'bg-[#F5D66F] text-[#292929]',
  beige: 'bg-[#E7DDC5] text-[#292929]',
};

/**
 * Responsive Team Cards grid (default view for Team Management).
 */
export default function TeamCardGrid({
  teams,
  employees,
  tasks,
  onViewTeam,
  onEditTeam,
  onChangeTeamLead,
  onToggleTeamStatus,
  onClearFilters,
}) {
  const [menuState, setMenuState] = useState(null); // { team, top, right }
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuState(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    const handleScroll = () => setMenuState(null);

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menuState]);

  const openMenu = (event, team) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.team?.id === team.id
        ? null
        : {
            team,
            top: Math.min(window.innerHeight - 170, rect.bottom + 6),
            right: Math.max(12, window.innerWidth - rect.right),
          },
    );
  };

  if (teams.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[20px] border border-[#E4E1E0] bg-white py-12 px-4 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No teams match your filters</p>
        <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
          Try clearing your search or selecting another department or status.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
        >
          Clear Filters
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[16px]">
        {teams.map((team) => {
          const lead = getTeamLead(team, employees);
          const members = getTeamMembers(team, employees);
          const teamTasks = getTasksForTeam(team, tasks, employees);
          const stats = computeTeamTaskStats(teamTasks);
          const accentClass =
            ICON_ACCENT_CLASSES[team.accentTone] || ICON_ACCENT_CLASSES.blue;

          return (
            <article
              key={team.id}
              className="flex flex-col justify-between rounded-[20px] border border-[#E4E1E0] bg-white p-5 transition-colors duration-150 hover:border-[#292929]/30"
            >
              {/* Top Row: Icon, Name, Department, Status & Action Menu */}
              <div>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${accentClass}`}
                    >
                      <IconTeams className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold text-[#292929]">
                        {team.name}
                      </h3>
                      <p className="truncate text-[12px] text-[#666662]">
                        {team.department}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge label={team.status} />
                    <button
                      type="button"
                      onClick={(e) => openMenu(e, team)}
                      aria-label={`Actions for ${team.name}`}
                      aria-haspopup="menu"
                      aria-expanded={menuState?.team?.id === team.id}
                      className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
                    >
                      <IconMoreVertical />
                    </button>
                  </div>
                </div>

                {/* Team Lead */}
                <div className="mt-4 flex items-center justify-between gap-2 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {lead ? (
                      <EmployeeAvatar
                        name={lead.fullName}
                        initials={lead.initials}
                        avatarUrl={lead.avatarUrl}
                        size="sm"
                      />
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E4E1E0] text-[11px] font-semibold text-[#52524E]">
                        —
                      </span>
                    )}
                    <div className="min-w-0">
                      <span className="block text-[10px] font-medium text-[#7A7A76]">
                        Team Lead
                      </span>
                      <span className="block truncate text-[12px] font-semibold text-[#292929]">
                        {lead ? lead.fullName : 'Unassigned'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 text-right">
                    <div>
                      <span className="block text-[10px] font-medium text-[#7A7A76]">
                        Members
                      </span>
                      <span className="block text-[12px] font-semibold text-[#292929]">
                        {members.length}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-medium text-[#7A7A76]">
                        Tasks
                      </span>
                      <span className="block text-[12px] font-semibold text-[#292929]">
                        {stats.total}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Task Completion Progress */}
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium">
                    <span className="text-[#666662]">Task Completion</span>
                    <span className="font-semibold text-[#292929]">
                      {stats.completionRate}%
                    </span>
                  </div>
                  <ProgressBar
                    value={stats.completionRate}
                    label={`${team.name} task completion`}
                  />
                </div>
              </div>

              {/* Footer Action */}
              <div className="mt-4 pt-3 border-t border-[#E4E1E0] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#666662]">
                  {stats.completed} done · {stats.pending} pending
                </span>
                <button
                  type="button"
                  onClick={() => onViewTeam(team)}
                  className="h-[34px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors duration-150 cursor-pointer"
                >
                  View Team
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Fixed-position Card Action Menu */}
      {menuState && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${menuState.team.name}`}
          style={{
            top: `${menuState.top}px`,
            right: `${menuState.right}px`,
          }}
          className="fixed z-50 w-[196px] rounded-[16px] border border-[#E4E1E0] bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.team;
              setMenuState(null);
              onViewTeam(target);
            }}
            className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            View Team
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.team;
              setMenuState(null);
              onEditTeam(target);
            }}
            className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            Edit Team Details
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.team;
              setMenuState(null);
              onChangeTeamLead(target);
            }}
            className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            Change Team Lead
          </button>
          <div className="my-1 border-t border-[#E4E1E0]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.team;
              setMenuState(null);
              onToggleTeamStatus(target);
            }}
            className={[
              'flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium cursor-pointer',
              menuState.team.status === 'Active'
                ? 'text-[#8E2A2A] hover:bg-[#FBE4E4]/50'
                : 'text-[#1F4A2E] hover:bg-[#D7E8DC]/50',
            ].join(' ')}
          >
            {menuState.team.status === 'Active' ? 'Deactivate Team' : 'Activate Team'}
          </button>
        </div>
      )}
    </>
  );
}
