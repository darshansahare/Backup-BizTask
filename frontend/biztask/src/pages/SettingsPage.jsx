import { useEffect, useState } from 'react';
import NotificationsSettingsPanel from '../components/settings/NotificationsSettingsPanel';
import OrganizationSettingsPanel from '../components/settings/OrganizationSettingsPanel';
import PermissionsOverviewPanel from '../components/settings/PermissionsOverviewPanel';
import ProfileSettingsPanel from '../components/settings/ProfileSettingsPanel';
import SecuritySettingsPanel from '../components/settings/SecuritySettingsPanel';
import UserAccessManagementPanel from '../components/settings/UserAccessManagementPanel';
import { SETTINGS_SECTIONS } from '../data/settingsNotificationsData';

/**
 * Super Admin Settings & Notifications Module (Task 1.15).
 * Vertical section navigation on desktop/tablet; compact pill navigation on mobile.
 */
export default function SettingsPage({
  role,
  initialSection = 'profile',
  user,
  organization,
  notifications,
  notificationPreferences,
  userAccounts = [],
  employees = [],
  teams = [],
  clients = [],
  pendingOnboardingCount = 0,
  onSaveProfile,
  onSaveOrganization,
  onToggleNotificationPreference,
  onMarkAllRead,
  onSelectNotification,
  onCreateUserAccount,
  onUserAccountAction,
  onDeleteUserAccount,
  onLogout,
  apiLoading = false,
  apiError = '',
  onDeleteNotification,
  unreadNotificationCount,
}) {
  const isPrivilegedAdmin = role === 'super_admin' || role === 'admin';
  const visibleSections = SETTINGS_SECTIONS.filter((sec) => {
    if (sec.adminOnly) return isPrivilegedAdmin;
    return true;
  });
  const safeInitialSection = visibleSections.some((sec) => sec.id === initialSection)
    ? initialSection
    : 'profile';

  const [activeSection, setActiveSection] = useState(safeInitialSection);

  useEffect(() => {
    setActiveSection(safeInitialSection);
  }, [safeInitialSection]);

  const canEditOrganization = role === 'super_admin' || role === 'admin';
  const unreadCount = Number.isFinite(unreadNotificationCount) ? unreadNotificationCount : notifications.filter((n) => n.unread).length;

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      {/* Page Heading */}
      <section aria-label="Settings header" className="min-w-0">
        <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
          Settings & Notifications
        </h2>
        <p className="mt-1 text-[12px] text-[#666662]">
          {isPrivilegedAdmin
            ? 'Manage your profile, organization details, security policy, role access, and notification rules.'
            : 'Manage your personal profile, password security, and notification rules.'}
        </p>
      </section>
      {apiError && <p role="alert" className="rounded-[12px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3.5 py-2.5 text-[12px] text-[#8E2A2A]">{apiError}</p>}

      {/* Mobile Compact Section Switcher */}
      <nav
        aria-label="Settings sections mobile"
        className="flex md:hidden flex-wrap gap-1.5 rounded-[14px] border border-[#E4E1E0] bg-white p-2.5"
      >
        {visibleSections.map((sec) => {
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              aria-current={active ? 'page' : undefined}
              className={[
                'inline-flex h-[32px] items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-[#292929] text-white'
                  : 'bg-[#F8F8F6] text-[#52524E] hover:text-[#292929]',
              ].join(' ')}
            >
              <span>{sec.label}</span>
              {sec.id === 'notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-[#F5D66F] px-1.5 py-0.2 text-[10px] font-semibold text-[#292929]">
                  {unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Desktop/Tablet Two-Column Vertical Nav + Active Section */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-[16px] items-start">
        <aside
          aria-label="Settings sections"
          className="hidden md:block md:col-span-4 lg:col-span-3 rounded-[16px] border border-[#E4E1E0] bg-white p-2.5 space-y-1"
        >
          {visibleSections.map((sec) => {
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                aria-current={active ? 'page' : undefined}
                className={[
                  'flex w-full items-center justify-between gap-2 rounded-[8px] px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                  active
                    ? 'bg-[#F5D66F] text-[#292929]'
                    : 'text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929]',
                ].join(' ')}
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#292929]">{sec.label}</p>
                  <p className="truncate text-[11px] text-[#52524E]">{sec.description}</p>
                </div>
                {sec.id === 'notifications' && unreadCount > 0 && (
                  <span className="shrink-0 rounded-full bg-[#292929] px-2 py-0.5 text-[10px] font-semibold text-[#F5D66F]">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="md:col-span-8 lg:col-span-9 min-w-0">
          {activeSection === 'profile' && (
            <ProfileSettingsPanel user={user} onSaveProfile={onSaveProfile} apiLoading={apiLoading} />
          )}

          {activeSection === 'user-access' && (
            <UserAccessManagementPanel
              actorRole={role}
              accounts={userAccounts}
              employees={employees}
              teams={teams}
              clients={clients}
              pendingOnboardingCount={pendingOnboardingCount}
              onCreateAccount={onCreateUserAccount}
              onAccountAction={onUserAccountAction}
              onDeleteAccount={onDeleteUserAccount}
            />
          )}

          {activeSection === 'organization' && (
            <OrganizationSettingsPanel
              organization={organization}
              canEdit={canEditOrganization}
              onSaveOrganization={onSaveOrganization}
            />
          )}

          {activeSection === 'security' && (
            <SecuritySettingsPanel user={user} onLogout={onLogout} />
          )}

          {activeSection === 'permissions' && <PermissionsOverviewPanel currentRole={role} />}

          {activeSection === 'notifications' && (
            <NotificationsSettingsPanel
              notifications={notifications}
              preferences={notificationPreferences}
              onTogglePreferenceChannel={onToggleNotificationPreference}
              onMarkAllRead={onMarkAllRead}
              onSelectNotification={onSelectNotification}
              onDeleteNotification={onDeleteNotification}
              apiLoading={apiLoading}
              apiError={apiError}
            />
          )}

        </div>
      </div>
    </div>
  );
}
