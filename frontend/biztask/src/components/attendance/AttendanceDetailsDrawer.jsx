import { useEffect, useState } from 'react';
import {
  calculateWorkingDuration,
  formatAttendanceDate,
  formatTime12hSimple,
} from '../../data/attendanceData';
import { fetchAttendanceSelfie } from '../../services/attendanceService';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import {
  IconAttendance,
  IconCalendar,
  IconClose,
  IconLock,
  IconMapPin,
} from '../icons/NavIcons';

/**
 * Right-side Attendance Details drawer respecting 24-hour photo retention,
 * backend-controlled GPS & photo privacy, daily work report prerequisites,
 * and read-only audit rules (no Super Admin check-in/out actions).
 */
export default function AttendanceDetailsDrawer({ detail, authToken = '', onClose }) {
  const [selfieState, setSelfieState] = useState({
    loading: false,
    dataUrl: null,
    expired: false,
    error: '',
  });

  useEffect(() => {
    if (!detail) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [detail, onClose]);

  const selfieId = detail?.record?.selfieId || null;
  const photoStatus = detail?.record?.photoStatus || 'none';

  useEffect(() => {
    if (!detail || !selfieId || photoStatus !== 'available') {
      setSelfieState({
        loading: false,
        dataUrl: null,
        expired: photoStatus === 'expired',
        error: '',
      });
      return undefined;
    }
    if (!authToken) {
      setSelfieState({
        loading: false,
        dataUrl: null,
        expired: false,
        error: 'Authenticated backend session required to load selfie image.',
      });
      return undefined;
    }
    let cancelled = false;
    setSelfieState({ loading: true, dataUrl: null, expired: false, error: '' });
    fetchAttendanceSelfie(authToken, selfieId)
      .then((res) => {
        if (cancelled) return;
        if (res.expired) {
          setSelfieState({ loading: false, dataUrl: null, expired: true, error: res.message });
        } else {
          setSelfieState({ loading: false, dataUrl: res.dataUrl, expired: false, error: '' });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setSelfieState({
          loading: false,
          dataUrl: null,
          expired: false,
          error: err.message || 'Unable to load selfie.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [detail, selfieId, photoStatus, authToken]);

  if (!detail?.employee || !detail?.record) return null;

  const { employee, record } = detail;
  const duration = calculateWorkingDuration(
    record.checkIn,
    record.checkOut,
    record.status,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Attendance details for ${employee.fullName}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[480px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <EmployeeAvatar
              name={employee.fullName}
              initials={employee.initials}
              avatarUrl={employee.avatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                <h2 className="text-[17px] font-semibold text-[#292929] truncate">
                  {employee.fullName}
                </h2>
                <StatusBadge label={record.status} />
              </div>
              <p className="text-[12px] text-[#666662] truncate">
                {employee.id} · {employee.designation} · {employee.department}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close attendance details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Date & Timestamps */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div className="flex items-start gap-2 col-span-2">
                <IconCalendar className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Attendance Date</p>
                  <p className="font-semibold text-[#292929]">
                    {formatAttendanceDate(record.date)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] text-[#6E6E6B]">Check-in Timestamp</p>
                <p className="font-semibold text-[#292929]">
                  {formatTime12hSimple(record.checkIn)}
                </p>
              </div>

              <div>
                <p className="text-[11px] text-[#6E6E6B]">Manual Check-out</p>
                <p className="font-semibold text-[#292929]">
                  {formatTime12hSimple(record.checkOut)}
                </p>
              </div>

              <div className="flex items-start gap-2 col-span-2 border-t border-[#E4E1E0] pt-2.5">
                <IconAttendance className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#6E6E6B]" />
                <div>
                  <p className="text-[11px] text-[#6E6E6B]">Calculated Working Duration</p>
                  <p className="font-semibold text-[#292929]">{duration}</p>
                  <p className="mt-0.5 text-[11px] text-[#666662]">
                    {record.sourceNote || 'Calculated per standard shift and half-day policy.'}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 24-Hour Check-in Photo Retention Section */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-[13px] font-semibold text-[#292929]">
                Check-in Photo (24-Hour Retention)
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#666662]">
                <IconLock className="w-[11px] h-[11px]" />
                Backend-Controlled
              </span>
            </div>

            {record.photoStatus === 'available' && !selfieState.expired ? (
              <div className="rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/35 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#D7E8DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F4A2E]">
                    Authorized Preview Available
                  </span>
                  <span className="text-[11px] text-[#52524E]">
                    Captured {formatTime12hSimple(record.checkIn)}
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#E4E1E0] bg-white p-3 text-center">
                  {selfieState.loading ? (
                    <p className="py-6 text-[12px] text-[#666662]">Loading check-in selfie...</p>
                  ) : selfieState.dataUrl ? (
                    <img
                      src={selfieState.dataUrl}
                      alt={`Check-in selfie for ${employee.fullName}`}
                      className="mx-auto max-h-[240px] w-auto rounded-[10px] object-cover border border-[#E4E1E0]"
                    />
                  ) : selfieState.error ? (
                    <p className="py-4 text-[12px] text-[#8E2A2A]">{selfieState.error}</p>
                  ) : (
                    <div className="py-3">
                      <p className="text-[12px] font-semibold text-[#292929]">
                        Verified Check-in Selfie Token · {employee.id}
                      </p>
                      <p className="mt-1 text-[11px] text-[#666662]">
                        Authenticated backend session required to stream selfie image.
                      </p>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[#1F4A2E]">{record.photoNote}</p>
              </div>
            ) : record.photoStatus === 'expired' || selfieState.expired ? (
              <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
                <span className="inline-block rounded-full bg-[#E4E1E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#292929]">
                  Photo expired
                </span>
                <p className="mt-2 text-[12px] text-[#52524E]">
                  {selfieState.error || record.photoNote || 'Check-in selfie automatically expired after 24 hours.'}
                </p>
              </div>
            ) : (
              <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/60 p-3.5 text-[12px] text-[#666662]">
                {record.photoNote}
              </div>
            )}
          </section>

          {/* Authorized GPS Geofence Info */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">
              Authorized Check-in GPS Information
            </h3>
            <div className="flex items-start gap-2.5 rounded-[12px] border border-[#E4E1E0] bg-white p-3.5 text-[12px]">
              <IconMapPin className="w-[15px] h-[15px] mt-0.5 shrink-0 text-[#52524E]" />
              <div>
                <p className="font-medium text-[#292929]">{record.gpsZone}</p>
                <p className="mt-0.5 text-[11px] text-[#666662]">
                  GPS verification runs server-side during check-in; raw coordinates are excluded from
                  frontend mock storage.
                </p>
              </div>
            </div>
          </section>

          {/* Daily Work Report & Reminders */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-1.5">
              Daily Work Report Prerequisite
            </h3>
            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#292929]">Report Status</span>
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
              </div>
              <p className="text-[11px] text-[#52524E]">
                Employees must submit a daily work report prior to manual checkout. Automated 7:00 PM
                In-app and email report reminders are sent by the backend at 7:00 PM IST.
              </p>
            </div>
          </section>

          <p className="rounded-[12px] border border-[#E4E1E0] bg-[#E7DDC5]/35 px-3.5 py-2.5 text-[11px] text-[#3F3522]">
            Super Admin audit view only: employee check-in and manual check-out actions cannot be
            performed from this portal.
          </p>
        </div>

        <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
