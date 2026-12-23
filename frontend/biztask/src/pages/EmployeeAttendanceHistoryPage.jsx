import { useMemo, useState } from 'react';
import { getCurrentYearMonth, getTodayDateStr } from '../utils/dateTime';
import AttendanceDetailsDrawer from '../components/attendance/AttendanceDetailsDrawer';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBadge from '../components/dashboard/StatusBadge';
import {
  IconAttendance,
  IconCheckCircle,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
} from '../components/icons/NavIcons';
import {
  calculateWorkingDuration,
  formatAttendanceDate,
  formatTime12hSimple,
  getSyncedEmployeeMonthData,
  resolveAttendanceRecord,
} from '../data/attendanceData';

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const CALENDAR_CELL_CLASSES = {
  present: 'bg-[#D7E8DC] text-[#1F4A2E] border-[#BDD7C5]',
  late: 'bg-[#FDE68A] text-[#78350F] border-[#F59E0B]/40',
  absent: 'bg-[#FBE4E4] text-[#8E2A2A] border-[#E9C1C1]',
  leave: 'bg-[#F5D66F]/85 text-[#292929] border-[#E7C658]',
  wfh: 'bg-[#CBD9E6] text-[#1F3448] border-[#B8C9DA]',
  halfDay: 'bg-[#FCE1C8] text-[#9A4A12] border-[#ECC5A1]',
  holiday: 'bg-[#E5D9E9] text-[#4C1D95] border-[#D5C5DB]',
  weekly_off: 'bg-[#E4E1E0]/85 text-[#666662] border-[#E4E1E0]',
  upcoming: 'bg-[#F8F8F6] text-[#8A8A85] border-[#E4E1E0]/70',
};

const LEGEND_ITEMS = [
  { label: 'Present', dotClass: 'bg-[#5FA878]' },
  { label: 'Late', dotClass: 'bg-[#D97706]' },
  { label: 'Absent', dotClass: 'bg-[#D95353]' },
  { label: 'Leave', dotClass: 'bg-[#E5B82A]' },
  { label: 'WFH', dotClass: 'bg-[#6F9CC9]' },
  { label: 'Half-Day', dotClass: 'bg-[#E08A3C]' },
  { label: 'Holiday', dotClass: 'bg-[#9E82B3]' },
  { label: 'Weekly Off', dotClass: 'bg-[#9E9E99]' },
];

/**
 * Portal 04 — Employee Attendance History Module (Phase 4.2).
 * Reuses synchronized monthly attendance data and AttendanceDetailsDrawer;
 * never classifies upcoming dates, weekly offs, or unrecorded dates as Absent.
 */
