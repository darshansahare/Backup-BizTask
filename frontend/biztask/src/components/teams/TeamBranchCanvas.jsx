import { useMemo, useState } from 'react';
import { getTeamLead, getTeamMembers } from '../../data/teamManagementData';
import { IconPlus, IconTeams } from '../icons/NavIcons';

const BRANCH_THEMES = [
  {
    topBar: 'bg-[#5B6CFA]',
    tintBg: 'bg-[#F5F6FF]',
    pill: 'bg-[#E0E4FF] text-[#3544B5]',
    numBadge: 'bg-[#E0E4FF] text-[#3544B5]',
  },
  {
    topBar: 'bg-[#F5B700]',
    tintBg: 'bg-[#FFFDF2]',
    pill: 'bg-[#FDECB8] text-[#8A6100]',
    numBadge: 'bg-[#FDECB8] text-[#8A6100]',
  },
  {
    topBar: 'bg-[#10B981]',
    tintBg: 'bg-[#F2FBF7]',
    pill: 'bg-[#CCF2E1] text-[#0E7452]',
    numBadge: 'bg-[#CCF2E1] text-[#0E7452]',
  },
  {
    topBar: 'bg-[#A855F7]',
    tintBg: 'bg-[#FAF5FF]',
    pill: 'bg-[#EEDBFF] text-[#7326BD]',
    numBadge: 'bg-[#EEDBFF] text-[#7326BD]',
  },
];

/**
 * Super Admin Org-Tree Canvas Branch View for Team Management.
 * Root node (Role -> Name -> Designation) branches down to Team Lead nodes
 * (Team name -> Team lead name -> Designation) and connected Team Members cards.
 */
