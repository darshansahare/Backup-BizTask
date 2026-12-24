import { useEffect, useMemo, useState } from 'react';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBadge from '../components/dashboard/StatusBadge';
import {
  IconArrowRight,
  IconAttendance,
  IconCheckCircle,
  IconClose,
  IconEye,
  IconPaperclip,
  IconReviews,
  IconTrash,
} from '../components/icons/NavIcons';
import DailyReportDetailsDrawer from '../components/reviews/DailyReportDetailsDrawer';
import {
  formatAttendanceDate,
  resolveAttendanceRecord,
} from '../data/attendanceData';
import { getPersonalTasksForUser } from '../data/taskManagementData';
import {
  fetchMyDailyReports,
  submitDailyReport as submitDailyReportApi,
} from '../services/dailyReportService';

function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const getIndiaDate = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${value.year}-${value.month}-${value.day}`;
};

const formatIndiaSubmissionDateTime = (value) => value
  ? new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium',
    }).format(new Date(value))
  : '';

const formatIndiaSubmissionDate = (value) => value
  ? new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', dateStyle: 'medium',
    }).format(new Date(value))
  : '';

/**
 * Portal 04 — Employee Daily Work Report Module (Phase 4.2).
 * Connects submitted reports directly with Attendance (unlocking manual checkout),
 * Team Lead Daily Reports, Super Admin/Admin Reviews & Reports, and Employee Dashboard.
 */
export default function EmployeeDailyReportPage({
  user,
  authToken = '',
  serverToday = null,
  checkoutPromptNotice = '',
  employees = [],
  tasks = [],
  attendanceRecords = {},
  onAttendanceRecordsChange,
  submittedReportsByKey = {},
  onSaveSubmittedReport,
  onNavigate,
  onLogActivity,
}) {
  const effectiveToday = serverToday || getIndiaDate();
  const employeeId = user?.linkedEmployeeId || '';
  const employeeName = user?.name || 'Employee';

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

  const personalTasks = useMemo(
    () => getPersonalTasksForUser(tasks, employeeName),
    [tasks, employeeName],
  );

  const reportDate = effectiveToday;
  const [selectedTaskIds, setSelectedTaskIds] = useState(() =>
    personalTasks.filter((t) => t.status !== 'Pending').slice(0, 2).map((t) => t.id),
  );
  const [completedActivitiesText, setCompletedActivitiesText] = useState('');
  const [workInProgress, setWorkInProgress] = useState('');
  const [progressUpdates, setProgressUpdates] = useState('');
  const [challenges, setChallenges] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [draftsByDate, setDraftsByDate] = useState({});
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(checkoutPromptNotice || null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedHistoryReport, setSelectedHistoryReport] = useState(null);

  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    fetchMyDailyReports(authToken)
      .then((reports) => {
        if (cancelled) return;
        reports.forEach((rep) => {
          const key = `${rep.employeeId}_${rep.reportDate}`;
          onSaveSubmittedReport?.(key, {
            ...rep,
            reportStatus: rep.status || 'Submitted',
          });
        });
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load daily reports:', err.message);
          setFeedback?.({ tone: 'error', message: err.message || 'Failed to load daily reports.' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const todayAttRecord = useMemo(
    () =>
      resolveAttendanceRecord(
        employeeObj,
        effectiveToday,
        attendanceRecords,
      ),
    [employeeObj, effectiveToday, attendanceRecords],
  );

  const selectedDateKey = `${employeeId}_${reportDate}`;
  const isAlreadySubmittedForDate =
    Boolean(submittedReportsByKey[selectedDateKey]) ||
    resolveAttendanceRecord(employeeObj, reportDate, attendanceRecords).reportStatus === 'Submitted';

  const reportHistory = useMemo(() => {
    return Object.values(submittedReportsByKey)
      .filter((report) => report.employeeId === employeeId && report.submittedAt)
      .sort((left, right) => new Date(right.submittedAt) - new Date(left.submittedAt));
  }, [employeeId, submittedReportsByKey]);

  const submittedCount = reportHistory.filter((r) => r.reportStatus === 'Submitted').length;

  const toggleTaskSelection = (taskId) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    );
    if (errors.completed) setErrors((er) => ({ ...er, completed: undefined }));
  };

  const handleAttachmentAdd = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachments((prev) => [
      ...prev,
      { id: `att-${Date.now()}`, name: file.name, size: formatFileSize(file.size) },
    ]);
    e.target.value = '';
  };

  const handleSaveDraft = () => {
    setDraftsByDate((prev) => ({
      ...prev,
      [reportDate]: {
        selectedTaskIds,
        completedActivitiesText,
        workInProgress,
        progressUpdates,
        challenges,
        additionalNotes,
        attachments,
      },
    }));
    setNotice(
      `Draft saved for ${formatAttendanceDate(reportDate)}. Submit your report to unlock shift checkout.`,
    );
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const nextErrors = {};
    const activityLines = completedActivitiesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (selectedTaskIds.length === 0 && activityLines.length === 0) {
      nextErrors.completed = 'Select at least one task or enter completed activities.';
    }
    if (!workInProgress.trim()) {
      nextErrors.workInProgress = 'Describe your current work in progress.';
    }
    if (!progressUpdates.trim()) {
      nextErrors.progressUpdates = 'Provide a brief progress update.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const linkedTasks = personalTasks.filter((t) => selectedTaskIds.includes(t.id));
    const activities = [
      ...linkedTasks.map((t) => `${t.id}: ${t.title}`),
      ...activityLines,
    ];

    let reportRecord = {
      id: `DR-${employeeId}-${reportDate}`,
      employeeId,
      employeeName,
      employeeInitials: employeeObj.initials,
      employeeAvatarUrl: employeeObj.avatarUrl || null,
      designation: employeeObj.designation || 'Team Member',
      department: employeeObj.department,
      teamName: employeeObj.teamName,
      reportDate,
      reportStatus: 'Submitted',
      completedTaskCount: linkedTasks.filter((t) => t.status === 'Completed').length || linkedTasks.length,
      relatedTasks: linkedTasks,
      completedActivities: activities,
      workInProgress: workInProgress.trim(),
      progressUpdates: [
        progressUpdates.trim(),
        additionalNotes.trim() ? `Notes: ${additionalNotes.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      challenges: challenges.trim(),
      attachments,
      leadNotes: '',
      checkoutBlockedNote: 'Daily report submitted; manual checkout permitted.',
    };

    if (authToken) {
      setIsSubmitting(true);
      try {
        const res = await submitDailyReportApi(authToken, {
          reportDate,
          completedTasks: linkedTasks.map((t) => ({ id: t.id, title: t.title, status: t.status })),
          completedActivities: activities,
          workInProgress: workInProgress.trim(),
          progressUpdates: progressUpdates.trim(),
          challenges: challenges.trim(),
          additionalNotes: additionalNotes.trim(),
          attachments,
        });
        if (res?.report) {
          reportRecord = {
            ...reportRecord,
            id: res.report.id,
            reportDate: res.report.reportDate,
            submittedAt: res.report.submittedAt,
          };
        }
      } catch (err) {
        setErrors({ submit: err.message || 'Failed to submit Daily Work Report.' });
        setIsSubmitting(false);
        return;
      } finally {
        setIsSubmitting(false);
      }
    }

    const submittedDateKey = `${employeeId}_${reportRecord.reportDate}`;
    onSaveSubmittedReport?.(submittedDateKey, reportRecord);

    onAttendanceRecordsChange((prev) => ({
      ...prev,
      [submittedDateKey]: {
        ...(prev[submittedDateKey] || resolveAttendanceRecord(employeeObj, reportRecord.reportDate, prev)),
        key: submittedDateKey,
        employeeId,
        date: reportRecord.reportDate,
        reportStatus: 'Submitted',
        sourceNote: 'Daily Work Report submitted; manual checkout permitted.',
      },
    }));

    onLogActivity?.({
      module: 'Reviews & Reports',
      moduleRouteId: 'daily-reports',
      activityType: 'Daily Report',
      actionDescription: `${employeeName} submitted Daily Work Report for ${formatAttendanceDate(reportRecord.reportDate)}.`,
      relatedEntityId: reportRecord.id,
      outcome: 'Success',
    });

    setNotice(
      `Daily Work Report submitted for ${formatAttendanceDate(reportRecord.reportDate)}. Manual checkout is now unlocked in Attendance.`,
    );
    setErrors({});
  };

  const hasDraft = Boolean(draftsByDate[reportDate]);

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header */}
      <section
        aria-label="Daily Work Report header"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            Daily Work Report
          </h2>
          <p className="mt-1 text-[12px] text-[#666662]">
            Submit your daily tasks, progress, and blockers. Required prior to manual shift checkout.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="inline-flex h-[36px] shrink-0 items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer self-start sm:self-auto"
        >
          <span>Go to Attendance</span>
          <IconArrowRight className="w-[14px] h-[14px]" />
        </button>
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
            className="hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* Summary KPIs */}
      <section
        aria-label="Daily report summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-[16px]"
      >
        <KpiCard
          title="Today's Report"
          value={todayAttRecord.reportStatus}
          subtitle={
            todayAttRecord.reportStatus === 'Submitted'
              ? 'Checkout unlocked'
              : 'Submit to unlock checkout'
          }
          tone={todayAttRecord.reportStatus === 'Submitted' ? 'green' : 'yellow'}
          icon={<IconReviews className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Reports Submitted"
          value={submittedCount}
          subtitle="Recent working days"
          tone="blue"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Reminder Policy"
          value="7:00 PM"
          subtitle="Backend WhatsApp alert if pending"
          tone="beige"
          icon={<IconAttendance className="w-[18px] h-[18px]" />}
        />
      </section>

      {/* Report Form + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px] items-start">
        <form
          onSubmit={handleSubmitReport}
          className="lg:col-span-7 rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4 text-[12px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E1E0] pb-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[#292929]">
                Submit Work Report
              </h3>
              <p className="text-[11px] text-[#666662]">
                {hasDraft ? 'Draft saved for selected date.' : 'Select tasks and summarize today’s work.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="emp-dr-date" className="text-[11px] font-medium text-[#666662]">
                Date:
              </label>
              <input
                id="emp-dr-date"
                type="date"
                value={authToken ? effectiveToday : reportDate}
                max={effectiveToday}
                disabled
                className="h-[34px] rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929]"
              />
            </div>
          </div>

          {isAlreadySubmittedForDate && (
            <div className="rounded-[12px] border border-[#C3DEC9] bg-[#D7E8DC]/45 px-3.5 py-2.5 text-[12px] text-[#1F4A2E]">
              Report already submitted for {formatAttendanceDate(reportDate)}.
            </div>
          )}

          {/* Assigned Tasks Selector */}
          <div className="space-y-1.5">
            <span className="block font-medium text-[#292929]">
              Completed / Worked-On Tasks
            </span>
            <div className="max-h-[150px] overflow-y-auto space-y-1.5 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/60 p-2.5">
              {personalTasks.map((t) => {
                const checked = selectedTaskIds.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-[8px] bg-white px-2.5 py-1.5 border border-[#E4E1E0]/75 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTaskSelection(t.id)}
                        className="h-3.5 w-3.5 accent-[#292929]"
                      />
                      <span className="truncate font-medium text-[#292929]">
                        {t.id} · {t.title}
                      </span>
                    </span>
                    <StatusBadge label={t.status} className="shrink-0" />
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="dr-activities" className="block font-medium text-[#292929] mb-1">
              Completed Activities (one per line)
            </label>
            <textarea
              id="dr-activities"
              rows={2}
              value={completedActivitiesText}
              onChange={(e) => {
                setCompletedActivitiesText(e.target.value);
                if (errors.completed) setErrors((er) => ({ ...er, completed: undefined }));
              }}
              placeholder="e.g., Exported 2x PNG carousel frames and validated mobile contrast..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.completed && (
              <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.completed}</p>
            )}
          </div>

          <div>
            <label htmlFor="dr-wip" className="block font-medium text-[#292929] mb-1">
              Work in Progress <span className="text-[#8E2A2A]">*</span>
            </label>
            <textarea
              id="dr-wip"
              rows={2}
              value={workInProgress}
              onChange={(e) => {
                setWorkInProgress(e.target.value);
                if (errors.workInProgress) setErrors((er) => ({ ...er, workInProgress: undefined }));
              }}
              placeholder="Tasks or deliverables currently underway..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.workInProgress && (
              <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.workInProgress}</p>
            )}
          </div>

          <div>
            <label htmlFor="dr-progress" className="block font-medium text-[#292929] mb-1">
              Progress Updates <span className="text-[#8E2A2A]">*</span>
            </label>
            <textarea
              id="dr-progress"
              rows={2}
              value={progressUpdates}
              onChange={(e) => {
                setProgressUpdates(e.target.value);
                if (errors.progressUpdates) setErrors((er) => ({ ...er, progressUpdates: undefined }));
              }}
              placeholder="Summarize milestone progress and ETA..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.progressUpdates && (
              <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.progressUpdates}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="dr-challenges" className="block font-medium text-[#292929] mb-1">
                Challenges / Blockers
              </label>
              <textarea
                id="dr-challenges"
                rows={2}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                placeholder="Any dependencies or blockers..."
                className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[#292929] focus:border-[#292929] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="dr-notes" className="block font-medium text-[#292929] mb-1">
                Additional Notes
              </label>
              <textarea
                id="dr-notes"
                rows={2}
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                placeholder="Optional handoff notes..."
                className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[#292929] focus:border-[#292929] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Attachments */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#292929]">Optional Attachments</span>
              <label className="inline-flex h-[32px] items-center gap-1.5 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer">
                <IconPaperclip className="w-[13px] h-[13px]" />
                <span>Attach File</span>
                <input type="file" onChange={handleAttachmentAdd} className="sr-only" />
              </label>
            </div>
            {attachments.length > 0 && (
              <ul className="space-y-1">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-medium text-[#292929]">
                      {att.name} ({att.size})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      aria-label={`Remove ${att.name}`}
                      className="text-[#8E2A2A] cursor-pointer"
                    >
                      <IconTrash className="w-[13px] h-[13px]" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E1E0] pt-3.5">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="submit"
              disabled={isAlreadySubmittedForDate}
              className="h-[36px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              {isAlreadySubmittedForDate ? 'Submitted' : 'Submit Report'}
            </button>
          </div>
        </form>

        {/* Report History */}
        <section className="lg:col-span-5 rounded-[16px] border border-[#E4E1E0] bg-white p-4 space-y-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[#292929]">Report History</h3>
            <p className="text-[11px] text-[#666662]">
              Submitted daily work reports and Team Lead review notes.
            </p>
          </div>

          <ul className="divide-y divide-[#E4E1E0]/80">
            {reportHistory.map((rep) => (
              <li
                key={rep.id}
                className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-[12px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[#292929]">
                      {formatIndiaSubmissionDate(rep.submittedAt)}
                    </span>
                    <StatusBadge
                      label={rep.reportStatus}
                      variant={
                        rep.reportStatus === 'Submitted'
                          ? 'Approved'
                          : rep.reportStatus === 'Pending'
                            ? 'Rescheduled'
                            : 'Missing'
                      }
                    />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#666662]">
                    Submitted {formatIndiaSubmissionDateTime(rep.submittedAt)} IST
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedHistoryReport(rep)}
                  className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                >
                  <IconEye className="w-[12px] h-[12px]" />
                  <span>View</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Reused Daily Report Details Drawer (Employee read-only view) */}
      <DailyReportDetailsDrawer
        report={selectedHistoryReport}
        savedLeadNote={selectedHistoryReport?.leadNotes || ''}
        readOnlyReview
        onClose={() => setSelectedHistoryReport(null)}
      />
    </div>
  );
}
