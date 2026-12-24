import { useEffect, useMemo, useState } from 'react';
import AttendanceDetailsDrawer from '../components/attendance/AttendanceDetailsDrawer';
import AttendanceExportModal from '../components/attendance/AttendanceExportModal';
import DailyAttendanceView from '../components/attendance/DailyAttendanceView';
import LeaveRequestActionModal from '../components/attendance/LeaveRequestActionModal';
import LeaveWfhRequestsView from '../components/attendance/LeaveWfhRequestsView';
import MonthlyAttendanceMatrix from '../components/attendance/MonthlyAttendanceMatrix';
import KpiCard from '../components/dashboard/KpiCard';
import {
  IconAttendance,
  IconCalendar,
  IconCheckCircle,
  IconClose,
  IconEmployees,
  IconFilter,
  IconSearch,
  IconUpload,
} from '../components/icons/NavIcons';
import {
  ATTENDANCE_REFERENCE_TODAY,
  ATTENDANCE_STATUS_OPTIONS,
  computeDailyAttendanceSummary,
  enumerateDatesInRange,
  resolveAttendanceRecord,
} from '../data/attendanceData';
import { EMPLOYEE_DEPARTMENTS } from '../data/employeeManagementData';
import { resolveTeamLeadScope } from '../data/teamManagementData';
import { exportAttendanceReport, fetchAuthorizedAttendance, reviewLeaveRequest } from '../services/attendanceService';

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
 * Super Admin Attendance & Leave Management Module (Task 1.10).
 * Synchronizes shared employee, team, and daily attendance records across modules.
 */