export default function TeamBranchCanvas({
  teams = [],
  employees = [],
  currentUser = null,
  onViewTeam,
  onAddBranch,
  onChangeTeamLead,
  onAddMember,
  onClearFilters,
}) {
  const [addingMemberTeamId, setAddingMemberTeamId] = useState(null);
  const [selectedEmpId, setSelectedEmpId] = useState('');

  const rootLeader = useMemo(() => {
    const matchedEmp =
      employees.find((e) => e.id === currentUser?.linkedEmployeeId) ||
      employees.find(
        (e) =>
          currentUser?.email &&
          e.email?.toLowerCase() === currentUser.email.toLowerCase(),
      );
    const superAdminEmp = !currentUser?.name
      ? employees.find((e) => e.role === 'Super Admin')
      : null;

    return {
      role: currentUser?.roleLabel || matchedEmp?.role || 'Super Admin',
      name:
        currentUser?.name ||
        matchedEmp?.fullName ||
        superAdminEmp?.fullName ||
        'Super Admin',
      designation:
        currentUser?.designation ||
        matchedEmp?.designation ||
        superAdminEmp?.designation ||
        'Organization Lead',
    };
  }, [employees, currentUser]);

  const openMemberPicker = (team, currentMembers) => {
    const memberIds = new Set(currentMembers.map((m) => m.id));
    const candidates = employees.filter(
      (e) =>
        e.status === 'Active' &&
        e.role === 'Employee' &&
        !memberIds.has(e.id) &&
        e.id !== team.teamLeadId,
    );
    setAddingMemberTeamId(team.id);
    setSelectedEmpId(candidates[0]?.id || '');
  };

  if (teams.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[20px] border border-[#E4E1E0] bg-white py-12 px-4 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No team branches match your filters</p>
        <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
          Clear active filters or add a new team branch to structure your organization.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onClearFilters}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Clear Filters
          </button>
          {onAddBranch && (
            <button
              type="button"
              onClick={onAddBranch}
              className="inline-flex h-[36px] items-center gap-1.5 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              <IconPlus className="w-[14px] h-[14px]" />
              <span>Add Branch</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Team structure canvas branches"
      className="rounded-[20px] border border-[#E4E1E0] bg-[#FAFAF9] p-3 sm:p-5 overflow-hidden"
    >
      {/* Canvas Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#E4E1E0] bg-white text-[#292929]">
            <IconTeams className="w-[16px] h-[16px]" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-[#292929]">Team Structure</h3>
            <p className="text-[11px] text-[#666662]">
              Click any team branch to view details, assign a Team Lead, or add members directly.
            </p>
          </div>
        </div>

        {onAddBranch && (
          <button
            type="button"
            onClick={onAddBranch}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] shadow-2xs cursor-pointer"
          >
            <IconPlus className="w-[14px] h-[14px]" />
            <span>Add Branch</span>
          </button>
        )}
      </div>

      {/* Org-Tree Canvas (fits container width without horizontal scroll) */}
      <div className="w-full flex flex-col items-center">
        {/* Top Root Node: Role -> Name -> Designation */}
        <div className="w-full max-w-[240px] rounded-[14px] bg-[#141414] px-4 py-3 text-center text-white shadow-sm">
          <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F5D66F]">
            {rootLeader.role}
          </span>
          <p className="mt-1 text-[15px] font-bold tracking-[-0.01em] text-white truncate">
            {rootLeader.name}
          </p>
          <p className="mt-0.5 text-[11px] text-white/75 truncate">{rootLeader.designation}</p>
        </div>

        {/* Vertical stem from Root Node */}
        <div className="h-5 w-[2px] bg-[#CBD5E1]" aria-hidden="true" />

        {/* Branches Grid: scales proportionally to fit one screen */}
        <div
          className={[
            'relative grid w-full gap-3',
            teams.length === 1
              ? 'grid-cols-1 max-w-[300px]'
              : teams.length === 2
                ? 'grid-cols-1 sm:grid-cols-2 max-w-[660px]'
                : teams.length === 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : teams.length === 4
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5',
          ].join(' ')}
        >
          {teams.map((team, idx) => {
            const theme = BRANCH_THEMES[idx % BRANCH_THEMES.length];
            const lead = getTeamLead(team, employees);
            const members = getTeamMembers(team, employees);
            const memberIds = new Set(members.map((m) => m.id));
            const eligibleCandidates = employees.filter(
              (e) =>
                e.status === 'Active' &&
                e.role === 'Employee' &&
                !memberIds.has(e.id) &&
                e.id !== team.teamLeadId,
            );
            const isPickingMember = addingMemberTeamId === team.id;
            const singleRowDesktop = teams.length <= 4;

            return (
              <div
                key={team.id}
                className="relative flex flex-col items-center w-full min-w-0"
              >
                {/* Horizontal connector bar + vertical drop + anchor dot (desktop) */}
                {teams.length > 1 && singleRowDesktop && (
                  <div
                    aria-hidden="true"
                    className={[
                      'hidden lg:block absolute top-0 h-[2px] bg-[#CBD5E1]',
                      idx === 0
                        ? 'left-1/2 right-[-6px]'
                        : idx === teams.length - 1
                          ? 'left-[-6px] right-1/2'
                          : 'left-[-6px] right-[-6px]',
                    ].join(' ')}
                  />
                )}
                <div
                  className={singleRowDesktop ? 'hidden lg:block h-4 w-[2px] bg-[#CBD5E1]' : 'hidden'}
                  aria-hidden="true"
                />
                <span
                  aria-hidden="true"
                  className={
                    singleRowDesktop
                      ? 'hidden lg:block -mt-1 mb-0.5 h-2 w-2 rounded-full border-2 border-white bg-[#94A3B8] shadow-2xs'
                      : 'hidden'
                  }
                />

                {/* Branch Card: Team Lead Node + Connected Team Members Node */}
                <article className="w-full h-full overflow-hidden rounded-[14px] border border-[#E4E1E0] bg-white shadow-xs flex flex-col">
                  <div className={`h-[3px] w-full ${theme.topBar}`} />

                  {/* Node 1: Team Name -> Team Lead Name -> Designation */}
                  <div
                    onClick={() => onViewTeam?.(team)}
                    className={`${theme.tintBg} px-3 py-3 text-center border-b border-[#E4E1E0] cursor-pointer`}
                  >
                    <span
                      className={`inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${theme.pill}`}
                    >
                      {team.name}
                    </span>

                    {lead ? (
                      <>
                        <p className="mt-1.5 text-[14px] font-bold text-[#292929] truncate">
                          {lead.fullName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#52524E] truncate">
                          {lead.designation || 'Team Lead'}
                        </p>
                      </>
                    ) : (
                      <div className="mt-1.5">
                        <p className="text-[12px] font-semibold text-[#666662]">No Team Lead</p>
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-[10px] font-medium text-[#666662]">
                        {members.length} {members.length === 1 ? 'member' : 'members'}
                      </span>
                      {onChangeTeamLead && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeTeamLead(team);
                          }}
                          className="rounded-full border border-[#E4E1E0] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#292929] hover:border-[#292929] cursor-pointer"
                        >
                          {lead ? 'Change Lead' : '+ Add Team Lead'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Node 2: Connected Team Members Card */}
                  <div className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-between bg-white">
                    {members.length === 0 ? (
                      <p className="py-2 text-center text-[11px] italic text-[#8A8A85]">
                        No members added
                      </p>
                    ) : (
                      <ul
                        onClick={() => onViewTeam?.(team)}
                        className="space-y-1 max-h-[210px] overflow-y-auto pr-0.5 cursor-pointer"
                      >
                        {members.map((member, mIdx) => (
                          <li
                            key={member.id}
                            className="flex items-center gap-2 rounded-[8px] border border-[#E4E1E0]/80 bg-[#FAFAF9] px-2 py-1.5 hover:border-[#292929]/40 transition-colors"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${theme.numBadge}`}
                            >
                              {mIdx + 1}
                            </span>
                            <span className="truncate text-[11px] font-medium text-[#292929]">
                              {member.fullName}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Inline Add Member Control */}
                    {isPickingMember ? (
                      <div className="mt-2 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] p-2.5 space-y-2">
                        {eligibleCandidates.length === 0 ? (
                          <p className="text-[11px] text-[#666662] text-center">
                            No available employees to add.
                          </p>
                        ) : (
                          <select
                            aria-label={`Select member for ${team.name}`}
                            value={selectedEmpId}
                            onChange={(e) => setSelectedEmpId(e.target.value)}
                            className="h-[32px] w-full rounded-[8px] border border-[#E4E1E0] bg-white px-2 text-[11px] text-[#292929]"
                          >
                            {eligibleCandidates.map((emp) => (
                              <option key={emp.id} value={emp.id}>
                                {emp.fullName} ({emp.designation})
                              </option>
                            ))}
                          </select>
                        )}
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAddingMemberTeamId(null)}
                            className="h-[28px] rounded-[8px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] text-[#52524E] cursor-pointer"
                          >
                            Cancel
                          </button>
                          {eligibleCandidates.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const emp = eligibleCandidates.find((e) => e.id === selectedEmpId);
                                if (emp && onAddMember) {
                                  onAddMember(team, emp);
                                }
                                setAddingMemberTeamId(null);
                              }}
                              className="h-[28px] rounded-[8px] bg-[#292929] px-3 text-[11px] font-medium text-white cursor-pointer"
                            >
                              Add
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      onAddMember && (
                        <button
                          type="button"
                          onClick={() => openMemberPicker(team, members)}
                          className="mt-2 flex h-[34px] w-full items-center justify-center gap-1 rounded-[10px] border border-dashed border-[#D5D1CF] bg-white text-[12px] font-medium text-[#52524E] hover:border-[#292929] hover:text-[#292929] transition-colors cursor-pointer"
                        >
                          <IconPlus className="w-[13px] h-[13px]" />
                          <span>Add member</span>
                        </button>
                      )
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
