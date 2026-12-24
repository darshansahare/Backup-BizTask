import { useEffect, useMemo, useState } from 'react';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBadge from '../components/dashboard/StatusBadge';
import EmployeeAvatar from '../components/employees/EmployeeAvatar';
import { IconEmployees, IconTeams, IconUser } from '../components/icons/NavIcons';
import { fetchMyTeam } from '../services/teamService';

/**
 * Portal 04 — Employee My Team Module (Phase 4.3).
 * Displays team name, department, Team Lead contact & responsibilities, and team roster
 * without exposing private attendance records, performance metrics, or admin controls.
 */
export default function EmployeeMyTeamPage({
  user,
  authToken = '',
  teams = [],
  employees = [],
}) {
  const employeeId = user?.linkedEmployeeId || '';
  const teamId = user?.teamId || 'team-1';
  const [backendTeamData, setBackendTeamData] = useState(null);
  const [teamLoadError, setTeamLoadError] = useState('');

  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    setTeamLoadError('');
    fetchMyTeam(authToken)
      .then((res) => {
        if (!cancelled && res) setBackendTeamData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load employee team:', err.message);
          setTeamLoadError(err.message || 'Failed to load team details.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const resolvedTeams = backendTeamData?.team ? [backendTeamData.team] : teams;
  const resolvedEmployees =
    Array.isArray(backendTeamData?.members) && backendTeamData.members.length > 0
      ? backendTeamData.members
      : employees;

  const currentTeam = useMemo(
    () =>
      backendTeamData?.team ||
      resolvedTeams.find((t) => t.id === teamId) || {
        id: teamId,
        name: user?.teamName || 'Brand Studio',
        department: user?.department || 'Creative & Content',
        status: 'Active',
        description:
          'Leads visual identity, campaign creative direction, and brand asset production.',
        teamLeadId: '',
      },
    [backendTeamData, resolvedTeams, teamId, user],
  );

  const teamMembers = useMemo(
    () =>
      resolvedEmployees.filter(
        (emp) => emp.teamId === currentTeam.id || emp.id === currentTeam.teamLeadId,
      ),
    [resolvedEmployees, currentTeam],
  );

  const teamLead = useMemo(
    () =>
      employees.find((emp) => emp.id === currentTeam.teamLeadId) ||
      teamMembers.find((emp) => emp.role === 'Team Lead') ||
      null,
    [employees, teamMembers, currentTeam.teamLeadId],
  );

  const peerMembers = useMemo(
    () => teamMembers.filter((emp) => emp.id !== teamLead?.id),
    [teamMembers, teamLead],
  );

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header */}
      <section aria-label="Employee My Team header" className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            My Team
          </h2>
          <span className="inline-flex items-center rounded-full bg-[#F5D66F]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#292929]">
            {currentTeam.name}
          </span>
          <StatusBadge label={currentTeam.status || 'Active'} />
        </div>
        <p className="mt-1 text-[12px] text-[#666662]">
          {currentTeam.department} · {currentTeam.description}
        </p>
      </section>

      {/* Summary Cards */}
      <section
        aria-label="Team overview summary"
        className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-[16px]"
      >
        <KpiCard
          title="Assigned Team"
          value={currentTeam.name}
          subtitle={currentTeam.department}
          tone="yellow"
          icon={<IconTeams className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Team Lead"
          value={teamLead?.fullName || 'Unassigned'}
          subtitle={teamLead?.designation || 'Team Lead'}
          tone="lavender"
          icon={<IconUser className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Team Size"
          value={teamMembers.length}
          subtitle="Active roster members"
          tone="blue"
          icon={<IconEmployees className="w-[18px] h-[18px]" />}
        />
      </section>

      {/* Team Lead Card */}
      {teamLead && (
        <section className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E1E0] pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <EmployeeAvatar
                name={teamLead.fullName}
                initials={teamLead.initials}
                avatarUrl={teamLead.avatarUrl}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[16px] font-semibold text-[#292929]">
                    {teamLead.fullName}
                  </h3>
                  <StatusBadge label="Team Lead" />
                </div>
                <p className="text-[12px] text-[#52524E]">
                  {teamLead.designation} · {teamLead.department}
                </p>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2 text-[12px]">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E6E6B]">
                Authorized Work Contact
              </p>
              <p className="font-medium text-[#292929]">{teamLead.email}</p>
              <p className="text-[11px] text-[#52524E]">{teamLead.contactNumber}</p>
            </div>
          </div>

          {Array.isArray(teamLead.responsibilities) && teamLead.responsibilities.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold text-[#292929]">
                Team Lead Responsibilities
              </p>
              <ul className="space-y-1 text-[12px] text-[#52524E]">
                {teamLead.responsibilities.map((resp, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#292929]"
                    />
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Team Members Directory (Authorized Info Only) */}
      <section className="space-y-3">
        <div>
          <h3 className="text-[15px] font-semibold text-[#292929]">
            Team Members ({peerMembers.length})
          </h3>
          <p className="text-[11px] text-[#666662]">
            Authorized team roles, work contact details, and responsibilities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
          {peerMembers.map((member) => {
            const isSelf = member.id === employeeId;
            return (
              <article
                key={member.id}
                className="rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <EmployeeAvatar
                      name={member.fullName}
                      initials={member.initials}
                      avatarUrl={member.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="truncate text-[14px] font-semibold text-[#292929]">
                          {member.fullName}
                        </h4>
                        {isSelf && (
                          <span className="rounded-full bg-[#F5D66F]/85 px-2 py-0.5 text-[10px] font-semibold text-[#292929]">
                            You
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[12px] text-[#666662]">
                        {member.designation}
                      </p>
                    </div>
                  </div>
                  <StatusBadge label={member.role || 'Employee'} />
                </div>

                <div className="rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 text-[11px]">
                  <p className="text-[#52524E]">
                    Work Email: <strong className="text-[#292929]">{member.email}</strong>
                  </p>
                </div>

                {Array.isArray(member.responsibilities) && member.responsibilities.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-[#52524E]">
                    {member.responsibilities.map((resp, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6E6E6B]"
                        />
                        <span>{resp}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
