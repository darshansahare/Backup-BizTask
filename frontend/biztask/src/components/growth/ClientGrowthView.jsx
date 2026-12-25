import { useMemo, useState } from 'react';
import {
  calculateGrowthMetrics,
  formatMetricValue,
} from '../../data/growthAnalyticsData';
import ClientGrowthChart from '../clients/ClientGrowthChart';
import { IconEdit, IconSearch } from '../icons/NavIcons';

/**
 * Client Growth tab: searchable client selection, project & metric selectors,
 * before-and-after comparison summary + chart, and historical metric records table.
 */
export default function ClientGrowthView({
  clients,
  metrics,
  projects = [],
  permissions,
  onEditMetric,
}) {
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState(
    () => permissions.scopedClientId || clients[0]?.id || '',
  );
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [selectedMetricId, setSelectedMetricId] = useState('');
  const [historyOpenId, setHistoryOpenId] = useState(null);

  const visibleClients = useMemo(() => {
    const base = permissions.isClientPortal
      ? clients.filter((c) => c.id === permissions.scopedClientId)
      : clients;
    const q = clientSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q),
    );
  }, [clients, clientSearch, permissions.isClientPortal, permissions.scopedClientId]);

  const activeClientId = useMemo(() => {
    if (permissions.isClientPortal) return permissions.scopedClientId;
    if (visibleClients.some((c) => c.id === selectedClientId)) return selectedClientId;
    return visibleClients[0]?.id || '';
  }, [permissions.isClientPortal, permissions.scopedClientId, visibleClients, selectedClientId]);

  const clientProjects = useMemo(
    () => projects.filter((p) => p.clientId === activeClientId),
    [projects, activeClientId],
  );

  const clientMetrics = useMemo(() => {
    return metrics.filter((m) => {
      if (m.clientId !== activeClientId) return false;
      if (selectedProjectId !== 'all' && m.projectId !== selectedProjectId) return false;
      return true;
    });
  }, [metrics, activeClientId, selectedProjectId]);

  const activeMetric = useMemo(() => {
    if (clientMetrics.length === 0) return null;
    return clientMetrics.find((m) => m.id === selectedMetricId) || clientMetrics[0];
  }, [clientMetrics, selectedMetricId]);

  const activeCalc = useMemo(() => {
    if (!activeMetric) return null;
    return calculateGrowthMetrics({
      baselineValue: activeMetric.baselineValue,
      currentValue: activeMetric.currentValue,
      unit: activeMetric.unit,
    });
  }, [activeMetric]);

  const chartSeries = useMemo(() => {
    if (!activeMetric) return [];
    const base = Number(activeMetric.baselineValue) || 0;
    const curr = Number(activeMetric.currentValue) || 0;
    return [
      {
        label: activeMetric.metricName.slice(0, 18),
        before: base,
        after: curr,
      },
    ];
  }, [activeMetric]);

  return (
    <div className="space-y-4">
      {/* Client, Project & Metric Selector Bar */}
      <section
        aria-label="Client growth filters"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {!permissions.isClientPortal && (
            <div className="relative">
              <label htmlFor="cg-client-search" className="block text-[11px] font-medium text-[#666662] mb-1">
                Search Client
              </label>
              <div className="relative">
                <IconSearch className="w-[14px] h-[14px] text-[#6E6E6B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="cg-client-search"
                  type="search"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Filter client list..."
                  className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] pl-8 pr-3 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="cg-client-select" className="block text-[11px] font-medium text-[#666662] mb-1">
              Selected Client
            </label>
            <select
              id="cg-client-select"
              disabled={permissions.isClientPortal}
              value={activeClientId}
              onChange={(e) => {
                setSelectedClientId(e.target.value);
                setSelectedProjectId('all');
                setSelectedMetricId('');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-70"
            >
              {visibleClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cg-project-select" className="block text-[11px] font-medium text-[#666662] mb-1">
              Associated Project
            </label>
            <select
              id="cg-project-select"
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                setSelectedMetricId('');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929]"
            >
              <option value="all">All Client Projects ({clientProjects.length})</option>
              {clientProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cg-metric-select" className="block text-[11px] font-medium text-[#666662] mb-1">
              Selected Metric
            </label>
            <select
              id="cg-metric-select"
              value={activeMetric?.id || ''}
              onChange={(e) => setSelectedMetricId(e.target.value)}
              disabled={clientMetrics.length === 0}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-50"
            >
              {clientMetrics.length === 0 ? (
                <option value="">No recorded metrics</option>
              ) : (
                clientMetrics.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.metricName} ({m.category})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </section>

      {/* Before-and-After Performance Comparison */}
      {activeMetric && activeCalc ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px]">
          <section
            aria-label="Before and after comparison summary"
            className="lg:col-span-6 rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#E4E1E0] pb-2.5">
              <div>
                <h3 className="text-[15px] font-semibold text-[#292929]">
                  {activeMetric.metricName}
                </h3>
                <p className="text-[11px] text-[#666662]">
                  {activeMetric.category} · {activeMetric.projectName || 'Client Scope'} ·{' '}
                  {activeMetric.dataSource}
                </p>
              </div>
              <span className="rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2.5 py-0.5 text-[11px] font-medium text-[#292929]">
                {activeMetric.unit}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[12px] border border-[#B8C9DA] bg-[#CBD9E6]/55 p-3">
                <span className="block text-[10px] font-medium text-[#1F3448]">
                  Baseline ({activeMetric.baselinePeriodLabel})
                </span>
                <span className="mt-1 block text-[18px] font-bold text-[#292929]">
                  {formatMetricValue(activeCalc.baselineValue, activeMetric.unit)}
                </span>
              </div>

              <div className="rounded-[12px] border border-[#BDD7C5] bg-[#D7E8DC]/55 p-3">
                <span className="block text-[10px] font-medium text-[#1F4A2E]">
                  Current ({activeMetric.currentPeriodLabel})
                </span>
                <span className="mt-1 block text-[18px] font-bold text-[#292929]">
                  {formatMetricValue(activeCalc.currentValue, activeMetric.unit)}
                </span>
              </div>

              <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3">
                <span className="block text-[10px] font-medium text-[#6E6E6B]">
                  Absolute Change
                </span>
                <span
                  className={[
                    'mt-1 block text-[16px] font-bold',
                    activeCalc.direction === 'down'
                      ? 'text-[#8E2A2A]'
                      : activeCalc.direction === 'up'
                        ? 'text-[#1F4A2E]'
                        : 'text-[#292929]',
                  ].join(' ')}
                >
                  {activeCalc.absoluteFormatted}
                </span>
              </div>

              <div className="rounded-[12px] border border-[#E7C658] bg-[#F5D66F]/30 p-3">
                <span className="block text-[10px] font-medium text-[#292929]">
                  {activeCalc.isRateMetric ? 'Rate Shift (pp)' : 'Percentage Growth'}
                </span>
                <span
                  className={[
                    'mt-1 block text-[16px] font-bold',
                    activeCalc.direction === 'down'
                      ? 'text-[#8E2A2A]'
                      : activeCalc.percentageGrowth === null && !activeCalc.isRateMetric
                        ? 'text-[#52524E] text-[13px]'
                        : 'text-[#292929]',
                  ].join(' ')}
                >
                  {activeCalc.percentageFormatted}
                </span>
              </div>
            </div>

            {activeMetric.notes && (
              <p className="text-[12px] text-[#52524E]">{activeMetric.notes}</p>
            )}
          </section>

          <div className="lg:col-span-6 min-w-0">
            <ClientGrowthChart
              title={`${activeMetric.metricName} (${activeMetric.unit})`}
              rangeLabel={`${activeMetric.baselinePeriodLabel} vs ${activeMetric.currentPeriodLabel}`}
              series={chartSeries}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-8 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">
            No growth metrics recorded for this client/project yet
          </p>
          <p className="mt-1 text-[12px] text-[#666662]">
            Use Add Metrics to log baseline and current client performance measurements.
          </p>
        </div>
      )}

      {/* Historical Metric Records Table */}
      <section
        aria-label="Historical client growth metric records"
        className="rounded-[14px] border border-[#E4E1E0] bg-white overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-[#E4E1E0] px-4 py-3">
          <h3 className="text-[14px] font-semibold text-[#292929]">
            Historical Metric Records ({clientMetrics.length})
          </h3>
          <span className="text-[11px] text-[#6E6E6B]">Manual entries & change audit</span>
        </div>

        {clientMetrics.length === 0 ? (
          <p className="px-4 py-8 text-center text-[12px] text-[#666662]">
            No metrics available for the active filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
                  <th className="py-2.5 px-4 text-[11px] font-medium text-[#6E6E6B]">Metric</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Project</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Baseline</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Current</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Absolute Change</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">% / pp Change</th>
                  <th className="py-2.5 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75 text-[12px]">
                {clientMetrics.map((m) => {
                  const calc = calculateGrowthMetrics({
                    baselineValue: m.baselineValue,
                    currentValue: m.currentValue,
                    unit: m.unit,
                  });
                  const historyOpen = historyOpenId === m.id;

                  return (
                    <tr key={m.id} className="hover:bg-[#F8F8F6]/70">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedMetricId(m.id)}
                          className="text-left font-semibold text-[#292929] hover:underline cursor-pointer"
                        >
                          {m.metricName}
                        </button>
                        <p className="text-[11px] text-[#666662]">
                          {m.category} · {m.dataSource}
                        </p>
                        {historyOpen && m.changeHistory?.length > 0 && (
                          <ul className="mt-2 space-y-1 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] p-2 text-[10px] text-[#52524E]">
                            {m.changeHistory.map((h, i) => (
                              <li key={i}>
                                <strong className="text-[#292929]">{h.editor}</strong> ({h.timestamp}):{' '}
                                {h.summary}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#52524E]">{m.projectName || 'Client Scope'}</td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-[#292929]">
                          {formatMetricValue(m.baselineValue, m.unit)}
                        </span>
                        <p className="text-[10px] text-[#6E6E6B]">{m.baselinePeriodLabel}</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-[#292929]">
                          {formatMetricValue(m.currentValue, m.unit)}
                        </span>
                        <p className="text-[10px] text-[#6E6E6B]">{m.currentPeriodLabel}</p>
                      </td>
                      <td
                        className={[
                          'py-3 px-3 font-semibold whitespace-nowrap',
                          calc.direction === 'down'
                            ? 'text-[#8E2A2A]'
                            : calc.direction === 'up'
                              ? 'text-[#1F4A2E]'
                              : 'text-[#292929]',
                        ].join(' ')}
                      >
                        {calc.absoluteFormatted}
                      </td>
                      <td
                        className={[
                          'py-3 px-3 font-semibold whitespace-nowrap',
                          calc.direction === 'down' ? 'text-[#8E2A2A]' : 'text-[#292929]',
                        ].join(' ')}
                      >
                        {calc.percentageFormatted}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryOpenId((prev) => (prev === m.id ? null : m.id))
                            }
                            className="h-[30px] rounded-[8px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                          >
                            {historyOpen ? 'Hide Log' : 'History'}
                          </button>
                          {permissions.canEditMetrics && (
                            <button
                              type="button"
                              onClick={() => onEditMetric(m)}
                              aria-label={`Edit ${m.metricName}`}
                              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer"
                            >
                              <IconEdit className="w-[13px] h-[13px]" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
