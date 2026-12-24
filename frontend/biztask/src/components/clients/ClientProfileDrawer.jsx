import { useEffect, useMemo, useState } from 'react';
import {
  getClientProjects,
  getClientTasks,
} from '../../data/clientManagementData';
import { formatCurrencyAmount } from '../../data/invoicesFinanceData';
import { getClientApprovalLabel } from '../../data/taskManagementData';
import { getTeamLead } from '../../data/teamManagementData';
import ProgressBar from '../dashboard/ProgressBar';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconArrowRight, IconClose, IconEdit } from '../icons/NavIcons';
import ClientGrowthChart from './ClientGrowthChart';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'projects', label: 'Projects' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'growth', label: 'Growth' },
  { id: 'activity', label: 'Activity' },
];

const GROWTH_PERIODS = [
  { id: 'month', label: 'Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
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
 * Right-side Client Profile Drawer with Overview, Projects, Tasks, Invoices, Growth, and Activity tabs.
 */
export default function ClientProfileDrawer({
  client,
  teams,
  employees,
  tasks,
  invoices: sharedInvoices = null,
  canManage,
  hideFinancials = false,
  onClose,
  onEdit,
  onOpenTaskDetails,
}) {
  if (!client) return null;
  return (
    <ClientProfileDrawerContent
      key={client.id}
      client={client}
      teams={teams}
      employees={employees}
      tasks={tasks}
      sharedInvoices={sharedInvoices}
      canManage={canManage}
      hideFinancials={hideFinancials}
      onClose={onClose}
      onEdit={onEdit}
      onOpenTaskDetails={onOpenTaskDetails}
    />
  );
}

function ClientProfileDrawerContent({
  client,
  teams,
  employees,
  tasks,
  sharedInvoices,
  canManage,
  hideFinancials,
  onClose,
  onEdit,
  onOpenTaskDetails,
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedGrowthPeriod, setSelectedGrowthPeriod] = useState(null); // null | 'month' | 'quarter' | 'year'
  const visibleTabs = useMemo(
    () => (hideFinancials ? TABS.filter((t) => t.id !== 'invoices') : TABS),
    [hideFinancials],
  );

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const assignedTeam = useMemo(
    () => teams.find((t) => t.id === client.assignedTeamId) || null,
    [teams, client.assignedTeamId],
  );
  const teamLead = useMemo(
    () => (assignedTeam ? getTeamLead(assignedTeam, employees) : null),
    [assignedTeam, employees],
  );
  const projects = useMemo(
    () => getClientProjects(client, tasks),
    [client, tasks],
  );
  const clientTasks = useMemo(
    () => getClientTasks(client, tasks),
    [client, tasks],
  );
  const invoices = useMemo(() => {
    if (Array.isArray(sharedInvoices)) {
      return sharedInvoices
        .filter((inv) => inv.clientId === client.id)
        .map((inv) => ({
          id: inv.invoiceNumber || inv.id,
          date: inv.issueDate,
          amount: formatCurrencyAmount(inv.totalAmount, inv.currency),
          dueDate: inv.dueDate,
          status: inv.status,
        }));
    }
    return [];
  }, [sharedInvoices, client.id]);
  const growthData = null;
  const activeGrowthPeriodData =
    selectedGrowthPeriod && growthData?.periods?.[selectedGrowthPeriod]
      ? growthData.periods[selectedGrowthPeriod]
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Client profile for ${client.companyName}`}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[640px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[12px] font-semibold text-[#6E6E6B]">{client.clientCode}</span>
            <StatusBadge label={client.status} />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canManage && (
              <button
                type="button"
                onClick={() => onEdit(client)}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <IconEdit className="w-[14px] h-[14px]" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close client profile"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
            >
              <IconClose />
            </button>
          </div>
        </div>

        {/* Summary Sub-header + Tabs */}
        <div className="border-b border-[#E4E1E0] bg-[#F8F8F6] px-5 py-4">
          <div className="flex items-center gap-3.5">
            <EmployeeAvatar
              name={client.companyName}
              initials={client.initials}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-semibold text-[#292929]">
                {client.companyName}
              </h2>
              <p className="text-[12px] font-medium text-[#52524E]">
                {client.primaryContact} · {client.email}
              </p>
              <p className="mt-0.5 text-[11px] text-[#666662]">
                Onboarded {formatDate(client.onboardingDate)} · {client.industry}
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Client profile tabs"
            className="mt-4 flex flex-wrap gap-1.5"
          >
            {visibleTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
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
          {/* 1. Overview */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Primary Contact</span>
                  <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                    {client.primaryContact}
                  </p>
                  <p className="text-[12px] text-[#666662]">{client.phone}</p>
                </div>

                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Website</span>
                  <p className="mt-1 text-[13px] font-medium text-[#292929] break-all">
                    {client.website ? (
                      <a
                        href={client.website}
                        target="_blank"
                        rel="noreferrer"
                        className="underline underline-offset-2"
                      >
                        {client.website}
                      </a>
                    ) : (
                      <span className="text-[#8A8A85]">Not provided</span>
                    )}
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Industry</span>
                  <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                    {client.industry}
                  </p>
                </div>

                <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Assigned Team</span>
                  <p className="mt-1 text-[13px] font-semibold text-[#292929]">
                    {assignedTeam ? assignedTeam.name : 'Unassigned'}
                  </p>
                  {teamLead && (
                    <p className="text-[11px] text-[#666662]">Lead: {teamLead.fullName}</p>
                  )}
                </div>
              </div>

              <div className="rounded-[14px] border border-[#E4E1E0] p-3.5">
                <span className="block text-[11px] font-medium text-[#6E6E6B]">Active Services</span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {client.services.map((srv) => (
                    <span
                      key={srv}
                      className="rounded-full bg-[#CBD9E6]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#292929]"
                    >
                      {srv}
                    </span>
                  ))}
                </div>
              </div>

              {client.notes && (
                <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5">
                  <span className="block text-[11px] font-medium text-[#6E6E6B]">Account Notes</span>
                  <p className="mt-1 text-[12px] text-[#292929]">{client.notes}</p>
                </div>
              )}
            </div>
          )}

          {/* 2. Projects */}
          {activeTab === 'projects' && (
            <div className="space-y-3">
              {projects.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[#666662]">
                  No associated projects recorded for {client.companyName} yet.
                </p>
              ) : (
                projects.map((prj) => (
                  <article
                    key={prj.id}
                    className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-semibold text-[#292929]">{prj.name}</h3>
                        <p className="mt-0.5 text-[12px] text-[#666662]">
                          Team: {prj.teamName} · Deadline: {formatDate(prj.deadline)}
                        </p>
                      </div>
                      <StatusBadge label={prj.status} />
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-[11px] font-medium">
                        <span className="text-[#666662]">Progress</span>
                        <span className="text-[#292929] font-semibold">{prj.progress}%</span>
                      </div>
                      <ProgressBar value={prj.progress} label={`${prj.name} progress`} />
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* 3. Tasks */}
          {activeTab === 'tasks' && (
            <div className="space-y-2.5">
              {clientTasks.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[#666662]">
                  No tasks currently linked to {client.companyName}.
                </p>
              ) : (
                clientTasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#6E6E6B]">
                            {task.id}
                          </span>
                          <StatusBadge label={task.status} />
                          <StatusBadge
                            label={getClientApprovalLabel(task)}
                            variant={task.clientApprovalRequired ? 'Client Review' : 'On Track'}
                          />
                        </div>
                        <p className="mt-1.5 text-[13px] font-semibold text-[#292929]">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#666662]">
                          Lead: {task.teamLeadName}
                          {task.assignedEmployee ? ` · Assignee: ${task.assignedEmployee}` : ''}
                        </p>
                        {task.deliverables?.length > 0 && (
                          <p className="mt-1 text-[11px] text-[#292929]">
                            Deliverable:{' '}
                            <strong className="font-medium">
                              {task.deliverables[task.deliverables.length - 1].name}
                            </strong>
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenTaskDetails(task)}
                        className="inline-flex h-[32px] shrink-0 items-center gap-1 rounded-[24px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        <span>Open Task</span>
                        <IconArrowRight className="w-[12px] h-[12px]" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 4. Invoices */}
          {activeTab === 'invoices' && (
            <div>
              {invoices.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[#666662]">
                  No invoices issued for {client.companyName} yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#E4E1E0]">
                        <th className="py-2 pr-3 text-[11px] font-medium text-[#6E6E6B]">Invoice #</th>
                        <th className="py-2 px-3 text-[11px] font-medium text-[#6E6E6B]">Invoice Date</th>
                        <th className="py-2 px-3 text-[11px] font-medium text-[#6E6E6B]">Amount</th>
                        <th className="py-2 px-3 text-[11px] font-medium text-[#6E6E6B]">Due Date</th>
                        <th className="py-2 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Payment Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E1E0]/75">
                      {invoices.map((inv) => (
                        <tr key={inv.id} className="h-[48px]">
                          <td className="py-2 pr-3 text-[12px] font-semibold text-[#292929]">
                            {inv.id}
                          </td>
                          <td className="py-2 px-3 text-[12px] text-[#52524E]">
                            {formatDate(inv.date)}
                          </td>
                          <td className="py-2 px-3 text-[12px] font-semibold text-[#292929]">
                            {inv.amount}
                          </td>
                          <td className="py-2 px-3 text-[12px] text-[#52524E]">
                            {formatDate(inv.dueDate)}
                          </td>
                          <td className="py-2 pl-3 text-right">
                            <StatusBadge label={inv.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 5. Growth */}
          {activeTab === 'growth' && (
            <div className="space-y-4">
              {!growthData ? (
                <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-6 text-center">
                  <p className="text-[13px] font-semibold text-[#292929]">
                    No growth metrics recorded yet
                  </p>
                  <p className="mt-1 text-[12px] text-[#666662]">
                    Growth Analytics benchmarks for {client.companyName} will appear once baseline metrics are logged.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[14px] font-semibold text-[#292929]">
                        Before &amp; After Growth
                      </h3>
                      <p className="text-[11px] text-[#666662]">
                        {activeGrowthPeriodData
                          ? activeGrowthPeriodData.rangeLabel
                          : 'Baseline vs current performance'}
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Client growth period filter"
                      className="inline-flex items-center gap-1.5"
                    >
                      {GROWTH_PERIODS.map((opt) => {
                        const active = selectedGrowthPeriod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setSelectedGrowthPeriod((prev) =>
                                prev === opt.id ? null : opt.id,
                              )
                            }
                            className={[
                              'h-[28px] rounded-[24px] px-3 text-[11px] font-medium transition-colors duration-150 cursor-pointer',
                              active
                                ? 'bg-[#292929] text-[#F5D66F]'
                                : 'border border-[#E4E1E0] bg-white text-[#52524E] hover:border-[#292929]',
                            ].join(' ')}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Expandable Growth Graph (hidden by default) */}
                  <div
                    className={[
                      'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                      activeGrowthPeriodData
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0 pointer-events-none',
                    ].join(' ')}
                    aria-hidden={!activeGrowthPeriodData}
                  >
                    <div className="overflow-hidden">
                      {activeGrowthPeriodData && (
                        <ClientGrowthChart
                          title={activeGrowthPeriodData.title}
                          rangeLabel={activeGrowthPeriodData.rangeLabel}
                          series={activeGrowthPeriodData.series}
                          onClose={() => setSelectedGrowthPeriod(null)}
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-[14px] border border-[#B8C9DA] bg-[#CBD9E6] p-4">
                      <span className="block text-[11px] font-medium text-[#292929]">
                        {growthData.summary.metricLabel}
                      </span>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="text-[22px] font-bold text-[#292929]">
                          {growthData.summary.afterValue}
                        </span>
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#1F4A2E]">
                          {growthData.summary.deltaLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#3D3D3A]">
                        Before: {growthData.summary.beforeValue}
                      </p>
                    </div>

                    <div className="rounded-[14px] border border-[#D7CCB1] bg-[#E7DDC5] p-4">
                      <span className="block text-[11px] font-medium text-[#292929]">
                        {growthData.summary.secondaryLabel}
                      </span>
                      <div className="mt-2 text-[22px] font-bold text-[#292929]">
                        {growthData.summary.secondaryAfter}
                      </div>
                      <p className="mt-1 text-[11px] text-[#3D3D3A]">
                        Before: {growthData.summary.secondaryBefore}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 6. Activity */}
          {activeTab === 'activity' && (
            <div>
              {client.activities?.length > 0 ? (
                <ol className="space-y-3">
                  {client.activities.map((act, idx) => (
                    <li key={act.id} className="relative flex items-start gap-3">
                      {idx !== client.activities.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[6px] top-4 bottom-[-12px] w-[1px] bg-[#E4E1E0]"
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-[13px] w-[13px] shrink-0 rounded-full bg-[#292929]"
                      />
                      <div className="min-w-0">
                        <span className="inline-block rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#52524E]">
                          {act.type}
                        </span>
                        <p className="mt-1 text-[12px] text-[#292929]">{act.text}</p>
                        <span className="block text-[10px] text-[#8A8A85]">{act.timestamp}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-8 text-center text-[12px] text-[#666662]">
                  No recent interactions recorded for {client.companyName}.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
