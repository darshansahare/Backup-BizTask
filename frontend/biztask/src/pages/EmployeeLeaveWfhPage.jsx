import { useMemo, useState } from 'react';
import { getTodayDateStr } from '../utils/dateTime';
import { submitLeaveRequest } from '../services/attendanceService';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBadge from '../components/dashboard/StatusBadge';
import {
  IconAttendance,
  IconCalendar,
  IconCheckCircle,
  IconClose,
  IconPaperclip,
  IconTrash,
} from '../components/icons/NavIcons';
import { formatAttendanceDate } from '../data/attendanceData';

function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart <= bEnd && bStart <= aEnd;
}

/**
 * Portal 04 — Employee Leave & WFH Module (Phase 4.2).
 * Allows submitting Leave or WFH requests (with optional Half-Day & attachment),
 * validates dates and overlaps, and displays request history without self-approval.
 */
export default function EmployeeLeaveWfhPage({
  user,
  authToken = '',
  serverToday = null,
  leaveRequests = [],
  onLeaveRequestsChange,
  onLogActivity,
  onNotifyApprover,
  embedded = false,
}) {
  const employeeId = user?.linkedEmployeeId || '';
  const employeeName = user?.name || 'Employee';
  const effectiveToday = serverToday || getTodayDateStr();

  const [requestType, setRequestType] = useState('Leave'); // 'Leave' | 'WFH'
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [startDate, setStartDate] = useState(effectiveToday);
  const [endDate, setEndDate] = useState(effectiveToday);
  const [reason, setReason] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const myRequests = useMemo(
    () => (employeeId ? leaveRequests.filter((r) => r.employeeId === employeeId) : leaveRequests),
    [leaveRequests, employeeId],
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return myRequests;
    return myRequests.filter((r) => r.status === statusFilter);
  }, [myRequests, statusFilter]);

  const counts = useMemo(
    () => ({
      total: myRequests.length,
      pending: myRequests.filter((r) => r.status === 'Pending').length,
      approved: myRequests.filter((r) => r.status === 'Approved').length,
      rejected: myRequests.filter((r) => r.status === 'Rejected').length,
    }),
    [myRequests],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError('');
    setNotice(null);
    const nextErrors = {};
    const effectiveEnd = isHalfDay ? startDate : endDate;

    if (!startDate) nextErrors.startDate = 'Select a start date.';
    else if (startDate < effectiveToday) {
      nextErrors.startDate = 'Start date cannot be in the past.';
    }
    if (!effectiveEnd) nextErrors.endDate = 'Select an end date.';
    if (startDate && effectiveEnd && effectiveEnd < startDate) {
      nextErrors.endDate = 'End date cannot be earlier than start date.';
    }
    if (!reason.trim() || reason.trim().length < 5) {
      nextErrors.reason = 'Enter a brief reason (at least 5 characters).';
    }

    if (startDate && effectiveEnd && effectiveEnd >= startDate) {
      const overlap = myRequests.find(
        (r) =>
          r.status !== 'Rejected' &&
          rangesOverlap(startDate, effectiveEnd, r.startDate, r.endDate),
      );
      if (overlap) {
        nextErrors.overlap = `Overlaps with existing ${overlap.status.toLowerCase()} request ${overlap.id} (${overlap.startDate} to ${overlap.endDate}).`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (!authToken) {
      setSubmitError('Authentication is required to submit a Leave or WFH request.');
      return;
    }

    const resolvedType = requestType === 'Leave' && isHalfDay ? 'Half-Day' : requestType;
    setIsSubmitting(true);
    try {
      const savedRequest = await submitLeaveRequest(authToken, {
        type: resolvedType,
        startDate,
        endDate: effectiveEnd,
        reason: reason.trim(),
      });

      onLeaveRequestsChange?.((prev) => [
        savedRequest,
        ...prev.filter((r) => r.id !== savedRequest.id),
      ]);

      onNotifyApprover?.({
        category: 'Leave & WFH',
        title: `New ${resolvedType} request: ${savedRequest.id}`,
        detail: `${employeeName} requested ${resolvedType} (${startDate} to ${effectiveEnd}).`,
        moduleRouteId: 'attendance',
        relatedRecordId: savedRequest.id,
        iconName: 'attendance',
      });

      onLogActivity?.({
        module: 'Attendance & Leave',
        moduleRouteId: 'attendance',
        activityType: 'Attendance',
        actionDescription: `${employeeName} submitted ${resolvedType} request ${savedRequest.id} (${startDate} – ${effectiveEnd}).`,
        relatedEntityId: savedRequest.id,
        outcome: 'Success',
      });

      setReason('');
      setAttachment(null);
      setIsHalfDay(false);
      setErrors({});
      setNotice(
        `Submitted ${savedRequest.requestType || resolvedType} request ${savedRequest.id}. Status is Pending until Team Lead or Admin approval.`,
      );
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit leave/WFH request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Header */}
      {!embedded && (
        <section aria-label="Leave and WFH header" className="min-w-0">
          <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
            Leave &amp; WFH
          </h2>
          <p className="mt-1 text-[12px] text-[#666662]">
            Submit leave or work-from-home requests and track approval outcomes. Attendance updates only after authorized approval.
          </p>
        </section>
      )}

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
        aria-label="Leave and WFH summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="Total Requests"
          value={counts.total}
          subtitle="Submitted by you"
          tone="blue"
          icon={<IconCalendar className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('all')}
        />
        <KpiCard
          title="Pending"
          value={counts.pending}
          subtitle="Awaiting Team Lead / Admin"
          tone="yellow"
          icon={<IconAttendance className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Pending')}
        />
        <KpiCard
          title="Approved"
          value={counts.approved}
          subtitle="Synced to attendance"
          tone="green"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Approved')}
        />
        <KpiCard
          title="Rejected"
          value={counts.rejected}
          subtitle="Declined requests"
          tone="rose"
          icon={<IconClose className="w-[18px] h-[18px]" />}
          onClick={() => setStatusFilter('Rejected')}
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[16px] items-start">
        {/* Request Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4 text-[12px]"
        >
          <div className="border-b border-[#E4E1E0] pb-3">
            <h3 className="text-[15px] font-semibold text-[#292929]">New Request</h3>
            <p className="text-[11px] text-[#666662]">
              Employees cannot self-approve requests. Overlapping active dates are blocked.
            </p>
          </div>

          <div>
            <span className="block font-medium text-[#292929] mb-1.5">Request Type *</span>
            <div className="grid grid-cols-2 gap-2">
              {['Leave', 'WFH'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setRequestType(t);
                    if (t === 'WFH') setIsHalfDay(false);
                  }}
                  className={[
                    'h-[36px] rounded-[12px] border text-[12px] font-medium cursor-pointer',
                    requestType === t
                      ? 'border-[#292929] bg-[#292929] text-[#F5D66F]'
                      : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#292929]',
                  ].join(' ')}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {requestType === 'Leave' && (
            <label className="flex items-center gap-2 rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isHalfDay}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsHalfDay(checked);
                  if (checked) setEndDate(startDate);
                }}
                className="h-3.5 w-3.5 accent-[#292929]"
              />
              <span className="font-medium text-[#292929]">Half-Day Leave (single date)</span>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lw-start" className="block font-medium text-[#292929] mb-1">
                Start Date *
              </label>
              <input
                id="lw-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (isHalfDay || endDate < val) setEndDate(val);
                  setErrors((er) => ({ ...er, startDate: undefined, overlap: undefined }));
                }}
                className="h-[36px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[#292929]"
              />
              {errors.startDate && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.startDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="lw-end" className="block font-medium text-[#292929] mb-1">
                End Date *
              </label>
              <input
                id="lw-end"
                type="date"
                disabled={isHalfDay}
                value={isHalfDay ? startDate : endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setErrors((er) => ({ ...er, endDate: undefined, overlap: undefined }));
                }}
                className="h-[36px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[#292929] disabled:bg-[#F8F8F6]"
              />
              {errors.endDate && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.endDate}</p>
              )}
            </div>
          </div>

          {errors.overlap && (
            <p role="alert" className="rounded-[10px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3 py-2 text-[11px] text-[#8E2A2A]">
              {errors.overlap}
            </p>
          )}

          <div>
            <label htmlFor="lw-reason" className="block font-medium text-[#292929] mb-1">
              Reason *
            </label>
            <textarea
              id="lw-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((er) => ({ ...er, reason: undefined }));
              }}
              placeholder="Briefly explain your leave or WFH request..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 py-2 text-[#292929] focus:border-[#292929] focus:outline-none"
            />
            {errors.reason && (
              <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.reason}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[#292929]">Optional Attachment</span>
              <label className="inline-flex h-[30px] items-center gap-1.5 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer">
                <IconPaperclip className="w-[12px] h-[12px]" />
                <span>Attach File</span>
                <input
                  type="file"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setAttachment({ name: f.name, size: formatFileSize(f.size) });
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            {attachment && (
              <div className="flex items-center justify-between rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-1.5 text-[11px]">
                <span className="truncate font-medium text-[#292929]">
                  {attachment.name} ({attachment.size})
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="text-[#8E2A2A] cursor-pointer"
                >
                  <IconTrash className="w-[13px] h-[13px]" />
                </button>
              </div>
            )}
          </div>

          {submitError && (
            <p role="alert" className="rounded-[10px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3 py-2 text-[11px] text-[#8E2A2A]">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-[38px] rounded-[24px] bg-[#292929] text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Request'}
          </button>
        </form>

        {/* Request History */}
        <section className="lg:col-span-7 rounded-[16px] border border-[#E4E1E0] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E1E0] pb-3">
            <div>
              <h3 className="text-[15px] font-semibold text-[#292929]">Request History</h3>
              <p className="text-[11px] text-[#666662]">
                Pending, approved, and rejected requests submitted by {employeeName}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {['all', 'Pending', 'Approved', 'Rejected'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={[
                    'h-[28px] rounded-[20px] px-2.5 text-[11px] font-medium cursor-pointer',
                    statusFilter === st
                      ? 'bg-[#292929] text-white'
                      : 'border border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E]',
                  ].join(' ')}
                >
                  {st === 'all' ? 'All' : st}
                </button>
              ))}
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-[#666662]">
              No requests match the selected status filter.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {filteredRequests.map((req) => (
                <li
                  key={req.id}
                  className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/65 p-3.5 space-y-1.5 text-[12px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#6E6E6B]">{req.id}</span>
                      <StatusBadge label={req.requestType} />
                    </div>
                    <StatusBadge label={req.status} />
                  </div>

                  <p className="font-medium text-[#292929]">
                    {formatAttendanceDate(req.startDate)}
                    {req.endDate !== req.startDate
                      ? ` – ${formatAttendanceDate(req.endDate)}`
                      : ''}
                  </p>
                  <p className="text-[#52524E]">{req.reason}</p>

                  {req.attachmentName && (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[#666662]">
                      <IconPaperclip className="w-[11px] h-[11px]" />
                      <span>{req.attachmentName}</span>
                    </p>
                  )}

                  {req.decisionReason && (
                    <p className="rounded-[8px] border border-[#E4E1E0] bg-white px-2.5 py-1.5 text-[11px] text-[#52524E]">
                      <strong className="text-[#292929]">Reviewer ({req.reviewedBy}):</strong>{' '}
                      {req.decisionReason}
                    </p>
                  )}

                  <p className="text-[10px] text-[#8A8A85]">
                    Submitted {formatAttendanceDate(req.submittedDate)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
