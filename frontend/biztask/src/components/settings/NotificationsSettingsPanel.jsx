import { useMemo, useState } from 'react';
import { IconArrowRight, IconLock, NavIcon } from '../icons/NavIcons';

/**
 * Notification Preferences (with locked mandatory 7:00 PM WhatsApp report reminder & security alerts)
 * plus reusable Notification History center linked from the header bell dropdown.
 */
export default function NotificationsSettingsPanel({
  notifications,
  preferences,
  onTogglePreferenceChannel,
  onMarkAllRead,
  onSelectNotification,
  onDeleteNotification,
  apiLoading = false,
  apiError = '',
}) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'unread'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [prefSavedNotice, setPrefSavedNotice] = useState('');

  const categories = useMemo(
    () => Array.from(new Set(notifications.map((n) => n.category).filter(Boolean))),
    [notifications],
  );

  const filteredHistory = useMemo(() => {
    return notifications.filter((item) => {
      if (filterMode === 'unread' && !item.unread) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [notifications, filterMode, categoryFilter]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleToggle = async (prefId, channel) => {
    try {
      await onTogglePreferenceChannel(prefId, channel);
      setPrefSavedNotice('Notification preference saved.');
    } catch {
      setPrefSavedNotice('Could not save preference. Please try again.');
    }
    setTimeout(() => setPrefSavedNotice(''), 2500);
  };

  return (
    <div className="space-y-4">
      {/* 1. Notification Preferences */}
      <section
        aria-label="Notification preferences"
        className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E1E0] pb-3.5">
          <div>
            <h3 className="text-[16px] font-semibold text-[#292929]">Notification Preferences</h3>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Configure optional alert channels. Mandatory compliance & security rules stay active.
            </p>
          </div>
          {prefSavedNotice && (
            <span className="text-[11px] font-medium text-[#1F4A2E]">{prefSavedNotice}</span>
          )}
        </div>

        <div className="divide-y divide-[#E4E1E0]/75">
          {preferences.map((pref) => (
            <div
              key={pref.id}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[13px] font-semibold text-[#292929]">{pref.label}</p>
                  {pref.mandatory && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F5D66F]/60 px-2 py-0.5 text-[10px] font-semibold text-[#292929]">
                      <IconLock className="w-[10px] h-[10px]" />
                      Mandatory Policy
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[#666662]">{pref.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 text-[11px]">
                {[
                  { key: 'inApp', label: 'In-App' },
                  { key: 'email', label: 'Email' },
                  { key: 'whatsapp', label: 'WhatsApp' },
                ].map((ch) => {
                  const checked = Boolean(pref[ch.key]);
                  return (
                    <label
                      key={ch.key}
                      className={[
                        'inline-flex items-center gap-1.5 select-none',
                        pref.mandatory ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer',
                      ].join(' ')}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={pref.mandatory}
                        onChange={() => !pref.mandatory && handleToggle(pref.id, ch.key)}
                        aria-label={`${pref.label} ${ch.label}`}
                        className="h-4 w-4 rounded border-[#C9C5C0] accent-[#292929]"
                      />
                      <span className="font-medium text-[#292929]">{ch.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <p className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[11px] text-[#52524E]">
          In-app notifications and preferences are saved to your account.
        </p>
      </section>

      {apiError && <p role="alert" className="rounded-[12px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3.5 py-2.5 text-[12px] text-[#8E2A2A]">{apiError}</p>}
      {apiLoading && <p role="status" className="text-[12px] text-[#666662]">Loading account notifications…</p>}

      {/* 2. Reusable Notification History Archive */}
      <section
        aria-label="Notification history"
        className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E1E0] pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-semibold text-[#292929]">Notification History</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#F5D66F] px-2.5 py-0.5 text-[11px] font-semibold text-[#292929]">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Unified archive across tasks, onboarding, attendance, finance, meetings, and security.
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="h-[32px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Mark all as read
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: `All (${notifications.length})` },
              { id: 'unread', label: `Unread (${unreadCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={[
                  'h-[32px] rounded-[20px] border px-3 text-[11px] font-medium cursor-pointer',
                  filterMode === tab.id
                    ? 'border-[#292929] bg-[#292929] text-white'
                    : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E]',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter notification history by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-[32px] rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929]"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="py-8 text-center text-[12px] text-[#666662]">
            No notifications match this filter.
          </p>
        ) : (
          <ul className="divide-y divide-[#E4E1E0]/75">
            {filteredHistory.map((item) => (
              <li
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929]">
                    <NavIcon
                      name={item.iconName || item.moduleRouteId || 'dashboard'}
                      className="w-[15px] h-[15px]"
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[13px] font-semibold text-[#292929]">{item.title}</p>
                      {item.unread && (
                        <span className="rounded-full bg-[#F5D66F] px-2 py-0.5 text-[10px] font-semibold text-[#292929]">
                          Unread
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#52524E]">{item.detail}</p>
                    <p className="mt-1 text-[10px] text-[#8A8A85]">
                      {item.category} · {item.relatedRecordId} · {item.time}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectNotification(item)}
                  className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-[20px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer self-start sm:self-center"
                >
                  <span>Open</span>
                  <IconArrowRight className="w-[12px] h-[12px]" />
                </button>
                {onDeleteNotification && <button type="button" onClick={() => onDeleteNotification(item)} className="text-[11px] text-[#8E2A2A] hover:underline">Delete</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
