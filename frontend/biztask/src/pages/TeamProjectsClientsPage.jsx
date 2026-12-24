import { useEffect, useMemo, useState } from 'react';
import ClientProfileDrawer from '../components/clients/ClientProfileDrawer';
import KpiCard from '../components/dashboard/KpiCard';
import ProgressBar from '../components/dashboard/ProgressBar';
import StatusBadge from '../components/dashboard/StatusBadge';
import EmployeeAvatar from '../components/employees/EmployeeAvatar';
import {
  IconCheckCircle,
  IconClients,
  IconClose,
  IconFolder,
  IconGrid,
  IconList,
  IconMeetings,
  IconSearch,
  IconTasks,
} from '../components/icons/NavIcons';
import ProjectDetailsDrawer from '../components/projects/ProjectDetailsDrawer';
import { formatMeetingDateShort, formatTime12h } from '../data/meetingsData';
import { fetchClientFeedback } from '../services/clientFeedbackService';
import { resolveTeamLeadScope } from '../data/teamManagementData';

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
 * Portal 03 — Team Lead Projects & Clients Module (Task 3.10).
 * Shows strictly authorized team projects & assigned clients; hides onboarding approvals,
 * credential creation, financial invoices, and unrelated client directories.
 */
export default function TeamProjectsClientsPage({
  user,
  teams = [],
  employees = [],
  tasks = [],
  clients = [],
  meetings = [],
  authToken = '',
  onOpenTeamTask,
  onLogActivity,
}) {
  const [clientFeedbackList, setClientFeedbackList] = useState([]);

  useEffect(() => {
    if (!authToken) {
      setClientFeedbackList([]);
      return undefined;
    }
    let cancelled = false;
    fetchClientFeedback(authToken)
      .then((rows) => {
        if (!cancelled) setClientFeedbackList(rows);
      })
      .catch((err) => {
        console.error('Failed to load team client feedback:', err.message);
      });
    return () => { cancelled = true; };
  }, [authToken]);
  const [activeTab, setActiveTab] = useState('projects'); // 'projects' | 'clients'
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [projectStatusOverrides, setProjectStatusOverrides] = useState({});
  const [projectUpdatesMap, setProjectUpdatesMap] = useState({});
  const [notice, setNotice] = useState(null);

  const scope = useMemo(() => {
    const projectMap = new Map();
    tasks.forEach((task) => {
      if (task.projectId && task.projectName && !projectMap.has(task.projectId)) {
        projectMap.set(task.projectId, {
          id: task.projectId,
          name: task.projectName,
          clientId: task.clientId || null,
        });
      }
    });
    return resolveTeamLeadScope({
      user,
      teams,
      employees,
      tasks,
      clients,
      projects: [...projectMap.values()],
    });
  }, [user, teams, employees, tasks, clients]);

  // Enrich authorized projects with real task counts, progress, and approval summary
  const enrichedProjects = useMemo(() => {
    return scope.authorizedProjects.map((prj) => {
      const prjTasks = scope.scopedTasks.filter((t) => t.projectId === prj.id);
      const totalTasks = prjTasks.length;
      const completedTasks = prjTasks.filter((t) => t.status === 'Completed').length;
      const pendingTasks = totalTasks - completedTasks;
      const progress =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : prj.progress || 0;
      const startDate =
        prjTasks
          .map((t) => t.startDate)
          .filter(Boolean)
          .sort()[0] || '2026-12-01';
      const clientObj =
        scope.authorizedClients.find((c) => c.id === prj.clientId) || null;
      const clientReviewCount = prjTasks.filter(
        (t) => t.clientApprovalRequired && t.status === 'Client Review',
      ).length;
      const approvalSummary =
        clientReviewCount > 0
          ? `${clientReviewCount} awaiting client review`
          : completedTasks === totalTasks && totalTasks > 0
            ? 'All deliverables approved'
            : 'In delivery';

      const status = projectStatusOverrides[prj.id] || prj.status;
      return {
        ...prj,
        status,
        clientName: clientObj?.companyName || 'Internal BizLeap',
        description: `${prj.name} coordinated by ${prj.teamName} (${scope.primaryTeam?.department || 'Team Lead scope'}).`,
        startDate,
        totalTasks,
        completedTasks,
        pendingTasks,
        progress,
        approvalSummary,
        tasks: prjTasks,
      };
    });
  }, [scope, projectStatusOverrides]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedProjects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        const hay = `${p.id} ${p.name} ${p.clientName} ${p.teamName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedProjects, statusFilter, searchQuery]);

  const enrichedClients = useMemo(() => {
    return scope.authorizedClients.map((cli) => {
      const cliProjects = enrichedProjects.filter((p) => p.clientId === cli.id);
      const cliMeetings = meetings.filter(
        (m) => m.clientId === cli.id && m.status !== 'Cancelled',
      );
      const cliFeedback = clientFeedbackList.filter(
        (fb) => fb.clientId === cli.id,
      );
      const assignedTeam =
        teams.find((t) => t.id === cli.assignedTeamId)?.name ||
        scope.primaryTeam?.name ||
        'Brand Studio';
      return {
        ...cli,
        projects: cliProjects,
        upcomingMeetings: cliMeetings,
        feedbackItems: cliFeedback,
        assignedTeamName: assignedTeam,
      };
    });
  }, [scope, enrichedProjects, meetings, teams]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedClients.filter((c) => {
      if (!q) return true;
      return `${c.companyName} ${c.industry} ${c.primaryContact} ${c.assignedTeamName}`
        .toLowerCase()
        .includes(q);
    });
  }, [enrichedClients, searchQuery]);

  const selectedProject = useMemo(
    () => enrichedProjects.find((p) => p.id === selectedProjectId) || null,
    [enrichedProjects, selectedProjectId],
  );
  const selectedClient = useMemo(
    () => scope.authorizedClients.find((c) => c.id === selectedClientId) || null,
    [scope.authorizedClients, selectedClientId],
  );

  const summary = useMemo(() => {
    const activeProjects = enrichedProjects.filter((p) => p.status !== 'Completed').length;
    const totalTasks = enrichedProjects.reduce((acc, p) => acc + p.totalTasks, 0);
    const completedTasks = enrichedProjects.reduce((acc, p) => acc + p.completedTasks, 0);
    return {
      projects: enrichedProjects.length,
      activeProjects,
      clients: scope.authorizedClients.length,
      taskPct: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    };
  }, [enrichedProjects, scope.authorizedClients]);

  const handleAddProjectUpdate = (projectId, { note, status }) => {
    const nowLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date());

    setProjectStatusOverrides((prev) => ({ ...prev, [projectId]: status }));
    setProjectUpdatesMap((prev) => ({
      ...prev,
      [projectId]: [
        {
          id: `pru-${Date.now()}`,
          text: `${scope.leadName}: ${note} (Status: ${status})`,
          timestamp: nowLabel,
        },
        ...(prev[projectId] || []),
      ],
    }));

    onLogActivity?.({
      module: 'Client Management',
      moduleRouteId: 'clients',
      activityType: 'Assignment & Workflow',
      actionDescription: `Updated project ${projectId} (${status}): ${note}`,
      relatedEntityId: projectId,
      outcome: 'Updated',
    });

    setNotice(`Project update posted for ${projectId}.`);
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header */}
      <section
        aria-label="Projects and Clients header"
        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
              Projects & Clients
            </h2>
            {scope.primaryTeam && (
              <span className="inline-flex items-center rounded-full bg-[#F5D66F]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#292929]">
                {scope.primaryTeam.name}
              </span>
            )}
          </div>
          <p className="mt-1 text-[12px] text-[#666662]">
            Authorized client deliverables, project timelines, and team coordination updates.
          </p>
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-4 py-2.5 text-[12px] text-[#1F4A2E]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <section
        aria-label="Projects and clients summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="Assigned Projects"
          value={summary.projects}
          subtitle={`${summary.activeProjects} currently active`}
          tone="blue"
          icon={<IconFolder className="w-[18px] h-[18px]" />}
          onClick={() => setActiveTab('projects')}
        />
        <KpiCard
          title="Assigned Clients"
          value={summary.clients}
          subtitle="Scoped to your team retainers"
          tone="lavender"
          icon={<IconClients className="w-[18px] h-[18px]" />}
          onClick={() => setActiveTab('clients')}
        />
        <KpiCard
          title="Overall Task Progress"
          value={`${summary.taskPct}%`}
          subtitle="Completed across team projects"
          tone="green"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Active Meetings"
          value={meetings.filter((m) => m.status !== 'Cancelled' && scope.authorizedClientIds.has(m.clientId)).length}
          subtitle="Client syncs on calendar"
          tone="beige"
          icon={<IconMeetings className="w-[18px] h-[18px]" />}
        />
      </section>

      {/* Tabs & Controls */}
      <section
        aria-label="Projects and clients controls"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div role="tablist" aria-label="Projects and Clients tabs" className="flex items-center gap-1.5">
            {[
              { id: 'projects', label: 'Projects', count: enrichedProjects.length },
              { id: 'clients', label: 'Clients', count: enrichedClients.length },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={[
                    'inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border px-4 text-[12px] font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-[#292929] bg-[#292929] text-white'
                      : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
                  ].join(' ')}
                >
                  <span>{tab.label}</span>
                  <span
                    className={[
                      'inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold',
                      active ? 'bg-[#F5D66F] text-[#292929]' : 'bg-[#E4E1E0] text-[#292929]',
                    ].join(' ')}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-[230px] min-w-[170px]">
              <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'projects' ? 'Search projects...' : 'Search clients...'}
                aria-label="Search projects or clients"
                className="h-[36px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>

            {activeTab === 'projects' && (
              <>
                <select
                  aria-label="Filter by project status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="Planning">Planning</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>

                <div
                  role="group"
                  aria-label="Project layout toggle"
                  className="inline-flex h-[36px] items-center rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'cards'}
                    onClick={() => setViewMode('cards')}
                    className={[
                      'inline-flex h-[30px] items-center gap-1 rounded-[20px] px-3 text-[12px] font-medium cursor-pointer',
                      viewMode === 'cards' ? 'bg-[#292929] text-white' : 'text-[#52524E]',
                    ].join(' ')}
                  >
                    <IconGrid className="w-[14px] h-[14px]" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'list'}
                    onClick={() => setViewMode('list')}
                    className={[
                      'inline-flex h-[30px] items-center gap-1 rounded-[20px] px-3 text-[12px] font-medium cursor-pointer',
                      viewMode === 'list' ? 'bg-[#292929] text-white' : 'text-[#52524E]',
                    ].join(' ')}
                  >
                    <IconList className="w-[14px] h-[14px]" />
                    <span>List</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Projects Tab */}
      {activeTab === 'projects' && (
        filteredProjects.length === 0 ? (
          <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
            <p className="text-[14px] font-semibold text-[#292929]">No matching projects</p>
            <p className="mt-1 text-[12px] text-[#666662]">
              Adjust your search or status filter to view assigned team projects.
            </p>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[16px]">
            {filteredProjects.map((prj) => (
              <article
                key={prj.id}
                className="flex flex-col justify-between rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-3 hover:border-[#292929]/50 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-[#6E6E6B]">{prj.id}</span>
                      <h3 className="text-[15px] font-semibold text-[#292929] leading-snug">
                        {prj.name}
                      </h3>
                      <p className="text-[12px] text-[#666662]">
                        {prj.clientName} · {prj.teamName}
                      </p>
                    </div>
                    <StatusBadge label={prj.status} />
                  </div>

                  <ProgressBar value={prj.progress} label={`${prj.name} progress`} />

                  <div className="grid grid-cols-3 gap-2 rounded-[12px] border border-[#E4E1E0]/80 bg-[#F8F8F6] px-3 py-2 text-[11px]">
                    <div>
                      <span className="text-[#6E6E6B]">Total Tasks</span>
                      <p className="font-semibold text-[#292929]">{prj.totalTasks}</p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6B]">Completed</span>
                      <p className="font-semibold text-[#1F4A2E]">{prj.completedTasks}</p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6B]">Pending</span>
                      <p className="font-semibold text-[#292929]">{prj.pendingTasks}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0]/80 pt-3 text-[11px]">
                  <span className="text-[#666662]">
                    {formatShortDate(prj.startDate)} – {formatShortDate(prj.deadline)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(prj.id)}
                    className="inline-flex h-[32px] items-center gap-1.5 rounded-[24px] bg-[#292929] px-3.5 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                  >
                    <IconTasks className="w-[13px] h-[13px] text-[#F5D66F]" />
                    <span>View Project</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
                  <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Project</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Client & Team</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Schedule</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Tasks</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Progress</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75 text-[12px]">
                {filteredProjects.map((prj) => (
                  <tr key={prj.id} className="hover:bg-[#F8F8F6]/75">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#292929]">{prj.name}</p>
                      <p className="text-[11px] text-[#666662]">{prj.id}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#292929]">{prj.clientName}</p>
                      <p className="text-[11px] text-[#666662]">{prj.teamName}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[11px] text-[#52524E]">
                      {formatShortDate(prj.startDate)} – {formatShortDate(prj.deadline)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-semibold text-[#292929]">{prj.completedTasks}/{prj.totalTasks}</span>{' '}
                      <span className="text-[#666662]">({prj.pendingTasks} pending)</span>
                    </td>
                    <td className="py-3 px-3 w-[150px]">
                      <ProgressBar value={prj.progress} showLabel={false} />
                      <span className="text-[10px] font-semibold text-[#292929]">{prj.progress}%</span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge label={prj.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedProjectId(prj.id)}
                        className="h-[30px] rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        View Project
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* Clients Tab */}
      {activeTab === 'clients' && (
        filteredClients.length === 0 ? (
          <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
            <p className="text-[14px] font-semibold text-[#292929]">No authorized clients match</p>
            <p className="mt-1 text-[12px] text-[#666662]">
              Only clients assigned to your team are visible in this portal.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[16px]">
            {filteredClients.map((cli) => (
              <article
                key={cli.id}
                className="rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <EmployeeAvatar name={cli.companyName} initials={cli.initials} size="md" />
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold text-[#292929]">
                        {cli.companyName}
                      </h3>
                      <p className="truncate text-[12px] text-[#666662]">
                        {cli.industry} · Team: {cli.assignedTeamName}
                      </p>
                    </div>
                  </div>
                  <StatusBadge label={cli.status} />
                </div>

                <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[12px] space-y-1">
                  <p className="font-medium text-[#292929]">
                    Primary Contact: {cli.primaryContact}
                  </p>
                  <p className="text-[11px] text-[#52524E]">
                    {cli.email} · {cli.phone}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                  <div className="rounded-[12px] border border-[#E4E1E0] p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#6E6E6B]">
                      Associated Projects ({cli.projects.length})
                    </p>
                    {cli.projects.map((p) => (
                      <p key={p.id} className="truncate font-medium text-[#292929]">
                        • {p.name} ({p.progress}%)
                      </p>
                    ))}
                  </div>

                  <div className="rounded-[12px] border border-[#E4E1E0] p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#6E6E6B]">
                      Upcoming Meetings ({cli.upcomingMeetings.length})
                    </p>
                    {cli.upcomingMeetings.length > 0 ? (
                      cli.upcomingMeetings.slice(0, 2).map((m) => (
                        <p key={m.id} className="truncate text-[11px] text-[#292929]">
                          • {m.title} ({formatMeetingDateShort(m.date)} · {formatTime12h(m.startTime)})
                        </p>
                      ))
                    ) : (
                      <p className="text-[11px] text-[#666662]">No upcoming meetings.</p>
                    )}
                  </div>
                </div>

                {cli.feedbackItems.length > 0 && (
                  <div className="rounded-[12px] border border-[#E4E1E0] bg-[#E7DDC5]/35 px-3 py-2 text-[11px]">
                    <span className="font-semibold text-[#292929]">Latest Feedback: </span>
                    <span className="text-[#52524E]">{cli.feedbackItems[0].summary}</span>
                  </div>
                )}

                <div className="flex justify-end border-t border-[#E4E1E0]/80 pt-3">
                  <button
                    type="button"
                    onClick={() => setSelectedClientId(cli.id)}
                    className="h-[34px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                  >
                    View Client Profile
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* Project Details Drawer */}
      <ProjectDetailsDrawer
        project={selectedProject}
        client={
          selectedProject
            ? scope.authorizedClients.find((c) => c.id === selectedProject.clientId) || null
            : null
        }
        teamMembers={scope.teamEmployees}
        projectTasks={selectedProject?.tasks || []}
        updates={
          selectedProject
            ? [
                ...(projectUpdatesMap[selectedProject.id] || []),
                ...(selectedProject.tasks || [])
                  .flatMap((t) => t.timeline || [])
                  .slice(0, 5),
              ]
            : []
        }
        onClose={() => setSelectedProjectId(null)}
        onOpenTeamTask={onOpenTeamTask}
        onAddProjectUpdate={handleAddProjectUpdate}
      />

      {/* Reused Client Profile Drawer (Invoices & Edit hidden for Team Lead) */}
      <ClientProfileDrawer
        client={selectedClient}
        teams={scope.ledTeams}
        employees={scope.teamEmployees}
        tasks={scope.scopedTasks}
        canManage={false}
        hideFinancials
        onClose={() => setSelectedClientId(null)}
        onOpenTaskDetails={onOpenTeamTask}
      />
    </div>
  );
}