export default function AttendanceLeavePage({
  role = 'super_admin',
  initialTab = 'daily',
  serverToday = null,
  initialRecordId = null,
  initialLeaveRequestId = null,
  employees,
  teams,
  attendanceRecords,
  leaveRequests,
  currentUser,
  authToken = '',
  onAttendanceRecordsChange,
  onLeaveRequestsChange,
}) {
  const isTeamLead = role === 'team_lead';
  const tlScope = useMemo(
    () =>
      isTeamLead
        ? resolveTeamLeadScope({
            user: currentUser,
            teams,
            employees,
          })
        : null,
    [isTeamLead, currentUser, teams, employees],
  );

  const visibleEmployees = useMemo(
    () => (isTeamLead && tlScope ? tlScope.teamEmployees : employees),
    [isTeamLead, tlScope, employees],
  );
  const visibleTeams = useMemo(
    () => (isTeamLead && tlScope ? tlScope.ledTeams : teams),
    [isTeamLead, tlScope, teams],
  );
  const visibleLeaveRequests = useMemo(() => {
    if (!isTeamLead || !tlScope) return leaveRequests;
    return leaveRequests.filter(
      (r) =>
        tlScope.teamEmployeeIds.has(r.employeeId) &&
        r.employeeId !== tlScope.leadEmployeeId,
    );
  }, [isTeamLead, tlScope, leaveRequests]);

  const effectiveToday = serverToday || ATTENDANCE_REFERENCE_TODAY;
  const [activeTab, setActiveTab] = useState(initialTab); // 'daily' | 'monthly' | 'requests'
  const [customSelectedDate, setCustomSelectedDate] = useState('');
  const selectedDate = customSelectedDate || effectiveToday;
  const setSelectedDate = (next) => setCustomSelectedDate(next || '');

  // Shared Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Drawers & Modals
  const [selectedDetail, setSelectedDetail] = useState(null); // { employee, record }
  useEffect(() => {
    if (!initialRecordId) return;
    const recordsList = Array.isArray(attendanceRecords)
      ? attendanceRecords
      : Object.values(attendanceRecords || {});
    const record = recordsList.find((item) =>
      [item.id, item.attendanceCode].some((id) => id != null && String(id) === String(initialRecordId)),
    );
    if (!record) return;
    const employee = employees.find((item) => item.id === record.employeeId);
    if (employee) setSelectedDetail({ employee, record });
  }, [initialRecordId, attendanceRecords, employees]);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [pendingRequestAction, setPendingRequestAction] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const summary = useMemo(
    () => computeDailyAttendanceSummary(visibleEmployees, attendanceRecords, selectedDate),
    [visibleEmployees, attendanceRecords, selectedDate],
  );

  const pendingRequestsCount = useMemo(
    () => visibleLeaveRequests.filter((r) => r.status === 'Pending').length,
    [visibleLeaveRequests],
  );

  const availableTeams = useMemo(() => {
    if (departmentFilter === 'all') return visibleTeams;
    return visibleTeams.filter((t) => t.department === departmentFilter);
  }, [visibleTeams, departmentFilter]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleEmployees.filter((emp) => {
      if (departmentFilter !== 'all' && emp.department !== departmentFilter) return false;
      if (teamFilter !== 'all' && emp.teamId !== teamFilter) return false;
      if (q) {
        const hay = `${emp.fullName} ${emp.id} ${emp.department} ${emp.teamName} ${emp.designation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleEmployees, departmentFilter, teamFilter, searchQuery]);

  const dailyRows = useMemo(() => {
    return filteredEmployees
      .map((employee) => ({
        employee,
        record: resolveAttendanceRecord(employee, selectedDate, attendanceRecords),
      }))
      .filter(({ record }) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'Present') return record.status === 'Present' || record.status === 'Late';
        if (statusFilter === 'Half-Day') return record.status === 'Half-Day' || record.status === 'Half Day';
        return record.status === statusFilter;
      });
  }, [filteredEmployees, selectedDate, attendanceRecords, statusFilter]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleLeaveRequests.filter((req) => {
      if (departmentFilter !== 'all' && req.department !== departmentFilter) return false;
      if (q) {
        const hay = `${req.employeeName} ${req.employeeId} ${req.department} ${req.reason} ${req.requestType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleLeaveRequests, departmentFilter, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    departmentFilter !== 'all' ||
    teamFilter !== 'all' ||
    statusFilter !== 'all' ||
    selectedDate !== effectiveToday;

  const activeFilterCount = [
    departmentFilter !== 'all',
    teamFilter !== 'all',
    statusFilter !== 'all',
    selectedDate !== effectiveToday,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchQuery('');
    setDepartmentFilter('all');
    setTeamFilter('all');
    setStatusFilter('all');
    setCustomSelectedDate('');
  };

  const handleOpenCellRecord = (employee, dateStr) => {
    const record = resolveAttendanceRecord(employee, dateStr, attendanceRecords);
    setSelectedDetail({ employee, record });
  };

  const handleInitiateRequestAction = (request, action) => {
    if (action === 'reject') {
      setPendingRequestAction({ request, action, confirmedConflicts: [] });
      return;
    }

    const dates = enumerateDatesInRange(request.startDate, request.endDate);
    const emp = employees.find((e) => e.id === request.employeeId);
    const confirmedConflicts = [];

    if (emp) {
      dates.forEach((dateStr) => {
        const existing = resolveAttendanceRecord(emp, dateStr, attendanceRecords);
        if (existing.confirmedPolicy && (existing.status === 'Present' || existing.status === 'Half-Day' || existing.status === 'Absent')) {
          confirmedConflicts.push(dateStr);
        }
      });
    }

    setPendingRequestAction({ request, action: 'approve', confirmedConflicts });
  };

  const handleConfirmRequestDecision = async (request, action, decisionReason) => {
    const nowLabel = formatTimestampNow();
    const reviewer = currentUser?.name || 'Administrator';
    const nextStatus = action === 'approve' ? 'Approved' : 'Rejected';

    if (authToken) {
      try {
        const savedRequest = await reviewLeaveRequest(authToken, request.id, {
          status: nextStatus,
          reviewNote: decisionReason || '',
        });
        onLeaveRequestsChange((prev) => prev.map((item) => item.id === request.id ? { ...item, ...savedRequest } : item));
        if (action === 'approve') {
          const fresh = await fetchAuthorizedAttendance(authToken);
          onAttendanceRecordsChange((prev) => {
            const next = { ...prev };
            (fresh.records || []).forEach((record) => {
              const key = `${record.employeeId}_${record.date}`;
              next[key] = { ...(next[key] || {}), ...record, key };
            });
            return next;
          });
        }
        setFeedback(`${action === 'approve' ? 'Approved' : 'Rejected'} ${request.employeeName}'s ${request.requestType} request.`);
        setPendingRequestAction(null);
        return;
      } catch (error) {
        setFeedback(error.message || 'Unable to save the request decision.');
        return;
      }
    }

    onLeaveRequestsChange((prev) =>
      prev.map((r) =>
        r.id === request.id
          ? {
              ...r,
              status: nextStatus,
              decisionReason:
                decisionReason ||
                (action === 'approve' ? `Approved by ${reviewer}.` : ''),
              reviewedBy: reviewer,
              reviewedAt: nowLabel,
            }
          : r,
      ),
    );

    if (action === 'approve') {
      const emp = employees.find((e) => e.id === request.employeeId);
      const dates = enumerateDatesInRange(request.startDate, request.endDate);
      let updatedCount = 0;
      let preservedCount = 0;
      const pendingUpdates = {};

      if (emp) {
        dates.forEach((dateStr) => {
          const existing = resolveAttendanceRecord(emp, dateStr, attendanceRecords);
          // Never silently overwrite confirmed attendance records
          if (
            existing.confirmedPolicy &&
            (existing.status === 'Present' ||
              existing.status === 'Half-Day' ||
              existing.status === 'Absent')
          ) {
            preservedCount += 1;
            return;
          }
          const key = `${emp.id}_${dateStr}`;
          const isWorkMode = request.requestType === 'WFH' || request.requestType === 'Half-Day';
          pendingUpdates[key] = {
            key,
            employeeId: emp.id,
            date: dateStr,
            status: request.requestType,
            checkIn: request.requestType === 'WFH' ? existing.checkIn || '09:30' : '',
            checkOut: existing.checkOut || '',
            photoStatus: isWorkMode
              ? dateStr === ATTENDANCE_REFERENCE_TODAY
                ? 'available'
                : 'expired'
              : 'not_required',
            photoNote: isWorkMode
              ? 'Backend-authorized check-in snapshot rule applies upon check-in.'
              : `Approved ${request.requestType} request (${request.id}).`,
            gpsZone:
              request.requestType === 'WFH'
                ? 'Authorized Remote WFH Zone · Approved request'
                : 'Not applicable',
            reportStatus: isWorkMode ? 'Pending' : 'Not Required',
            confirmedPolicy: false,
            sourceNote: `Updated from approved request ${request.id} by ${reviewer}.`,
          };
          updatedCount += 1;
        });

        if (updatedCount > 0) {
          onAttendanceRecordsChange((prev) => ({ ...prev, ...pendingUpdates }));
        }
      }

      setFeedback(
        `Approved ${request.employeeName}'s ${request.requestType} request. Updated ${updatedCount} attendance record${updatedCount === 1 ? '' : 's'}${preservedCount > 0 ? ` (${preservedCount} confirmed record preserved)` : ''}.`,
      );
    } else {
      setFeedback(`Rejected ${request.employeeName}'s ${request.requestType} request.`);
    }

    setPendingRequestAction(null);
  };

  const handleExportDemo = async (spec) => {
    if (!authToken) {
      setFeedback('Sign in to export attendance reports.');
      return;
    }
    try {
      await exportAttendanceReport(authToken, spec);
      setFeedback(`${spec.format.toUpperCase()} attendance report downloaded.`);
      return true;
    } catch (error) {
      setFeedback(error.message || 'Unable to export attendance report.');
      throw error;
    }
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header & Export Report */}
      <section
        aria-label="Attendance and Leave header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
              {isTeamLead ? 'Attendance' : 'Attendance & Leave'}
            </h2>
            {isTeamLead && tlScope?.primaryTeam && (
              <span className="inline-flex items-center rounded-full bg-[#F5D66F]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#292929]">
                {tlScope.primaryTeam.name}
              </span>
            )}
          </div>
          <p className="mt-1 text-[12px] text-[#666662]">
            {isTeamLead
              ? 'Authorized team check-in visibility, monthly attendance records, and leave/WFH approvals.'
              : 'Daily check-in visibility, 24-hour photo retention audit, monthly records, and leave approvals.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsExportOpen(true)}
          className="inline-flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <IconUpload className="w-[15px] h-[15px] text-[#F5D66F]" />
          <span>Export Report</span>
        </button>
      </section>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-4 py-2.5 text-[12px] text-[#1F4A2E]"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss status notice"
            className="text-[#1F4A2E] hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* 6 KPI Summary Cards */}
      <section
        aria-label="Attendance summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-[12px]"
      >
        <KpiCard
          title="Total Employees"
          value={summary.totalEmployees}
          subtitle={`${summary.notCheckedIn} awaiting check-in`}
          tone="beige"
          icon={<IconEmployees className="w-[17px] h-[17px]" />}
          onClick={() => {
            setStatusFilter('all');
            setActiveTab('daily');
          }}
        />
        <KpiCard
          title="Present"
          value={summary.present}
          subtitle={`${summary.attendancePercentage}% active rate`}
          tone="green"
          icon={<IconCheckCircle className="w-[17px] h-[17px]" />}
          onClick={() => {
            setStatusFilter('Present');
            setActiveTab('daily');
          }}
        />
        <KpiCard
          title="Absent"
          value={summary.absent}
          subtitle="Confirmed post-cutoff"
          tone="rose"
          icon={<IconClose className="w-[17px] h-[17px]" />}
          onClick={() => {
            setStatusFilter('Absent');
            setActiveTab('daily');
          }}
        />
        <KpiCard
          title="Leave"
          value={summary.leave}
          subtitle="Approved leave days"
          tone="yellow"
          icon={<IconCalendar className="w-[17px] h-[17px]" />}
          onClick={() => {
            setStatusFilter('Leave');
            setActiveTab('daily');
          }}
        />
        <KpiCard
          title="WFH"
          value={summary.wfh}
          subtitle="Remote work active"
          tone="blue"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
          onClick={() => {
            setStatusFilter('WFH');
            setActiveTab('daily');
          }}
        />
        <KpiCard
          title="Half-Day"
          value={summary.halfDay}
          subtitle="Partial shift logged"
          tone="orange"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
          onClick={() => {
            setStatusFilter('Half-Day');
            setActiveTab('daily');
          }}
        />
      </section>

      {/* Tabs + Shared Search & Filters */}
      <section
        aria-label="Attendance views and filters"
        className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* 3 Module Tabs */}
          <div
            role="tablist"
            aria-label="Attendance module tabs"
            className="flex flex-wrap items-center gap-1.5"
          >
            {[
              { id: 'daily', label: 'Daily Attendance' },
              { id: 'monthly', label: 'Monthly Records' },
              { id: 'requests', label: 'Leave & WFH Requests', badge: pendingRequestsCount },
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
                    'inline-flex h-[36px] items-center gap-1.5 rounded-[24px] border px-4 text-[12px] font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-[#292929] bg-[#292929] text-white'
                      : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
                  ].join(' ')}
                >
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && (
                    <span
                      className={[
                        'inline-flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold',
                        active ? 'bg-[#F5D66F] text-[#292929]' : 'bg-[#F5D66F] text-[#292929]',
                      ].join(' ')}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search & Mobile Filter Trigger */}
          <div className="flex items-center gap-2 lg:w-[360px]">
            <div className="relative flex-1 min-w-0">
              <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee name, ID, or department..."
                aria-label="Search attendance employees"
                className="h-[36px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilters((p) => !p)}
              className="lg:hidden inline-flex h-[36px] shrink-0 items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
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
        </div>

        {/* Filters Row */}
        <div
          className={[
            showMobileFilters ? 'grid' : 'hidden lg:flex',
            'grid-cols-1 sm:grid-cols-2 lg:flex-wrap lg:items-center gap-2 pt-1',
          ].join(' ')}
        >
          {!isTeamLead && (
            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setTeamFilter('all');
              }}
              className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
            >
              <option value="all">All Departments</option>
              {EMPLOYEE_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            <option value="all">All Teams</option>
            {availableTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          {activeTab === 'daily' && (
            <>
              <select
                aria-label="Filter by attendance status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
              >
                <option value="all">All Statuses</option>
                {ATTENDANCE_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5">
                <label htmlFor="att-date-picker" className="text-[11px] font-medium text-[#666662]">
                  Date:
                </label>
                <input
                  id="att-date-picker"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value || ATTENDANCE_REFERENCE_TODAY)}
                  className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none"
                />
              </div>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      </section>

      {/* Active Tab Content */}
      {activeTab === 'daily' && (
        <DailyAttendanceView
          rows={dailyRows}
          attendanceRecords={attendanceRecords}
          onSelectRecord={(employee, record) => setSelectedDetail({ employee, record })}
        />
      )}

      {activeTab === 'monthly' && (
        <MonthlyAttendanceMatrix
          employees={filteredEmployees}
          attendanceRecords={attendanceRecords}
          onSelectDateCell={handleOpenCellRecord}
        />
      )}

      {activeTab === 'requests' && (
        <LeaveWfhRequestsView
          requests={filteredRequests}
          employees={visibleEmployees}
          focusRequestId={initialLeaveRequestId}
          onRequestAction={handleInitiateRequestAction}
        />
      )}

      {/* Attendance Details Drawer */}
      <AttendanceDetailsDrawer
        detail={selectedDetail}
        authToken={authToken}
        onClose={() => setSelectedDetail(null)}
      />

      {/* Export Report Modal */}
      <AttendanceExportModal
        isOpen={isExportOpen}
        employees={visibleEmployees}
        teams={visibleTeams}
        onClose={() => setIsExportOpen(false)}
        onExportDemo={handleExportDemo}
      />

      {/* Leave / WFH Confirmation Modal */}
      <LeaveRequestActionModal
        pendingAction={pendingRequestAction}
        onClose={() => setPendingRequestAction(null)}
        onConfirm={handleConfirmRequestDecision}
      />
    </div>
  );
}
