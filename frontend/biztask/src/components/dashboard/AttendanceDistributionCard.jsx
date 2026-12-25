import { IconArrowRight } from '../icons/NavIcons';
import DashboardPanel from './DashboardPanel';

/**
 * Reusable attendance distribution panel displaying Present, Absent, Leave, Half-Day, and WFH.
 */
export default function AttendanceDistributionCard({
  records,
  summary,
  onNavigateAttendance,
}) {
  return (
    <DashboardPanel
      title="Today's Attendance"
      subtitle={`${summary.workingCount} of ${summary.totalEmployees} working today`}
      action={
        <button
          type="button"
          onClick={onNavigateAttendance}
          className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] hover:border-[#292929] transition-colors duration-150 cursor-pointer"
        >
          <span>Attendance</span>
          <IconArrowRight className="w-[13px] h-[13px]" />
        </button>
      }
    >
      {/* Attendance Percentage Summary */}
      <div className="flex items-baseline justify-between gap-3 rounded-[14px] bg-[#F8F8F6] border border-[#E4E1E0] px-4 py-3">
        <div>
          <span className="block text-[11px] font-medium text-[#666662]">
            Attendance Rate
          </span>
          <span className="mt-0.5 block text-[26px] font-bold leading-tight text-[#292929]">
            {summary.attendancePercentage}%
          </span>
        </div>
        <div className="text-right">
          <span className="block text-[11px] font-medium text-[#666662]">
            Workforce
          </span>
          <span className="mt-0.5 block text-[14px] font-semibold text-[#292929]">
            {summary.totalEmployees} Total
          </span>
        </div>
      </div>

      {/* Segmented Distribution Bar */}
      <div
        aria-label="Attendance status breakdown bar"
        className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#E4E1E0]"
      >
        {records.map((item) => {
          const widthPct =
            summary.totalEmployees > 0
              ? (item.count / summary.totalEmployees) * 100
              : 0;
          return (
            <div
              key={item.key}
              style={{
                width: `${widthPct}%`,
                backgroundColor: item.color,
              }}
              title={`${item.label}: ${item.count}`}
            />
          );
        })}
      </div>

      {/* Status List */}
      <ul className="mt-3.5 space-y-2">
        {records.map((item) => {
          const pct =
            summary.totalEmployees > 0
              ? Math.round((item.count / summary.totalEmployees) * 100)
              : 0;
          return (
            <li
              key={item.key}
              className="flex items-center justify-between gap-2 rounded-[10px] px-2 py-1 hover:bg-[#F8F8F6] transition-colors duration-150"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: item.color }}
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                />
                <span className="text-[12px] font-medium text-[#292929]">
                  {item.label}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-medium text-[#6E6E6B]">
                  {pct}%
                </span>
                <span
                  style={{ backgroundColor: item.badgeBg }}
                  className="inline-flex min-w-[28px] justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#292929]"
                >
                  {item.count}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </DashboardPanel>
  );
}
