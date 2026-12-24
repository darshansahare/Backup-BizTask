import { useMemo, useState } from 'react';
import {
  ALL_USER_PORTAL_ROLES,
  canAccessUserManagement,
  canAdministerUserAccount,
  isProtectedPortalAccount,
  PORTAL_ACCOUNT_STATUSES,
} from '../../data/userAccessData';
import KpiCard from '../dashboard/KpiCard';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import {
  IconCheckCircle,
  IconEmployees,
  IconEye,
  IconLock,
  IconPlus,
  IconSearch,
  IconUser,
} from '../icons/NavIcons';
import UserAccountActionModal from './UserAccountActionModal';
import UserAccountDetailsDrawer from './UserAccountDetailsDrawer';
import UserAccountFormDrawer from './UserAccountFormDrawer';

/**
 * User & Access Management section inside Settings (Super Admin & Admin portals).
 * Manages unified portal user accounts and account access actions,
 * RBAC account creation limits, and mutual Super Admin / Admin account protection.
 */
export default function UserAccessManagementPanel({
  actorRole,
  accounts = [],
  employees = [],
  teams = [],
  clients = [],
  pendingOnboardingCount = 0,
  onCreateAccount,
  onAccountAction,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const hasAccess = canAccessUserManagement(actorRole);

  const metrics = useMemo(() => {
    const total = accounts.length;
    const active = accounts.filter((a) => a.accountStatus === 'Active').length;
    const pendingInvites = accounts.filter(
      (a) => a.accountStatus === 'Invitation Pending',
    ).length;
    const passwordChangeRequired = accounts.filter(
      (a) => a.accountStatus === 'Password Change Required',
    ).length;
    return { total, active, pendingInvites, passwordChangeRequired };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
      if (statusFilter !== 'all' && acc.accountStatus !== statusFilter) return false;
      if (q) {
        const hay = [
          acc.fullName,
          acc.email,
          acc.id,
          acc.role,
          acc.department,
          acc.teamName,
          acc.clientCompanyName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accounts, searchQuery, roleFilter, statusFilter]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || null,
    [accounts, selectedAccountId],
  );

  if (!hasAccess) {
    return (
      <div className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-2">
        <div className="flex items-center gap-2 text-[#292929]">
          <IconLock className="w-[16px] h-[16px]" />
          <h3 className="text-[16px] font-semibold">User & Access Management Restricted</h3>
        </div>
        <p className="text-[12px] text-[#52524E]">
          Account provisioning and credential workflows are restricted to authorized Super Admin and
          Admin portals and enforced by the backend.
        </p>
      </div>
    );
  }

  const handleConfirmAction = async (modalState) => {
    try {
      const result = await onAccountAction(modalState);
      setConfirmModal(null);
      if (typeof result === 'string') {
        setFeedback({ type: 'success', message: result });
      } else if (result?.message) {
        setFeedback({ type: result.type || 'success', message: result.message });
      }
    } catch (error) {
      setFeedback({ type: 'error', message: error.message || 'The account action failed.' });
    }
  };

  const handleCreateSubmit = async (formData) => {
    try {
      const result = await onCreateAccount(formData);
      if (result?.created) setIsCreateOpen(false);
      if (result?.message) setFeedback({ type: result.type || 'success', message: result.message });
    } catch (error) {
      setFeedback({ type: 'error', message: error.message || 'Account creation failed.' });
    }
  };

  const hasFilters =
    searchQuery.trim() !== '' || roleFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-4 min-w-0">
      {/* Header Card */}
      <div className="rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E4E1E0] pb-4">
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold text-[#292929]">
              User & Access Management
            </h3>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Provision Employee and Team Lead accounts, send secure setup emails, and monitor account states.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer self-start sm:self-center"
          >
            <IconPlus className="w-[14px] h-[14px]" />
            <span>Create Account</span>
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <KpiCard
            title="Total User Accounts"
            value={metrics.total}
            subtitle="Unified across employee & client records"
            tone="blue"
            icon={<IconEmployees className="w-[18px] h-[18px]" />}
          />
          <KpiCard
            title="Active Accounts"
            value={metrics.active}
            subtitle={`${metrics.passwordChangeRequired} awaiting first password change`}
            tone="lavender"
            icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
          />
          <KpiCard
            title="Pending Invitations"
            value={metrics.pendingInvites}
            subtitle="Awaiting account activation"
            tone="yellow"
            icon={<IconUser className="w-[18px] h-[18px]" />}
          />
        </div>

        {actorRole === 'admin' && (
          <div className="rounded-[12px] border border-[#B8C9DA] bg-[#CBD9E6]/35 px-3.5 py-2.5 text-[11px] text-[#1F3448]">
            <strong>Admin Provisioning Scope:</strong> You can create Team Lead, Employee, and
            Client portal accounts. Creating Super Admin or Admin accounts and modifying
            protected administrator accounts are disabled by policy.
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={[
              'flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5 text-[12px]',
              feedback.type === 'error'
                ? 'border-[#E9C1C1] bg-[#FBE4E4]/65 text-[#8E2A2A]'
                : 'border-[#C3DEC9] bg-[#D7E8DC]/55 text-[#1F4A2E]',
            ].join(' ')}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-[#8A8A85]" />
            <input
              type="search"
              aria-label="Search user accounts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, USR ID, department, or client..."
              className="h-[36px] w-full rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] pl-8 pr-3 text-[12px] text-[#292929] placeholder:text-[#8A8A85] focus:border-[#292929] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by portal role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-[36px] rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
            >
              <option value="all">All Roles</option>
              {ALL_USER_PORTAL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by account status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-[36px] rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] cursor-pointer"
            >
              <option value="all">All Statuses</option>
              {PORTAL_ACCOUNT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('all');
                  setStatusFilter('all');
                }}
                className="h-[36px] rounded-[20px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#52524E] hover:border-[#292929] hover:text-[#292929] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Desktop / Tablet User Account Directory Table */}
        <div className="hidden md:block overflow-x-auto rounded-[14px] border border-[#E4E1E0]">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#666662]">
                <th className="py-2.5 px-3.5">User Account</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Scope / Linkage</th>
                <th className="py-2.5 px-3">Account Status</th>
                <th className="py-2.5 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E1E0]/80 text-[12px]">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#666662]">
                    No user accounts match the current search or filters.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const protectedAcc = isProtectedPortalAccount(acc);
                  const canResend = canAdministerUserAccount(actorRole, acc, 'resend-invite');
                  const canReset = canAdministerUserAccount(actorRole, acc, 'reset-password');
                  return (
                    <tr key={acc.id} className="hover:bg-[#F8F8F6]/65 transition-colors">
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EmployeeAvatar
                            name={acc.fullName}
                            initials={acc.initials}
                            avatarUrl={acc.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#292929]">{acc.fullName}</p>
                            <p className="truncate text-[11px] text-[#666662]">
                              {acc.email} · {acc.id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge label={acc.role} />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#52524E]">
                        {acc.role === 'Client' ? (
                          <div>
                            <p className="font-medium text-[#292929]">{acc.clientCompanyName}</p>
                            <p className="text-[11px] text-[#8A8A85]">Approved Client</p>
                          </div>
                        ) : (
                          <div>
                            <p className="font-medium text-[#292929]">
                              {acc.department || 'Executive Ops'}
                            </p>
                            <p className="text-[11px] text-[#8A8A85]">
                              {acc.teamName || acc.linkedEmployeeId}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge label={acc.accountStatus} />
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedAccountId(acc.id)}
                            className="inline-flex h-[28px] items-center gap-1 rounded-[18px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                          >
                            <IconEye className="w-[12px] h-[12px]" />
                            <span>View</span>
                          </button>
                          {protectedAcc ? (
                            <span
                              title="Protected Super Admin / Admin account"
                              className="inline-flex h-[28px] items-center gap-1 rounded-[18px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[10px] font-medium text-[#666662]"
                            >
                              <IconLock className="w-[11px] h-[11px]" />
                              <span>Protected</span>
                            </span>
                          ) : (
                            <>
                              {canResend && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModal({ type: 'resend-invite', account: acc })
                                  }
                                  className="h-[28px] rounded-[18px] border border-[#E7C658] bg-[#F5D66F]/45 px-2.5 text-[11px] font-medium text-[#292929] hover:bg-[#F5D66F] cursor-pointer"
                                >
                                  Resend Invite
                                </button>
                              )}
                              {canReset && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModal({ type: 'reset-password', account: acc })
                                  }
                                  className="h-[28px] rounded-[18px] border border-[#B8C9DA] bg-[#CBD9E6]/45 px-2.5 text-[11px] font-medium text-[#1F3448] hover:border-[#1F3448] cursor-pointer"
                                >
                                  Reset PW
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Stack */}
        <div className="md:hidden space-y-2.5">
          {filteredAccounts.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-[#666662]">
              No user accounts match the current search or filters.
            </p>
          ) : (
            filteredAccounts.map((acc) => {
              const protectedAcc = isProtectedPortalAccount(acc);
              const canResend = canAdministerUserAccount(actorRole, acc, 'resend-invite');
              const canReset = canAdministerUserAccount(actorRole, acc, 'reset-password');
              return (
                <article
                  key={acc.id}
                  className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/65 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EmployeeAvatar
                        name={acc.fullName}
                        initials={acc.initials}
                        avatarUrl={acc.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#292929]">
                          {acc.fullName}
                        </p>
                        <p className="truncate text-[11px] text-[#666662]">{acc.email}</p>
                      </div>
                    </div>
                    <StatusBadge label={acc.role} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52524E]">
                    <span>
                      {acc.role === 'Client'
                        ? acc.clientCompanyName
                        : `${acc.department}${acc.teamName ? ` · ${acc.teamName}` : ''}`}
                    </span>
                    <StatusBadge label={acc.accountStatus} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E4E1E0]/75">
                    <button
                      type="button"
                      onClick={() => setSelectedAccountId(acc.id)}
                      className="h-[30px] rounded-[18px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                    >
                      View Details
                    </button>
                    {protectedAcc ? (
                      <span className="inline-flex h-[30px] items-center gap-1 rounded-[18px] border border-[#E4E1E0] bg-white px-2.5 text-[10px] font-medium text-[#666662]">
                        <IconLock className="w-[10px] h-[10px]" />
                        Protected
                      </span>
                    ) : (
                      <>
                        {canResend && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({ type: 'resend-invite', account: acc })
                            }
                            className="h-[30px] rounded-[18px] border border-[#E7C658] bg-[#F5D66F]/55 px-2.5 text-[11px] font-medium text-[#292929] cursor-pointer"
                          >
                            Resend Invite
                          </button>
                        )}
                        {canReset && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmModal({ type: 'reset-password', account: acc })
                            }
                            className="h-[30px] rounded-[18px] border border-[#B8C9DA] bg-[#CBD9E6]/50 px-2.5 text-[11px] font-medium text-[#1F3448] cursor-pointer"
                          >
                            Reset Password
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Drawers & Confirmation Modals */}
      <UserAccountFormDrawer
        isOpen={isCreateOpen}
        actorRole={actorRole}
        accounts={accounts}
        employees={employees}
        teams={teams}
        clients={clients}
        pendingOnboardingCount={pendingOnboardingCount}
        onClose={() => setIsCreateOpen(false)}
        onCreateAccount={handleCreateSubmit}
      />

      <UserAccountDetailsDrawer
        account={selectedAccount}
        actorRole={actorRole}
        onClose={() => setSelectedAccountId(null)}
        onRequestAction={(actionPayload) => setConfirmModal(actionPayload)}
      />

      <UserAccountActionModal
        modalState={confirmModal}
        onCancel={() => setConfirmModal(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
