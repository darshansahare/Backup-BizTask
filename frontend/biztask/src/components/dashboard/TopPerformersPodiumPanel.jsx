import { useEffect, useMemo, useState } from 'react';
import { fetchLeaderboard } from '../../services/performanceService';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import DashboardPanel from './DashboardPanel';

const PODIUM_META = {
  1: {
    rankLabel: '1st',
    orderClass: 'order-1 sm:order-2',
    rankText: '#1',
    cardClass:
      'border-[#EAB308] bg-gradient-to-b from-[#FEF9C3] via-[#FEF3C7]/70 to-white shadow-sm',
    ringClass: 'ring-2 ring-[#EAB308]',
    badgeClass: 'bg-[#EAB308] text-[#292929]',
  },
  2: {
    rankLabel: '2nd',
    orderClass: 'order-2 sm:order-1',
    rankText: '#2',
    cardClass:
      'border-[#CBD5E1] bg-gradient-to-b from-[#F1F5F9] via-[#F8FAFC] to-white',
    ringClass: 'ring-2 ring-[#94A3B8]',
    badgeClass: 'bg-[#94A3B8] text-white',
  },
  3: {
    rankLabel: '3rd',
    orderClass: 'order-3',
    rankText: '#3',
    cardClass:
      'border-[#D99B66] bg-gradient-to-b from-[#FDF2E9] via-[#FAF0E6]/70 to-white',
    ringClass: 'ring-2 ring-[#CD7F32]',
    badgeClass: 'bg-[#CD7F32] text-white',
  },
};

/**
 * Shared Top Performers Podium + Ranked List panel for
 * Super Admin, Admin, Team Lead, and Employee portals.
 * Top 3 render on a podium (2nd left Silver, 1st center Gold, 3rd right Bronze);
 * ranks 4+ render below in a clean ranked list.
 */
export default function TopPerformersPodiumPanel({
  authToken = '',
  externalData = null,
  externalLoading = false,
  externalError = '',
  externalPeriod = null,
  onExternalPeriodChange = null,
}) {
  const [internalPeriod, setInternalPeriod] = useState('monthly');
  const [internalData, setInternalData] = useState([]);
  const [internalLoading, setInternalLoading] = useState(false);
  const [internalError, setInternalError] = useState('');

  const controlled = Array.isArray(externalData);
  const period = externalPeriod || internalPeriod;
  const setPeriod = onExternalPeriodChange || setInternalPeriod;

  useEffect(() => {
    if (controlled || !authToken) return undefined;
    let cancelled = false;
    setInternalLoading(true);
    setInternalError('');
    fetchLeaderboard(authToken, period)
      .then((res) => {
        if (!cancelled) setInternalData(res.leaderboard || []);
      })
      .catch((err) => {
        if (!cancelled) setInternalError(err.message || 'Failed to load top performers.');
      })
      .finally(() => {
        if (!cancelled) setInternalLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [controlled, authToken, period]);

  const data = controlled ? externalData : internalData;
  const loading = controlled ? externalLoading : internalLoading;
  const error = controlled ? externalError : internalError;

  const podiumEntries = useMemo(() => {
    const first = data[0] || null;
    const second = data[1] || null;
    const third = data[2] || null;
    return [
      second ? { ...second, podiumRank: 2 } : null,
      first ? { ...first, podiumRank: 1 } : null,
      third ? { ...third, podiumRank: 3 } : null,
    ].filter(Boolean);
  }, [data]);

  const remainingEntries = useMemo(() => data.slice(3, 10), [data]);

  return (
    <DashboardPanel
      title="Top Performers"
      subtitle="Organization-wide rankings from attendance, work submissions, and task completions"
      action={
        <div className="inline-flex rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] p-1 gap-1">
          {[
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium cursor-pointer transition-colors ${period === p.id
                ? 'bg-[#292929] text-white'
                : 'text-[#666662] hover:text-[#292929]'
                }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      }
    >
      {error && (
        <p role="alert" className="mb-3 rounded-[8px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3 py-2 text-[12px] text-[#8E2A2A]">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-[12px] text-[#666662]">
          Calculating organization performance rankings...
        </p>
      ) : data.length === 0 ? (
        <p className="py-8 text-center text-[12px] text-[#666662]">
          No performance points recorded for this period yet.
        </p>
      ) : (
        <div className="space-y-5">
          {/* Podium: 2nd (Left, Silver) | 1st (Center, Gold) | 3rd (Right, Bronze) across all viewports */}
          <div className="grid grid-cols-3 items-end gap-1.5 sm:gap-3 pt-2">
            {podiumEntries.map((entry) => {
              const meta = PODIUM_META[entry.podiumRank];
              return (
                <div
                  key={entry.employeeId}
                  className="flex flex-col min-w-0"
                >
                  <div
                    className={`rounded-[12px] sm:rounded-[14px] border p-2 sm:p-4 text-center flex flex-col items-center ${meta.cardClass} ${entry.isCurrentUser ? 'ring-2 ring-[#292929]/30' : ''
                      }`}
                  >
                      <span
                        className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.rankText}
                      </span>

                      <div className={`mt-2 sm:mt-3 rounded-full p-0.5 ${meta.ringClass}`}>
                        <EmployeeAvatar
                          name={entry.fullName}
                          initials={entry.initials}
                          avatarUrl={entry.avatarUrl}
                          size={entry.podiumRank === 1 ? 'md' : 'sm'}
                        />
                      </div>

                      <p className="mt-2 text-[12px] sm:text-[14px] font-bold text-[#292929] truncate max-w-full">
                        {entry.fullName}
                        {entry.isCurrentUser && (
                          <span className="ml-1 text-[10px] sm:text-[11px] font-medium text-[#666662]">(You)</span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-[#666662] truncate max-w-full">
                        {entry.designation || entry.department || 'Team Member'}
                      </p>

                      <p className="mt-2 text-[14px] sm:text-[17px] font-extrabold text-[#292929] leading-tight">
                        {entry.totalPoints}{' '}
                        <span className="text-[10px] sm:text-[11px] font-medium text-[#666662]">pts</span>
                      </p>

                      <p className="mt-1 hidden sm:block text-[10px] text-[#666662]">
                        Att {entry.attendancePoints} · Sub {entry.submissionPoints} · Task {entry.taskPoints}
                      </p>
                    </div>
                </div>
              );
            })}
                      </div>

          {/* Ranks 4, 5, 6+ below podium */}
          {remainingEntries.length > 0 && (
            <div className="divide-y divide-[#E4E1E0] rounded-[12px] border border-[#E4E1E0] bg-white">
              {remainingEntries.map((entry) => (
                <div
                  key={entry.employeeId}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 shrink-0 text-center text-[12px] font-semibold text-[#666662]">
                      #{entry.rank}
                    </span>
                    <EmployeeAvatar
                      name={entry.fullName}
                      initials={entry.initials}
                      avatarUrl={entry.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#292929]">
                        {entry.fullName}
                        {entry.isCurrentUser && (
                          <span className="ml-1 text-[11px] font-medium text-[#666662]">(You)</span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-[#666662]">
                        {entry.designation || 'Team Member'}
                        {entry.department ? ` · ${entry.department}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-[14px] font-bold text-[#292929]">
                      {entry.totalPoints} pts
                    </p>
                    <p className="text-[10px] text-[#666662]">
                      Att {entry.attendancePoints} · Sub {entry.submissionPoints} · Task {entry.taskPoints}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardPanel>
  );
}
