import { useMemo, useState } from 'react';
import ActivityDetailsDrawer from '../components/activity/ActivityDetailsDrawer';
import ActivityFeedView from '../components/activity/ActivityFeedView';
import KpiCard from '../components/dashboard/KpiCard';
import {
  IconActivityLogs,
  IconCheckCircle,
  IconClose,
  IconFilter,
  IconList,
  IconLock,
  IconSearch,
} from '../components/icons/NavIcons';
import {
  ACTIVITY_MODULES,
  ACTIVITY_OUTCOMES,
  ACTIVITY_ROLES,
  ACTIVITY_TYPES,
  computeActivitySummary,
} from '../data/activityLogsData';
import { getTodayDateStr } from '../utils/dateTime';

const PAGE_SIZE = 8;

function shiftDate(dateStr, offset) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + offset));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function formatRefreshTimestamp() {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

/**
 * Super Admin Read-Only Activity Logs Module (Task 1.14).
 * Immutable demonstration event stream prepared for backend Cassandra REST API + Socket.IO.
 */
export default function ActivityLogsPage({
  role,
  logs,
  loading = false,
  error = '',
  onRefresh,
  onNavigateModule,
}) {
  const [viewMode, setViewMode] = useState('feed'); // 'feed' (default) | 'table'

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRangeFilter, setDateRangeFilter] = useState('all'); // 'all' | 'today' | '7d' | '30d'
  const [userFilter, setUserFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Pagination & Selection
  const [page, setPage] = useState(1);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState('Initial snapshot');
  const [refreshNotice, setRefreshNotice] = useState('');
  const today = getTodayDateStr();

  const summary = useMemo(
    () => computeActivitySummary(logs, today),
    [logs, today],
  );

  const distinctUsers = useMemo(() => {
    const map = new Map();
    logs.forEach((l) => {
      if (!map.has(l.userId)) map.set(l.userId, l.userName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [logs]);
  const availableModules = useMemo(
    () => [...new Set([...ACTIVITY_MODULES, ...logs.map((entry) => entry.module).filter(Boolean)])].sort(),
    [logs],
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return [...logs]
      .filter((entry) => {
        if (dateRangeFilter === 'today' && entry.date !== today) {
          return false;
        }
        if (dateRangeFilter === '7d' && entry.date < shiftDate(today, -6)) return false;
        if (dateRangeFilter === '30d' && entry.date < shiftDate(today, -29)) return false;

        if (userFilter !== 'all' && entry.userId !== userFilter) return false;
        if (roleFilter !== 'all' && entry.userRole !== roleFilter) return false;
        if (moduleFilter !== 'all' && entry.module !== moduleFilter) return false;
        if (typeFilter !== 'all' && entry.activityType !== typeFilter) return false;
        if (outcomeFilter !== 'all' && entry.outcome !== outcomeFilter) return false;

        if (q) {
          const hay = `${entry.id} ${entry.actionDescription} ${entry.userName} ${entry.userRole} ${entry.module} ${entry.relatedEntityId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.timestampISO || '').localeCompare(a.timestampISO || ''));
  }, [
    logs,
    dateRangeFilter,
    userFilter,
    roleFilter,
    moduleFilter,
    typeFilter,
    outcomeFilter,
    searchQuery,
    today,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = filteredLogs.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    dateRangeFilter !== 'all' ||
    userFilter !== 'all' ||
    roleFilter !== 'all' ||
    moduleFilter !== 'all' ||
    typeFilter !== 'all' ||
    outcomeFilter !== 'all';

  const activeFilterCount = [
    dateRangeFilter !== 'all',
    userFilter !== 'all',
    roleFilter !== 'all',
    moduleFilter !== 'all',
    typeFilter !== 'all',
    outcomeFilter !== 'all',
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchQuery('');
    setDateRangeFilter('all');
    setUserFilter('all');
    setRoleFilter('all');
    setModuleFilter('all');
    setTypeFilter('all');
    setOutcomeFilter('all');
    setPage(1);
  };

  const handleRefresh = async () => {
    const ts = formatRefreshTimestamp();
    try {
      await onRefresh?.();
      setLastRefreshed(`Refreshed at ${ts}`);
      setRefreshNotice(`Activity records refreshed from the audit store at ${ts}.`);
    } catch (refreshError) {
      setRefreshNotice(refreshError.message || 'Unable to refresh activity records.');
    }
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header & Refresh Action */}
      <section
        aria-label="Activity Logs header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
              Activity Logs
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4E1E0] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#52524E]">
              <IconLock className="w-[10px] h-[10px]" />
              Read-Only Audit Trail
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#666662]">
            Read-only audit records across portals · {lastRefreshed}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <IconActivityLogs className="w-[15px] h-[15px] text-[#F5D66F]" />
          <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
        </button>
      </section>

      {error && (
        <div role="alert" className="rounded-[14px] border border-[#E7C7C7] bg-[#FFF3F3] px-4 py-3 text-[12px] text-[#8E2A2A]">
          Activity Logs could not load: {error}
        </div>
      )}

      {refreshNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-4 py-2.5 text-[12px] text-[#1F4A2E]"
        >
          <span>{refreshNotice}</span>
          <button
            type="button"
            onClick={() => setRefreshNotice('')}
            aria-label="Dismiss refresh status"
            className="text-[#1F4A2E] hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* 4 Summary Cards */}
      <section
        aria-label="Activity summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="Today's Activities"
          value={summary.todayCount}
          subtitle={`Records dated ${today}`}
          tone="blue"
          icon={<IconActivityLogs className="w-[18px] h-[18px]" />}
          onClick={() => {
            setOutcomeFilter('all');
            setModuleFilter('all');
            setDateRangeFilter('today');
            setPage(1);
          }}
        />
        <KpiCard
          title="Successful Logins"
          value={summary.successfulLogins}
          subtitle="Verified authentication events"
          tone="green"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          onClick={() => {
            setDateRangeFilter('all');
            setModuleFilter('Authentication');
            setOutcomeFilter('Success');
            setPage(1);
          }}
        />
        <KpiCard
          title="System Updates"
          value={summary.systemUpdates}
          subtitle="Workflow & record state updates"
          tone="yellow"
          icon={<IconList className="w-[18px] h-[18px]" />}
          onClick={() => {
            setModuleFilter('all');
            setDateRangeFilter('all');
            setOutcomeFilter('Updated');
            setPage(1);
          }}
        />
        <KpiCard
          title="Security Alerts"
          value={summary.securityAlerts}
          subtitle="Warnings & blocked access checks"
          tone="rose"
          icon={<IconLock className="w-[18px] h-[18px]" />}
          onClick={() => {
            setModuleFilter('all');
            setDateRangeFilter('all');
            setOutcomeFilter('Security Alert');
            setPage(1);
          }}
        />
      </section>

      {/* Search, View Toggle & Multi-Facet Filters */}
      <section
        aria-label="Activity logs search and filters"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0">
              <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search activity ID, description, user, module, or record ID..."
                aria-label="Search activity logs"
                className="h-[38px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilters((p) => !p)}
              className="lg:hidden inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
            >
              <IconFilter className="w-[14px] h-[14px]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#292929] px-1 text-[10px] font-semibold text-[#F5D66F]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          <div
            role="group"
            aria-label="Activity view toggle"
            className="inline-flex self-start lg:self-auto rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] p-1 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('feed')}
              aria-pressed={viewMode === 'feed'}
              className={[
                'inline-flex h-[28px] items-center gap-1.5 rounded-[20px] px-3 text-[12px] font-medium cursor-pointer',
                viewMode === 'feed' ? 'bg-[#292929] text-white' : 'text-[#52524E]',
              ].join(' ')}
            >
              <IconActivityLogs className="w-[13px] h-[13px]" />
              <span>Feed</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={[
                'inline-flex h-[28px] items-center gap-1.5 rounded-[20px] px-3 text-[12px] font-medium cursor-pointer',
                viewMode === 'table' ? 'bg-[#292929] text-white' : 'text-[#52524E]',
              ].join(' ')}
            >
              <IconList className="w-[13px] h-[13px]" />
              <span>Table</span>
            </button>
          </div>
        </div>

        {/* 6 Filter Dropdowns */}
        <div
          className={[
            showMobileFilters ? 'grid' : 'hidden lg:flex',
            'grid-cols-1 sm:grid-cols-2 lg:flex-wrap lg:items-center gap-2 pt-1',
          ].join(' ')}
        >
          <select
            aria-label="Filter by date range"
            value={dateRangeFilter}
            onChange={(e) => {
              setDateRangeFilter(e.target.value);
              setPage(1);
            }}
            className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            <option value="all">All Dates</option>
            <option value="today">Today ({today})</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>

          <select
            aria-label="Filter by user"
            value={userFilter}
            onChange={(e) => {
              setUserFilter(e.target.value);
              setPage(1);
            }}
            className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            <option value="all">All Users</option>
            {distinctUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            <option value="all">All Roles</option>
            {ACTIVITY_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by module"
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
            className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            <option value="all">All Modules</option>
            {availableModules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by activity type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            <option value="all">All Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by outcome"
            value={outcomeFilter}
            onChange={(e) => {
              setOutcomeFilter(e.target.value);
              setPage(1);
            }}
            className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            <option value="all">All Outcomes</option>
            {ACTIVITY_OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      </section>

      {/* Immutable Feed / Table */}
      {loading && logs.length === 0 ? (
        <div role="status" className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center text-[12px] text-[#666662]">
          Loading activity records…
        </div>
      ) : <ActivityFeedView
        logs={pagedLogs}
        viewMode={viewMode}
        totalCount={filteredLogs.length}
        page={safePage}
        totalPages={totalPages}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        onSelectActivity={(entry) => setSelectedActivity(entry)}
      />}

      {/* Read-Only Details Drawer */}
      <ActivityDetailsDrawer
        activity={selectedActivity}
        role={role}
        onClose={() => setSelectedActivity(null)}
        onNavigateModule={(routeId) => onNavigateModule(routeId)}
      />
    </div>
  );
}
