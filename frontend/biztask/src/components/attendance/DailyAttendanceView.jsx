import { useEffect, useState } from 'react';
import {
  calculateWorkingDuration,
  formatAttendanceDate,
  formatTime12hSimple,
  getSyncedEmployeeMonthData,
} from '../../data/attendanceData';
import StatusBadge from '../dashboard/StatusBadge';
import AttendanceCalendarPopover from '../employees/AttendanceCalendarPopover';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconContentCalendar, IconEye } from '../icons/NavIcons';

/**
 * Responsive Daily Attendance table (desktop/tablet) and compact cards (mobile).
 * Distinguishes Not Checked In / Unrecorded from confirmed Absent and reuses
 * AttendanceCalendarPopover per employee row.
 */
export default function DailyAttendanceView({
  rows,
  attendanceRecords,
  onSelectRecord,
}) {
  const [activeCalEmpId, setActiveCalEmpId] = useState(null);
  const [activeAnchorEl, setActiveAnchorEl] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState({ year: 2026, monthIndex: 11 });

  useEffect(() => {
    if (!activeCalEmpId) return undefined;
    const handleOutside = (e) => {
      if (
        activeAnchorEl &&
        !activeAnchorEl.contains(e.target) &&
        !e.target.closest?.('[data-attendance-popover="true"]')
      ) {
        setActiveCalEmpId(null);
        setActiveAnchorEl(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setActiveCalEmpId(null);
        setActiveAnchorEl(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [activeCalEmpId, activeAnchorEl]);

  const canPrev = calendarMonth.year > 2026 || calendarMonth.monthIndex > 0;
  const canNext = calendarMonth.year < 2026 || calendarMonth.monthIndex < 11;

  if (rows.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No attendance records found</p>
        <p className="mt-1 text-[12px] text-[#666662]">
          Adjust your search, department, team, status, or date filter.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
              <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Employee</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Department & Team</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Date</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Check-in</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Check-out</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Duration</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Daily Report</th>
              <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E1E0]/75">
            {rows.map(({ employee, record }) => {
              const duration = calculateWorkingDuration(
                record.checkIn,
                record.checkOut,
                record.status,
              );
              const isCalOpen = activeCalEmpId === employee.id;
              const monthData = isCalOpen
                ? getSyncedEmployeeMonthData(
                    employee,
                    calendarMonth.year,
                    calendarMonth.monthIndex,
                    attendanceRecords,
                  )
                : null;

              return (
                <tr key={employee.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EmployeeAvatar
                        name={employee.fullName}
                        initials={employee.initials}
                        avatarUrl={employee.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectRecord(employee, record)}
                          className="text-left text-[13px] font-semibold text-[#292929] hover:underline cursor-pointer"
                        >
                          {employee.fullName}
                        </button>
                        <p className="text-[11px] text-[#666662]">{employee.id}</p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3 text-[12px] text-[#292929]">
                    <p className="font-medium">{employee.department}</p>
                    <p className="text-[11px] text-[#666662]">{employee.teamName}</p>
                  </td>

                  <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                    {formatAttendanceDate(record.date)}
                  </td>

                  <td className="py-3 px-3 text-[12px] font-medium text-[#292929] whitespace-nowrap">
                    {formatTime12hSimple(record.checkIn)}
                  </td>

                  <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                    {formatTime12hSimple(record.checkOut)}
                  </td>

                  <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                    {duration}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge label={record.status} />
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge
                      label={record.reportStatus}
                      variant={
                        record.reportStatus === 'Submitted'
                          ? 'Approved'
                          : record.reportStatus === 'Pending'
                            ? 'Rescheduled'
                            : 'Not Required'
                      }
                    />
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectRecord(employee, record)}
                        className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        <IconEye className="w-[13px] h-[13px]" />
                        <span>View</span>
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            if (isCalOpen) {
                              setActiveCalEmpId(null);
                              setActiveAnchorEl(null);
                            } else {
                              setActiveCalEmpId(employee.id);
                              setActiveAnchorEl(e.currentTarget);
                            }
                          }}
                          aria-label={`View attendance calendar for ${employee.fullName}`}
                          aria-expanded={isCalOpen}
                          aria-haspopup="dialog"
                          title="View Attendance Calendar"
                          className={[
                            'flex h-8 w-8 items-center justify-center rounded-[6px] border transition-colors cursor-pointer',
                            isCalOpen
                              ? 'border-[#292929] bg-[#292929] text-[#F5D66F]'
                              : 'border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929]',
                          ].join(' ')}
                        >
                          <IconContentCalendar className="w-[14px] h-[14px]" />
                        </button>

                        {isCalOpen && monthData && (
                          <AttendanceCalendarPopover
                            year={calendarMonth.year}
                            monthIndex={calendarMonth.monthIndex}
                            monthData={monthData}
                            canPrev={canPrev}
                            canNext={canNext}
                            anchorEl={activeAnchorEl}
                            onPrevMonth={() => {
                              if (!canPrev) return;
                              setCalendarMonth((p) =>
                                p.monthIndex === 0
                                  ? { year: p.year - 1, monthIndex: 11 }
                                  : { year: p.year, monthIndex: p.monthIndex - 1 },
                              );
                            }}
                            onNextMonth={() => {
                              if (!canNext) return;
                              setCalendarMonth((p) =>
                                p.monthIndex === 11
                                  ? { year: p.year + 1, monthIndex: 0 }
                                  : { year: p.year, monthIndex: p.monthIndex + 1 },
                              );
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {rows.map(({ employee, record }) => {
          const duration = calculateWorkingDuration(
            record.checkIn,
            record.checkOut,
            record.status,
          );
          const isCalOpen = activeCalEmpId === employee.id;
          const monthData = isCalOpen
            ? getSyncedEmployeeMonthData(
                employee,
                calendarMonth.year,
                calendarMonth.monthIndex,
                attendanceRecords,
              )
            : null;

          return (
            <article
              key={employee.id}
              className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <EmployeeAvatar
                    name={employee.fullName}
                    initials={employee.initials}
                    avatarUrl={employee.avatarUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#292929]">
                      {employee.fullName}
                    </p>
                    <p className="truncate text-[11px] text-[#666662]">
                      {employee.id} · {employee.department}
                    </p>
                  </div>
                </div>
                <StatusBadge label={record.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#52524E]">
                <div>
                  <span className="text-[#6E6E6B]">In:</span>{' '}
                  <strong className="text-[#292929]">{formatTime12hSimple(record.checkIn)}</strong>
                </div>
                <div>
                  <span className="text-[#6E6E6B]">Out:</span>{' '}
                  <strong className="text-[#292929]">{formatTime12hSimple(record.checkOut)}</strong>
                </div>
                <div>
                  <span className="text-[#6E6E6B]">Duration:</span> {duration}
                </div>
                <div>
                  <span className="text-[#6E6E6B]">Report:</span> {record.reportStatus}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-2.5">
                <button
                  type="button"
                  onClick={() => onSelectRecord(employee, record)}
                  className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                >
                  View Attendance
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      if (isCalOpen) {
                        setActiveCalEmpId(null);
                        setActiveAnchorEl(null);
                      } else {
                        setActiveCalEmpId(employee.id);
                        setActiveAnchorEl(e.currentTarget);
                      }
                    }}
                    aria-label={`View attendance calendar for ${employee.fullName}`}
                    aria-expanded={isCalOpen}
                    aria-haspopup="dialog"
                    className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] cursor-pointer"
                  >
                    <IconContentCalendar className="w-[14px] h-[14px]" />
                  </button>

                  {isCalOpen && monthData && (
                    <AttendanceCalendarPopover
                      year={calendarMonth.year}
                      monthIndex={calendarMonth.monthIndex}
                      monthData={monthData}
                      canPrev={canPrev}
                      canNext={canNext}
                      anchorEl={activeAnchorEl}
                      onPrevMonth={() => {
                        if (!canPrev) return;
                        setCalendarMonth((p) =>
                          p.monthIndex === 0
                            ? { year: p.year - 1, monthIndex: 11 }
                            : { year: p.year, monthIndex: p.monthIndex - 1 },
                        );
                      }}
                      onNextMonth={() => {
                        if (!canNext) return;
                        setCalendarMonth((p) =>
                          p.monthIndex === 11
                            ? { year: p.year + 1, monthIndex: 0 }
                            : { year: p.year, monthIndex: p.monthIndex + 1 },
                        );
                      }}
                    />
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
