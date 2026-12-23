import { useEffect, useMemo, useState } from 'react';
import { addDaysToDateStr, getMonthRange, getTodayDateStr } from '../../utils/dateTime';
import { EMPLOYEE_DEPARTMENTS } from '../../data/employeeManagementData';
import { IconClose, IconUpload } from '../icons/NavIcons';

/**
 * Attendance Export Report modal for backend ExcelJS (.xlsx) and PDFKit (.pdf) downloads.
 */
export default function AttendanceExportModal({
  isOpen,
  employees,
  teams,
  onClose,
  onExportDemo,
}) {
  if (!isOpen) return null;
  return (
    <AttendanceExportModalContent
      employees={employees}
      teams={teams}
      onClose={onClose}
      onExportDemo={onExportDemo}
    />
  );
}

function AttendanceExportModalContent({ employees, teams, onClose, onExportDemo }) {
  const today = getTodayDateStr();
  const [period, setPeriod] = useState('weekly'); // 'weekly' | 'monthly'
  const [startDate, setStartDate] = useState(() => addDaysToDateStr(today, -6));
  const [endDate, setEndDate] = useState(today);
  const [department, setDepartment] = useState('all');
  const [teamId, setTeamId] = useState('all');
  const [employeeId, setEmployeeId] = useState('all');
  const [format, setFormat] = useState('xlsx'); // 'xlsx' | 'pdf'
  const [error, setError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const filteredTeams = useMemo(() => {
    if (department === 'all') return teams;
    return teams.filter((t) => t.department === department);
  }, [teams, department]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (department !== 'all' && emp.department !== department) return false;
      if (teamId !== 'all' && emp.teamId !== teamId) return false;
      return true;
    });
  }, [employees, department, teamId]);

  const handlePeriodChange = (nextPeriod) => {
    setPeriod(nextPeriod);
    const currentToday = getTodayDateStr();
    if (nextPeriod === 'weekly') {
      setStartDate(addDaysToDateStr(currentToday, -6));
      setEndDate(currentToday);
    } else {
      setStartDate(getMonthRange(currentToday).startDate);
      setEndDate(currentToday);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate || endDate < startDate) {
      setError('Select a valid date range where End Date is on or after Start Date.');
      return;
    }

    const scopeCount = employeeId === 'all' ? filteredEmployees.length : 1;
    setIsExporting(true);
    setError('');
    try {
      const succeeded = await onExportDemo({
        period,
        startDate,
        endDate,
        department,
        teamId,
        employeeId,
        format,
        scopeCount,
      });
      if (succeeded) onClose();
      else setError('Unable to download the report. Check the attendance notice and try again.');
    } catch (submitError) {
      setError(submitError.message || 'Unable to download the report.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export Attendance Report"
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[500px] rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] pb-3">
          <div>
            <h3 className="text-[17px] font-semibold text-[#292929]">Export Attendance Report</h3>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Download an attendance report for the selected period and employee scope.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        {/* Period Toggle */}
        <div>
          <span className="block text-[12px] font-medium text-[#292929] mb-1.5">Report Period</span>
          <div className="grid grid-cols-2 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-1">
            {[
              { id: 'weekly', label: 'Weekly Report' },
              { id: 'monthly', label: 'Monthly Report' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePeriodChange(opt.id)}
                className={[
                  'h-[32px] rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer',
                  period === opt.id ? 'bg-[#292929] text-white' : 'text-[#52524E] hover:text-[#292929]',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date Range */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="exp-start" className="block text-[12px] font-medium text-[#292929] mb-1">
              From Date
            </label>
            <input
              id="exp-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setError('');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="exp-end" className="block text-[12px] font-medium text-[#292929] mb-1">
              To Date
            </label>
            <input
              id="exp-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setError('');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            />
          </div>
        </div>

        {/* Scope Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="exp-dept" className="block text-[12px] font-medium text-[#292929] mb-1">
              Department
            </label>
            <select
              id="exp-dept"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setTeamId('all');
                setEmployeeId('all');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            >
              <option value="all">All Departments</option>
              {EMPLOYEE_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="exp-team" className="block text-[12px] font-medium text-[#292929] mb-1">
              Team
            </label>
            <select
              id="exp-team"
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setEmployeeId('all');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
            >
              <option value="all">All Teams</option>
              {filteredTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="exp-emp" className="block text-[12px] font-medium text-[#292929] mb-1">
            Employee Selection
          </label>
          <select
            id="exp-emp"
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
          >
            <option value="all">All Matching Employees ({filteredEmployees.length})</option>
            {filteredEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.id})
              </option>
            ))}
          </select>
        </div>

        {/* Output Format */}
        <div>
          <span className="block text-[12px] font-medium text-[#292929] mb-1.5">Export Format</span>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'xlsx', title: 'Excel (.xlsx)', subtitle: 'Spreadsheet report' },
              { id: 'pdf', title: 'PDF (.pdf)', subtitle: 'Printable report' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                disabled={isExporting}
                aria-pressed={format === opt.id}
                className={[
                  'rounded-[12px] border p-2.5 text-left transition-colors cursor-pointer',
                  format === opt.id
                    ? 'border-[#292929] bg-[#F5D66F]/30'
                    : 'border-[#E4E1E0] bg-[#F8F8F6] hover:border-[#292929]/50',
                ].join(' ')}
              >
                <p className="text-[12px] font-semibold text-[#292929]">{opt.title}</p>
                <p className="text-[10px] text-[#52524E]">{opt.subtitle}</p>
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-[11px] text-[#8E2A2A]">{error}</p>}

        <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[11px] text-[#52524E]">
          The report will download using the selected format and filters.
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            <IconUpload className="w-[13px] h-[13px] text-[#F5D66F]" />
            <span>{isExporting ? 'Preparing…' : `Prepare ${format.toUpperCase()} Report`}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