export default function EmployeeAttendanceHistoryPage({
  user,
  authToken = '',
  serverToday = null,
  employees = [],
  attendanceRecords = {},
  embedded = false,
}) {
  const employeeId = user?.linkedEmployeeId || 'EMP-1021';
  const employeeName = user?.name || 'Karan Nair';

  const employeeObj = useMemo(
    () =>
      employees.find((e) => e.id === employeeId) || {
        id: employeeId,
        fullName: employeeName,
        initials: user?.initials || 'KN',
        department: user?.department || 'Creative & Content',
        teamName: user?.teamName || 'Brand Studio',
      },
    [employees, employeeId, employeeName, user],
  );

  const [monthState, setMonthState] = useState(() => {
    if (serverToday && /^\d{4}-\d{2}-\d{2}$/.test(serverToday)) {
      const [y, m] = serverToday.split('-').map(Number);
      return { year: y, monthIndex: m - 1 };
    }
    return getCurrentYearMonth();
  });
  const [selectedDetail, setSelectedDetail] = useState(null);

  const { year, monthIndex } = monthState;
  const effectiveToday =
    serverToday && /^\d{4}-\d{2}-\d{2}$/.test(serverToday) ? serverToday : getTodayDateStr();
  const [maxYear, maxMonth] = effectiveToday.split('-').map(Number);
  const canPrev = year > 2020 || monthIndex > 0;
  const canNext = year < maxYear || (year === maxYear && monthIndex < maxMonth - 1);

  const monthData = useMemo(
    () => getSyncedEmployeeMonthData(employeeObj, year, monthIndex, attendanceRecords),
    [employeeObj, year, monthIndex, attendanceRecords],
  );

  const loggedTotal =
    monthData.present +
    monthData.wfh +
    monthData.halfDay +
    monthData.leave +
    monthData.absent;

  const attendanceRate =
    loggedTotal > 0
      ? Math.round(
          ((monthData.present + monthData.wfh + monthData.halfDay * 0.5) / loggedTotal) *
            100,
        )
      : 0;

  const firstDayOfWeek = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const leadingBlanks = Array.from({ length: firstDayOfWeek }, (_, i) => `b-${i}`);

  const dateRows = useMemo(() => {
    return [...monthData.days]
      .reverse()
      .map(({ day }) => {
        const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const record = resolveAttendanceRecord(employeeObj, dateStr, attendanceRecords);
        return { day, dateStr, record };
      })
      .filter(({ record }) => record.status !== 'Unrecorded');
  }, [monthData.days, year, monthIndex, employeeObj, attendanceRecords]);

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header & Month/Year Navigation */}
      <section
        aria-label="Attendance History header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          {!embedded && (
            <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
              Attendance History
            </h2>
          )}
          <p className={embedded ? 'text-[12px] text-[#666662]' : 'mt-1 text-[12px] text-[#666662]'}>
            Monthly attendance rate, color-coded calendar, and date-wise check-in/out logs.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() =>
              canPrev &&
              setMonthState((p) =>
                p.monthIndex === 0
                  ? { year: p.year - 1, monthIndex: 11 }
                  : { year: p.year, monthIndex: p.monthIndex - 1 },
              )
            }
            aria-label="Previous month"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] disabled:opacity-40 cursor-pointer"
          >
            <IconChevronLeft className="w-[14px] h-[14px]" />
          </button>
          <span className="min-w-[125px] text-center text-[13px] font-semibold text-[#292929]">
            {monthData.monthLabel}
          </span>
          <button
            type="button"
            disabled={!canNext}
            onClick={() =>
              canNext &&
              setMonthState((p) =>
                p.monthIndex === 11
                  ? { year: p.year + 1, monthIndex: 0 }
                  : { year: p.year, monthIndex: p.monthIndex + 1 },
              )
            }
            aria-label="Next month"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] disabled:opacity-40 cursor-pointer"
          >
            <IconChevronRight className="w-[14px] h-[14px]" />
          </button>
        </div>
      </section>

      {/* Summary KPI Cards */}
      <section
        aria-label="Monthly attendance summary"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-[12px]"
      >
        <KpiCard
          title="Attendance Rate"
          value={loggedTotal > 0 ? `${attendanceRate}%` : '—'}
          subtitle={monthData.monthLabel}
          tone="beige"
          icon={<IconCheckCircle className="w-[17px] h-[17px]" />}
        />
        <KpiCard
          title="Present"
          value={monthData.present}
          subtitle="Office check-ins"
          tone="green"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
        />
        <KpiCard
          title="WFH"
          value={monthData.wfh}
          subtitle="Remote work days"
          tone="blue"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
        />
        <KpiCard
          title="Half-Day"
          value={monthData.halfDay}
          subtitle="Partial shifts"
          tone="orange"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
        />
        <KpiCard
          title="Leave"
          value={monthData.leave}
          subtitle="Approved leave"
          tone="yellow"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
        />
        <KpiCard
          title="Absent"
          value={monthData.absent}
          subtitle="Confirmed absences"
          tone="rose"
          icon={<IconAttendance className="w-[17px] h-[17px]" />}
        />
      </section>

      {/* Color-Coded Monthly Calendar + Date-wise Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px] items-start">
        <section className="lg:col-span-5 rounded-[16px] border border-[#E4E1E0] bg-white p-4 space-y-3">
          <h3 className="text-[15px] font-semibold text-[#292929]">
            {monthData.monthLabel} Calendar
          </h3>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((wd) => (
              <span key={wd} className="text-[11px] font-medium text-[#7A7A76] py-1">
                {wd}
              </span>
            ))}
            {leadingBlanks.map((b) => (
              <span key={b} aria-hidden="true" className="h-[34px]" />
            ))}
            {monthData.days.map(({ day, status, recordStatus }) => {
              const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              return (
                <button
                  key={day}
                  type="button"
                  title={`${monthData.monthLabel} ${day}: ${recordStatus}`}
                  onClick={() => {
                    const rec = resolveAttendanceRecord(employeeObj, dateStr, attendanceRecords);
                    setSelectedDetail({ employee: employeeObj, record: rec });
                  }}
                  className={[
                    'flex h-[34px] items-center justify-center rounded-[9px] border text-[12px] font-medium cursor-pointer hover:opacity-85',
                    CALENDAR_CELL_CLASSES[status] || CALENDAR_CELL_CLASSES.upcoming,
                  ].join(' ')}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-[#E4E1E0] pt-3 text-[11px] text-[#52524E]">
            {LEGEND_ITEMS.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${item.dotClass}`} />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-[16px] border border-[#E4E1E0] bg-white overflow-hidden">
          <div className="border-b border-[#E4E1E0] px-4 py-3">
            <h3 className="text-[15px] font-semibold text-[#292929]">
              Date-wise Attendance Records ({dateRows.length})
            </h3>
            <p className="text-[11px] text-[#666662]">
              Click any record to view check-in/out timestamps, duration, and 24h photo retention status.
            </p>
          </div>

          <div className="max-h-[420px] overflow-y-auto overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
                  <th className="py-2.5 px-4 text-[11px] font-medium text-[#6E6E6B]">Date</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Check-in</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Check-out</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Duration</th>
                  <th className="py-2.5 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75 text-[12px]">
                {dateRows.map(({ dateStr, record }) => (
                  <tr key={dateStr} className="hover:bg-[#F8F8F6]/75">
                    <td className="py-2.5 px-4 font-medium text-[#292929] whitespace-nowrap">
                      {formatAttendanceDate(dateStr)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusBadge label={record.status} />
                    </td>
                    <td className="py-2.5 px-3 text-[#292929] whitespace-nowrap">
                      {formatTime12hSimple(record.checkIn)}
                    </td>
                    <td className="py-2.5 px-3 text-[#52524E] whitespace-nowrap">
                      {formatTime12hSimple(record.checkOut)}
                    </td>
                    <td className="py-2.5 px-3 text-[#52524E] whitespace-nowrap">
                      {calculateWorkingDuration(record.checkIn, record.checkOut, record.status)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedDetail({ employee: employeeObj, record })}
                        className="inline-flex h-[28px] items-center gap-1 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        <IconEye className="w-[12px] h-[12px]" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <AttendanceDetailsDrawer
        detail={selectedDetail}
        authToken={authToken}
        onClose={() => setSelectedDetail(null)}
      />
    </div>
  );
}
