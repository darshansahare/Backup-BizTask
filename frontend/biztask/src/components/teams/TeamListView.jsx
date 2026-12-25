import {
  computeTeamTaskStats,
  getTasksForTeam,
  getTeamLead,
  getTeamMembers,
} from '../../data/teamManagementData';
import DashboardPanel from '../dashboard/DashboardPanel';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconEdit, IconEye, IconTeams } from '../icons/NavIcons';

/**
 * Responsive Team List Table with container-level horizontal scrolling.
 */
export default function TeamListView({
  teams,
  employees,
  tasks,
  onViewTeam,
  onEditTeam,
  onClearFilters,
}) {
  return (
    <DashboardPanel>
      {teams.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">No teams match your filters</p>
          <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
            Clear active filters or adjust your search query.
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
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E1E0]">
                <th className="py-2.5 pr-3 text-[11px] font-medium text-[#6E6E6B]">Team</th>
                <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Department</th>
                <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Team Lead</th>
                <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Members</th>
                <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Tasks</th>
                <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Completion</th>
                <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                <th className="py-2.5 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E1E0]/75">
              {teams.map((team) => {
                const lead = getTeamLead(team, employees);
                const members = getTeamMembers(team, employees);
                const teamTasks = getTasksForTeam(team, tasks, employees);
                const stats = computeTeamTaskStats(teamTasks);

                return (
                  <tr
                    key={team.id}
                    className="h-[54px] hover:bg-[#F8F8F6] transition-colors duration-150"
                  >
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewTeam(team)}
                        className="flex items-center gap-2.5 text-left cursor-pointer group"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#E7DDC5] text-[#292929]">
                          <IconTeams className="w-[15px] h-[15px]" />
                        </span>
                        <span className="text-[12px] font-semibold text-[#292929] group-hover:underline underline-offset-2">
                          {team.name}
                        </span>
                      </button>
                    </td>

                    <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                      {team.department}
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap">
                      {lead ? (
                        <div className="flex items-center gap-2">
                          <EmployeeAvatar
                            name={lead.fullName}
                            initials={lead.initials}
                            avatarUrl={lead.avatarUrl}
                            size="sm"
                          />
                          <span className="text-[12px] font-medium text-[#292929]">
                            {lead.fullName}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[12px] text-[#8A8A85]">Unassigned</span>
                      )}
                    </td>

                    <td className="py-2 px-3 text-[12px] font-medium text-[#292929] whitespace-nowrap">
                      {members.length}
                    </td>

                    <td className="py-2 px-3 text-[12px] font-medium text-[#292929] whitespace-nowrap">
                      {stats.total}
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2 w-[120px]">
                        <ProgressBar value={stats.completionRate} label={`${team.name} completion`} />
                        <span className="text-[11px] font-semibold text-[#292929] w-8 text-right">
                          {stats.completionRate}%
                        </span>
                      </div>
                    </td>

                    <td className="py-2 px-3 whitespace-nowrap">
                      <StatusBadge label={team.status} />
                    </td>

                    <td className="py-2 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewTeam(team)}
                          aria-label={`View ${team.name}`}
                          title="View Team"
                          className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                        >
                          <IconEye />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTeam(team)}
                          aria-label={`Edit ${team.name}`}
                          title="Edit Team"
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
      )}
    </DashboardPanel>
  );
}
