import { useEffect, useMemo, useState } from 'react';
import {
  filterWorkRequestsForClient,
  isPendingWorkRequest,
} from '../utils/workRequestUtils';
import DashboardPanel from '../components/dashboard/DashboardPanel';
import KpiCard from '../components/dashboard/KpiCard';
import ProgressBar from '../components/dashboard/ProgressBar';
import StatusBadge from '../components/dashboard/StatusBadge';
import EmployeeAvatar from '../components/employees/EmployeeAvatar';
import {
  IconArrowRight,
  IconCheckCircle,
  IconClose,
  IconFolder,
  IconGrowthAnalytics,
  IconInvoices,
  IconMeetings,
  IconReviews,
  IconTasks,
} from '../components/icons/NavIcons';
import { formatCurrencyAmount } from '../data/invoicesFinanceData';
import { fetchGrowthAnalytics } from '../services/growthAnalyticsService';
import {
  formatMeetingDateShort,
  formatTime12h,
  getDashboardUpcomingMeetings,
  MEETING_TYPE_META,
} from '../data/meetingsData';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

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
 * Portal 05 — Client Dashboard (Task 5.1).
 * Clean, approachable client overview strictly isolated to the authenticated client's
 * projects, internally-approved deliverables, issued invoices, growth metrics, and meetings.
 */
