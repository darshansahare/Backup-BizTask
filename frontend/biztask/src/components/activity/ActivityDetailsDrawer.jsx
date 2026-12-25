import { useEffect, useMemo } from 'react';
import {
  canNavigateRelatedModule,
  sanitizeAuditRecord,
} from '../../data/activityLogsData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconArrowRight, IconClose, IconLock } from '../icons/NavIcons';

/**
 * Strict read-only Activity Details Drawer.
 * Strips sensitive fields, displays sanitized before/after diffs and session info,
 * and allows navigating to the related module only when permitted by active role.
 */
export default function ActivityDetailsDrawer({
  activity,
  role,
  onClose,
  onNavigateModule,
}) {
  useEffect(() => {
    if (!activity) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activity, onClose]);

  const prevValues = useMemo(
    () => sanitizeAuditRecord(activity?.previousValues),
    [activity?.previousValues],
  );
  const nextValues = useMemo(
    () => sanitizeAuditRecord(activity?.updatedValues),
    [activity?.updatedValues],
  );
  const sessionMeta = useMemo(
    () => sanitizeAuditRecord(activity?.sessionMeta),
    [activity?.sessionMeta],
  );

  if (!activity) return null;

  const canOpenRelated = canNavigateRelatedModule(role, activity.moduleRouteId);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Activity details ${activity.id}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[520px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className="text-[11px] font-semibold text-[#6E6E6B]">{activity.id}</span>
              <StatusBadge label={activity.outcome} />
              <span className="rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#52524E]">
                Read-Only Mock Log
              </span>
            </div>
            <h2 className="text-[17px] font-semibold leading-snug text-[#292929]">
              {activity.actionDescription}
            </h2>
            <p className="mt-1 text-[12px] text-[#666662]">
              {activity.date} · {activity.timeLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Core Event Metadata */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Actor / User</p>
              <p className="font-semibold text-[#292929]">{activity.userName}</p>
              <p className="text-[11px] text-[#666662]">ID: {activity.userId}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E6B]">User Role</p>
              <div className="mt-0.5">
                <StatusBadge label={activity.userRole} />
              </div>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Module & Type</p>
              <p className="font-semibold text-[#292929]">{activity.module}</p>
              <p className="text-[11px] text-[#666662]">{activity.activityType}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Related Record ID</p>
              <p className="font-semibold text-[#292929]">{activity.relatedEntityId}</p>
              {canOpenRelated && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateModule(activity.moduleRouteId);
                  }}
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#292929] underline underline-offset-2 cursor-pointer"
                >
                  <span>Open {activity.module}</span>
                  <IconArrowRight className="w-[11px] h-[11px]" />
                </button>
              )}
            </div>
          </section>

          {/* Previous & Updated Values Diff */}
          {(prevValues || nextValues) && (
            <section className="space-y-2.5">
              <h3 className="text-[13px] font-semibold text-[#292929]">Recorded Value Changes</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3">
                  <p className="text-[11px] font-semibold text-[#6E6E6B] mb-1.5">Previous Values</p>
                  {prevValues ? (
                    <dl className="space-y-1">
                      {Object.entries(prevValues).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-[10px] text-[#6E6E6B]">{k}</dt>
                          <dd className="font-medium text-[#292929] break-words">{String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-[11px] text-[#666662]">None (initial creation)</p>
                  )}
                </div>

                <div className="rounded-[12px] border border-[#BDD7C5] bg-[#D7E8DC]/35 p-3">
                  <p className="text-[11px] font-semibold text-[#1F4A2E] mb-1.5">Updated Values</p>
                  {nextValues ? (
                    <dl className="space-y-1">
                      {Object.entries(nextValues).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-[10px] text-[#52524E]">{k}</dt>
                          <dd className="font-medium text-[#292929] break-words">{String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-[11px] text-[#666662]">No updated fields</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Authorized Session Metadata (Sanitized) */}
          {sessionMeta && (
            <section>
              <h3 className="text-[13px] font-semibold text-[#292929] mb-2">
                Authorized Session & Audit Metadata
              </h3>
              <dl className="rounded-[12px] border border-[#E4E1E0] bg-white p-3.5 space-y-2 text-[12px]">
                {Object.entries(sessionMeta).map(([k, v]) => (
                  <div key={k} className="flex flex-wrap justify-between gap-2 border-b last:border-b-0 border-[#E4E1E0]/60 pb-1.5 last:pb-0">
                    <dt className="text-[11px] text-[#6E6E6B]">{k}</dt>
                    <dd className="font-medium text-[#292929] text-right">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Read-Only & Privacy Compliance Notice */}
          <div className="flex items-start gap-2.5 rounded-[12px] border border-[#E4E1E0] bg-[#E7DDC5]/35 px-3.5 py-3 text-[11px] text-[#3F3522]">
            <IconLock className="w-[14px] h-[14px] mt-0.5 shrink-0" />
            <p>
              Activity logs are immutable and strictly read-only. Secrets, passwords, JWTs,
              attendance photos, and raw GPS coordinates are excluded by policy. Production events
              are stored in Cassandra and retrieved via backend REST APIs + Socket.IO.
            </p>
          </div>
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
