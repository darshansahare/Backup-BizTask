import { useEffect, useMemo, useState } from 'react';
import AddMetricDrawer from '../components/growth/AddMetricDrawer';
import BusinessGrowthView from '../components/growth/BusinessGrowthView';
import ClientGrowthView from '../components/growth/ClientGrowthView';
import { IconClose, IconPlus } from '../components/icons/NavIcons';
import { CLIENT_PROJECTS_MOCK } from '../data/clientManagementData';
import { INITIAL_TEAMS } from '../data/teamManagementData';
import {
  getGrowthAnalyticsPermissions,
  GROWTH_DATE_RANGES,
  GROWTH_REFERENCE_TODAY,
} from '../data/growthAnalyticsData';
import { fetchGrowthAnalytics } from '../services/growthAnalyticsService';

function formatTimestampNow() {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date());
}

/**
 * Shared Growth Analytics Module (Task 1.13).
 * Business Growth selected by default for internal portals; reusable for Admin, Team Lead,
 * and Client portals with scoped presentation permissions.
 */
export default function GrowthAnalyticsPage({
  role,
  authenticatedClientId = null,
  leadTeamIds = [],
  invoices,
  clients,
  leads,
  tasks,
  apiToken = '',
  clientMetrics,
  currentUser,
  onClientMetricsChange,
}) {
  const permissions = useMemo(
    () => getGrowthAnalyticsPermissions(role, authenticatedClientId, leadTeamIds),
    [role, authenticatedClientId, leadTeamIds],
  );

  const [activeTab, setActiveTab] = useState(() =>
    permissions.canViewBusinessGrowth ? 'business' : 'client',
  );
  const [rangeId, setRangeId] = useState('month'); // 'month' | 'quarter' | 'year' | 'custom'
  const [customStart, setCustomStart] = useState('2026-11-18');
  const [customEnd, setCustomEnd] = useState(GROWTH_REFERENCE_TODAY);

  const [drawerState, setDrawerState] = useState({ isOpen: false, editingMetric: null });
  const [notice, setNotice] = useState(null);
  const [liveAnalytics, setLiveAnalytics] = useState(null);
  const [analyticsError, setAnalyticsError] = useState('');

  useEffect(() => {
    if (!apiToken || !permissions.canViewBusinessGrowth) {
      setLiveAnalytics(null);
      setAnalyticsError('');
      return undefined;
    }
    let cancelled = false;
    setAnalyticsError('');
    fetchGrowthAnalytics(apiToken).then((data) => {
      if (!cancelled) setLiveAnalytics(data);
    }).catch((error) => {
      if (cancelled) return;
      setLiveAnalytics(null);
      setAnalyticsError(error.message || 'Could not load Growth Analytics from Neon.');
    });
    return () => { cancelled = true; };
  }, [apiToken, permissions.canViewBusinessGrowth]);

  const businessData = useMemo(() => liveAnalytics || {
    clients,
    invoices,
    leads,
    tasks,
    projects: CLIENT_PROJECTS_MOCK.map((project) => {
      const projectTasks = tasks.filter((task) => task.projectId === project.id || task.projectName === project.name);
      return {
        ...project,
        projectName: project.name,
        clientName: clients.find((client) => client.id === project.clientId)?.companyName || '',
        taskCount: projectTasks.length,
        completedTasks: projectTasks.filter((task) => task.status === 'Completed').length,
        billedRevenue: invoices.filter((invoice) => invoice.projectId === project.id).reduce((sum, invoice) => sum + (Number(invoice.totalAmount) || 0), 0),
      };
    }),
    teams: INITIAL_TEAMS.map((team) => {
      const teamTasks = tasks.filter((task) => task.teamId === team.id);
      const completedTasks = teamTasks.filter((task) => task.status === 'Completed').length;
      return { ...team, taskCount: teamTasks.length, completedTasks, completionRate: teamTasks.length ? Math.round(completedTasks * 1000 / teamTasks.length) / 10 : 0, overdueTasks: teamTasks.filter((task) => task.status !== 'Completed' && task.dueDate < GROWTH_REFERENCE_TODAY).length };
    }),
  }, [liveAnalytics, clients, invoices, leads, tasks]);

  const scopedClients = useMemo(() => {
    if (permissions.isClientPortal) {
      return clients.filter((c) => c.id === permissions.scopedClientId);
    }
    if (permissions.isTeamLead && permissions.scopedTeamIds?.length > 0) {
      return clients.filter((c) => permissions.scopedTeamIds.includes(c.assignedTeamId));
    }
    return clients;
  }, [clients, permissions]);

  const scopedMetrics = useMemo(() => {
    const allowedIds = new Set(scopedClients.map((c) => c.id));
    return clientMetrics.filter((m) => allowedIds.has(m.clientId));
  }, [clientMetrics, scopedClients]);

  const handleSaveMetric = (payload) => {
    const nowLabel = formatTimestampNow();
    const editor = currentUser?.name || 'Aarav Mehta';
    const editing = drawerState.editingMetric;

    if (editing) {
      onClientMetricsChange((prev) =>
        prev.map((m) =>
          m.id === editing.id
            ? {
              ...m,
              ...payload,
              changeHistory: [
                ...(m.changeHistory || []),
                {
                  timestamp: nowLabel,
                  editor,
                  summary: `Updated values (${editing.baselineValue} -> ${payload.baselineValue} baseline; ${editing.currentValue} -> ${payload.currentValue} current).`,
                },
              ],
            }
            : m,
        ),
      );
      setNotice(`Updated metric "${payload.metricName}" and appended change history.`);
    } else {
      const nextNum =
        clientMetrics.reduce((max, entry) => {
          const n = Number(String(entry.id).replace('GRM-', ''));
          return Number.isFinite(n) ? Math.max(max, n) : max;
        }, 105) + 1;

      const newMetric = {
        id: `GRM-${nextNum}`,
        ...payload,
        changeHistory: [
          {
            timestamp: nowLabel,
            editor,
            summary: `Created manual metric (${payload.baselineValue} -> ${payload.currentValue} ${payload.unit}).`,
          },
        ],
      };
      onClientMetricsChange((prev) => [newMetric, ...prev]);
      setActiveTab('client');
      setNotice(`Recorded "${newMetric.metricName}" for ${newMetric.clientName}.`);
    }

    setDrawerState({ isOpen: false, editingMetric: null });
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header & Primary Action */}
      <section
        aria-label="Growth Analytics header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            Growth Analytics
          </h2>
          <p className="mt-1 text-[12px] text-[#666662]">
            Shared operational growth KPIs, collection trends, and before-and-after client metrics.
          </p>
        </div>

        {permissions.canAddMetrics && (
          <button
            type="button"
            onClick={() => setDrawerState({ isOpen: true, editingMetric: null })}
            className="inline-flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <IconPlus className="w-[15px] h-[15px] text-[#F5D66F]" />
            <span>Add Metrics</span>
          </button>
        )}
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
            className="text-[#1F4A2E] hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {permissions.canViewBusinessGrowth && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E4E1E0] bg-white px-4 py-2.5 text-[11px]" aria-live="polite">
          <span className="font-medium text-[#52524E]">Analytics source: <strong className="text-[#292929]">{liveAnalytics ? 'Neon PostgreSQL' : 'Local sample data'}</strong></span>
          {analyticsError && <span role="status" className="text-[#8E2A2A]">{analyticsError} Sample data remains available.</span>}
        </div>
      )}

      {/* Tabs + Date Range Filter Bar */}
      <section
        aria-label="Growth Analytics tabs and date range"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div role="tablist" aria-label="Growth analytics tabs" className="flex flex-wrap gap-1.5">
            {permissions.canViewBusinessGrowth && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'business'}
                onClick={() => setActiveTab('business')}
                className={[
                  'h-[36px] rounded-[24px] border px-4 text-[12px] font-medium transition-colors cursor-pointer',
                  activeTab === 'business'
                    ? 'border-[#292929] bg-[#292929] text-white'
                    : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
                ].join(' ')}
              >
                Business Growth
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'client'}
              onClick={() => setActiveTab('client')}
              className={[
                'h-[36px] rounded-[24px] border px-4 text-[12px] font-medium transition-colors cursor-pointer',
                activeTab === 'client'
                  ? 'border-[#292929] bg-[#292929] text-white'
                  : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
              ].join(' ')}
            >
              Client Growth
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Date range filter"
              className="flex flex-wrap items-center gap-1 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] p-1"
            >
              {GROWTH_DATE_RANGES.map((opt) => {
                const active = rangeId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRangeId(opt.id)}
                    aria-pressed={active}
                    className={[
                      'h-[28px] rounded-[20px] px-3 text-[11px] font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#292929] text-white'
                        : 'text-[#52524E] hover:text-[#292929]',
                    ].join(' ')}
                  >
                    {opt.id === 'month'
                      ? 'Month'
                      : opt.id === 'quarter'
                        ? 'Quarter'
                        : opt.id === 'year'
                          ? 'Year'
                          : 'Custom'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {rangeId === 'custom' && (
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E4E1E0] pt-3 text-[12px]">
            <span className="font-medium text-[#52524E]">Custom Period:</span>
            <input
              type="date"
              aria-label="Custom range start date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-[34px] rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[12px]"
            />
            <span className="text-[#6E6E6B]">to</span>
            <input
              type="date"
              aria-label="Custom range end date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-[34px] rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[12px]"
            />
          </div>
        )}
      </section>

      {/* Active Tab Content */}
      {activeTab === 'business' && permissions.canViewBusinessGrowth ? (
        <BusinessGrowthView
          invoices={businessData.invoices}
          clients={businessData.clients}
          leads={businessData.leads}
          tasks={businessData.tasks}
          projects={businessData.projects}
          teams={businessData.teams}
          rangeId={rangeId}
          customStart={customStart}
          customEnd={customEnd}
        />
      ) : (
        <ClientGrowthView
          clients={scopedClients}
          metrics={scopedMetrics}
          permissions={permissions}
          onEditMetric={(metric) =>
            setDrawerState({ isOpen: true, editingMetric: metric })
          }
        />
      )}

      {/* Add / Edit Metrics Drawer */}
      <AddMetricDrawer
        isOpen={drawerState.isOpen}
        editingMetric={drawerState.editingMetric}
        clients={scopedClients}
        onClose={() => setDrawerState({ isOpen: false, editingMetric: null })}
        onSubmit={handleSaveMetric}
      />
    </div>
  );
}