export default function ClientDashboard({
  user,
  clients = [],
  teams = [],
  employees = [],
  tasks = [],
  workRequests = [],
  invoices = [],
  meetings = [],
  searchQuery = '',
  onClearSearch,
  onNavigate,
  apiToken = '',
}) {
  const clientId = user?.clientId || '';
  const clientRecord = useMemo(
    () =>
      clients.find((c) => c.id === clientId) || {
        id: clientId,
        companyName: user?.companyName || user?.name || 'Client Workspace',
        assignedTeamId: user?.teamId || 'team-1',
      },
    [clients, clientId, user],
  );

  const firstName = (user?.name || 'Nikhil').split(' ')[0];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const [selectedProjectModal, setSelectedProjectModal] = useState(null);
  const [liveGrowth, setLiveGrowth] = useState(null);
  const [growthError, setGrowthError] = useState('');
  useEffect(() => {
    if (!apiToken) return undefined;
    let cancelled = false;
    setGrowthError('');
    fetchGrowthAnalytics(apiToken).then((analytics) => {
      if (!cancelled) setLiveGrowth(analytics);
    }).catch((err) => {
      if (!cancelled) {
        setLiveGrowth(null);
        setGrowthError(err.message || 'Unable to load client growth summary.');
      }
    });
    return () => { cancelled = true; };
  }, [apiToken]);

  const clientTasks = useMemo(
    () => tasks.filter((t) => t.clientId === clientId),
    [tasks, clientId],
  );

  const clientProjects = useMemo(() => {
    const projectMap = new Map();
    clientTasks.forEach((task) => {
      if (task.projectId && task.projectName && !projectMap.has(task.projectId)) {
        projectMap.set(task.projectId, { id: task.projectId, name: task.projectName, clientId, status: 'In Progress', progress: 0 });
      }
    });
    const base = [...projectMap.values()];
    return base.map((p) => {
      const pTasks = clientTasks.filter((t) => t.projectId === p.id);
      const completed = pTasks.filter((t) => t.status === 'Completed').length;
      const progress =
        pTasks.length > 0 ? Math.round((completed / pTasks.length) * 100) : p.progress;
      return {
        ...p,
        totalTasks: pTasks.length,
        completedTasks: completed,
        progress,
        tasks: pTasks,
      };
    });
  }, [clientId, clientTasks]);

  const deliverablesAwaitingApproval = useMemo(
    () =>
      clientTasks.filter(
        (t) => t.clientApprovalRequired && t.status === 'Client Review',
      ),
    [clientTasks],
  );

  const kpis = useMemo(() => {
    const activeProjects = clientProjects.filter((p) => p.status !== 'Completed').length;
    const ongoingTasks = clientTasks.filter((t) => t.status !== 'Completed').length;
    const pendingApprovals = deliverablesAwaitingApproval.length;
    const completedTasks = clientTasks.filter((t) => t.status === 'Completed').length;
    const myRequests = filterWorkRequestsForClient(workRequests, clientId);
    const pendingWorkRequests = myRequests.filter((r) => isPendingWorkRequest(r)).length;
    return { activeProjects, ongoingTasks, pendingApprovals, completedTasks, pendingWorkRequests };
  }, [clientProjects, clientTasks, deliverablesAwaitingApproval, workRequests, clientId]);

  const assignedTeam = useMemo(
    () => teams.find((t) => t.id === clientRecord.assignedTeamId) || null,
    [teams, clientRecord.assignedTeamId],
  );

  const teamLead = useMemo(
    () =>
      assignedTeam
        ? employees.find((e) => e.id === assignedTeam.teamLeadId) || null
        : null,
    [assignedTeam, employees],
  );

  const clientInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) =>
          inv.clientId === clientId &&
          inv.status !== 'Draft' &&
          inv.status !== 'Cancelled',
      ),
    [invoices, clientId],
  );

  const invoiceSummary = useMemo(() => {
    const totalInvoiced = clientInvoices.reduce((s, inv) => s + (inv.totalAmount || 0), 0);
    const totalPaid = clientInvoices.reduce((s, inv) => s + (inv.amountPaid || 0), 0);
    const outstanding = Math.max(0, totalInvoiced - totalPaid);
    const overdueCount = clientInvoices.filter((inv) => inv.status === 'Overdue').length;
    return {
      count: clientInvoices.length,
      outstanding,
      overdueCount,
      currency: clientInvoices[0]?.currency || 'INR',
    };
  }, [clientInvoices]);

  const growthSummary = liveGrowth
    ? { metricLabel: 'Task Completion', deltaLabel: `${liveGrowth.summary?.taskCompletionRate || 0}%`, afterValue: `${liveGrowth.summary?.completedTasks || 0} / ${liveGrowth.summary?.totalTasks || 0} tasks`, isLive: true }
    : growthError
      ? { error: growthError }
      : null;

  const clientMeetings = useMemo(() => {
    const scoped = meetings.filter(
      (m) => m.clientId === clientId && m.status !== 'Cancelled',
    );
    const upcoming = getDashboardUpcomingMeetings(scoped, 3);
    if (!normalizedQuery) return upcoming;
    return upcoming.filter((m) => m.title.toLowerCase().includes(normalizedQuery));
  }, [meetings, clientId, normalizedQuery]);

  const recentUpdates = useMemo(() => {
    const entries = clientTasks.flatMap((t) =>
      (t.timeline || [])
        .filter((ev) => !ev.text.toLowerCase().includes('internal review'))
        .map((ev) => ({
          id: `${t.id}-${ev.id}`,
          taskId: t.id,
          title: t.title,
          text: ev.text,
          timestamp: ev.timestamp,
        })),
    );
    return entries.slice(-4).reverse();
  }, [clientTasks]);

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* 1. Greeting */}
      <section
        aria-label="Client dashboard greeting"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
              {getTimeGreeting()}, {firstName}
            </h2>
            <span className="inline-flex items-center rounded-full bg-[#F5D66F]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#292929]">
              {clientRecord.companyName}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#666662]">
            Track your active projects, deliverables awaiting review, invoices, and campaign growth.
          </p>
        </div>

      </section>

      {normalizedQuery && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-2.5">
          <p className="text-[12px] text-[#52524E]">
            Filtering dashboard by{' '}
            <span className="font-semibold text-[#292929]">
              &ldquo;{searchQuery.trim()}&rdquo;
            </span>
          </p>
          <button
            type="button"
            onClick={onClearSearch}
            className="text-[12px] font-medium text-[#292929] underline underline-offset-2 cursor-pointer"
          >
            Reset filter
          </button>
        </div>
      )}

      {/* 2. KPI Summary Cards */}
      <section
        aria-label="Client summary KPIs"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-5 gap-[16px]"
      >
        <KpiCard
          title="Active Projects"
          value={kpis.activeProjects}
          subtitle={`${clientProjects.length} total retainers`}
          tone="blue"
          icon={<IconFolder className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Ongoing Tasks"
          value={kpis.ongoingTasks}
          subtitle="In delivery across your team"
          tone="lavender"
          icon={<IconTasks className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Pending Approvals"
          value={kpis.pendingApprovals}
          subtitle="Deliverables awaiting sign-off"
          tone="yellow"
          icon={<IconReviews className="w-[18px] h-[18px]" />}
          onClick={() => onNavigate('reviews-notes')}
        />
        <KpiCard
          title="Completed Tasks"
          value={kpis.completedTasks}
          subtitle="Approved & delivered"
          tone="green"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          onClick={() => onNavigate('reviews-notes')}
        />
        <KpiCard
          title="Pending Work Requests"
          value={kpis.pendingWorkRequests}
          subtitle="Awaiting admin approval"
          tone="beige"
          icon={<IconTasks className="w-[18px] h-[18px]" />}
          onClick={() => onNavigate('work-requests')}
        />
      </section>

      {/* 3. Project Progress + Deliverables Awaiting Approval */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px]">
        <div className="lg:col-span-7 min-w-0">
          <DashboardPanel
            title="Project Progress & Deadlines"
            subtitle="Click any project for contextual deliverables and milestones"
          >
            <div className="space-y-3">
              {clientProjects.map((prj) => (
                <div
                  key={prj.id}
                  className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-[#6E6E6B]">{prj.id}</span>
                        <StatusBadge label={prj.status} />
                      </div>
                      <p className="mt-1 text-[14px] font-semibold text-[#292929]">
                        {prj.name}
                      </p>
                      <p className="text-[11px] text-[#666662]">
                        {prj.completedTasks}/{prj.totalTasks} tasks completed · Deadline{' '}
                        {formatShortDate(prj.deadline)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProjectModal(prj)}
                      className="h-[30px] shrink-0 rounded-[20px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>
                  <ProgressBar value={prj.progress} label={`${prj.name} progress`} />
                </div>
              ))}
            </div>
          </DashboardPanel>
        </div>

        <div className="lg:col-span-5 min-w-0">
          <DashboardPanel
            title="Deliverables Awaiting Approval"
            subtitle="Ready for your review in Reviews & Notes"
            action={
              <button
                type="button"
                onClick={() => onNavigate('reviews-notes')}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <span>Review All</span>
                <IconArrowRight className="w-[13px] h-[13px]" />
              </button>
            }
          >
            {deliverablesAwaitingApproval.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-[#666662]">
                All submitted deliverables have been reviewed.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {deliverablesAwaitingApproval.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-[12px] border border-[#E7C658] bg-[#F5D66F]/20 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#6E6E6B]">{task.id}</span>
                      <StatusBadge label={task.status} />
                    </div>
                    <p className="text-[13px] font-semibold text-[#292929]">{task.title}</p>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#52524E]">
                      <span>{task.projectName}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('reviews-notes')}
                        className="h-[28px] rounded-[20px] bg-[#292929] px-3 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                      >
                        Review Deliverable
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Assigned Team Card */}
            {assignedTeam && (
              <div className="mt-4 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <EmployeeAvatar
                    name={teamLead?.fullName || 'Team Lead'}
                    initials={teamLead?.initials || 'TL'}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#6E6E6B]">Assigned Team</p>
                    <p className="truncate text-[13px] font-semibold text-[#292929]">
                      {assignedTeam.name} · Lead: {teamLead?.fullName || 'Unassigned'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </DashboardPanel>
        </div>
      </div>

      {/* 4. Invoices Summary, Business Growth, Recent Updates & Upcoming Meetings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px]">
        <div className="lg:col-span-4 min-w-0">
          <DashboardPanel
            title="Invoices & Growth"
            subtitle="Billing summary and latest campaign KPI"
          >
            <div className="space-y-3 text-[12px]">
              <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#292929]">
                    <IconInvoices className="w-[14px] h-[14px]" />
                    Outstanding Balance
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('invoices')}
                    className="text-[11px] font-medium text-[#292929] underline cursor-pointer"
                  >
                    View Invoices
                  </button>
                </div>
                <p className="text-[20px] font-bold text-[#292929]">
                  {formatCurrencyAmount(invoiceSummary.outstanding, invoiceSummary.currency)}
                </p>
                <p className="text-[11px] text-[#666662]">
                  {invoiceSummary.count} issued invoices · {invoiceSummary.overdueCount} overdue
                </p>
              </div>

              {growthSummary && (
                <div className="rounded-[12px] border border-[#C3DEC9] bg-[#D7E8DC]/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F4A2E]">
                      <IconGrowthAnalytics className="w-[14px] h-[14px]" />
                      {growthSummary.metricLabel}
                    </span>
                    <StatusBadge label={growthSummary.deltaLabel} variant="Approved" />
                  </div>
                  <p className="text-[12px] text-[#292929]">
                    {growthSummary.beforeValue} →{' '}
                    <strong className="text-[#1F4A2E]">{growthSummary.afterValue}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('growth')}
                    className="text-[11px] font-medium text-[#1F4A2E] underline cursor-pointer"
                  >
                    Open Growth Analytics
                  </button>
                </div>
              )}
            </div>
          </DashboardPanel>
        </div>

        <div className="lg:col-span-4 min-w-0">
          <DashboardPanel title="Recent Work Updates" subtitle="Latest milestone progress">
            {recentUpdates.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-[#666662]">
                No recent project updates yet.
              </p>
            ) : (
              <ol className="space-y-2.5 text-[12px]">
                {recentUpdates.map((upd) => (
                  <li key={upd.id} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#292929]"
                    />
                    <div className="min-w-0">
                      <p className="text-[#292929] leading-snug">{upd.text}</p>
                      <p className="text-[10px] text-[#8A8A85]">
                        {upd.taskId} · {upd.timestamp}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </DashboardPanel>
        </div>

        <div className="lg:col-span-4 min-w-0">
          <DashboardPanel
            title="Upcoming Meetings"
            subtitle="Scheduled review calls"
            action={
              <button
                type="button"
                onClick={() => onNavigate('meetings')}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <span>Meetings</span>
                <IconArrowRight className="w-[13px] h-[13px]" />
              </button>
            }
          >
            {clientMeetings.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-[#666662]">
                No upcoming meetings scheduled.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {clientMeetings.map((mtg) => {
                  const typeMeta = MEETING_TYPE_META[mtg.type] || MEETING_TYPE_META.Client;
                  return (
                    <li key={mtg.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate('meetings')}
                        className="flex w-full items-start justify-between gap-2 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3 text-left hover:border-[#292929] cursor-pointer"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <IconMeetings className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#292929]" />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#292929]">
                              {mtg.title}
                            </p>
                            <p className="text-[11px] text-[#666662]">
                              {formatMeetingDateShort(mtg.date)} · {formatTime12h(mtg.startTime)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${typeMeta.pillClass}`}
                        >
                          {mtg.type}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </DashboardPanel>
        </div>
      </div>

      {/* Contextual Project Details Modal */}
      {selectedProjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Project details for ${selectedProjectModal.name}`}
        >
          <div
            onClick={() => setSelectedProjectModal(null)}
            className="fixed inset-0 bg-[#292929]/40"
          />
          <div className="relative z-10 w-full max-w-[520px] rounded-[20px] border border-[#E4E1E0] bg-white overflow-hidden">
            <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4">
              <div>
                <span className="text-[11px] font-semibold text-[#6E6E6B]">
                  {selectedProjectModal.id}
                </span>
                <h3 className="text-[17px] font-semibold text-[#292929]">
                  {selectedProjectModal.name}
                </h3>
                <p className="text-[12px] text-[#666662]">
                  Team: {selectedProjectModal.teamName} · Deadline{' '}
                  {formatShortDate(selectedProjectModal.deadline)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProjectModal(null)}
                aria-label="Close project modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] cursor-pointer"
              >
                <IconClose className="w-[15px] h-[15px]" />
              </button>
            </header>
            <div className="max-h-[65vh] overflow-y-auto p-5 space-y-3 text-[12px]">
              <ProgressBar
                value={selectedProjectModal.progress}
                label={`${selectedProjectModal.name} progress`}
              />
              <h4 className="text-[13px] font-semibold text-[#292929]">
                Project Deliverables ({selectedProjectModal.tasks.length})
              </h4>
              <ul className="space-y-2">
                {selectedProjectModal.tasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#292929]">{t.title}</p>
                      <p className="text-[11px] text-[#666662]">
                        {t.id} · Due {formatShortDate(t.dueDate)}
                      </p>
                    </div>
                    <StatusBadge label={t.status} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
