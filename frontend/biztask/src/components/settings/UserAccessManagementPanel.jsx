import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_USER_PORTAL_ROLES,
  canAccessUserManagement,
  canAdministerUserAccount,
  isProtectedPortalAccount,
  PORTAL_ACCOUNT_STATUSES,
} from '../../data/userAccessData';
import KpiCard from '../dashboard/KpiCard';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import {
  IconCheckCircle,
  IconEmployees,
  IconEye,
  IconLock,
  IconMoreVertical,
  IconPlus,
  IconSearch,
  IconTrash,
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
  onDeleteAccount,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [menuState, setMenuState] = useState(null); // { account, top, right }
  const menuRef = useRef(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuState(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    const handleScroll = () => setMenuState(null);
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menuState]);

  const openActionMenu = (event, acc) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.account?.id === acc.id
        ? null
        : {
            account: acc,
            top: Math.min(window.innerHeight - 190, rect.bottom + 6),
            right: Math.max(12, window.innerWidth - rect.right),
          },
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteAccount || deleting) return;
    setDeleting(true);
    try {
      await onDeleteAccount(deleteTarget);
      if (selectedAccountId === deleteTarget.id) setSelectedAccountId(null);
      setFeedback({ type: 'success', message: `Deleted account for ${deleteTarget.fullName}.` });
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete account.' });
    } finally {
      setDeleting(false);
    }
  };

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
            className="inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer self-start sm:self-center"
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
              placeholder="Search name, email, role, or designation..."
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
                className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#52524E] hover:border-[#292929] hover:text-[#292929] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Desktop / Tablet User Account Directory Table */}
        <div className="hidden md:block overflow-x-auto rounded-[14px] border border-[#E4E1E0]">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#666662]">
                <th className="py-2.5 px-3.5">User</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Designation</th>
                <th className="py-2.5 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E1E0]/80 text-[12px]">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#666662]">
                    No user accounts match the current search or filters.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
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
                            <p className="truncate text-[11px] text-[#666662]">{acc.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#292929]">
                        {acc.role}
                      </td>
                      <td className="py-2.5 px-3 text-[#52524E]">
                        {acc.designation || '—'}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => openActionMenu(e, acc)}
                          aria-label={`Actions for ${acc.fullName}`}
                          aria-expanded={menuState?.account?.id === acc.id}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer"
                        >
                          <IconMoreVertical className="w-[15px] h-[15px]" />
                        </button>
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
                    <button
                      type="button"
                      onClick={(e) => openActionMenu(e, acc)}
                      aria-label={`Actions for ${acc.fullName}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] cursor-pointer"
                    >
                      <IconMoreVertical className="w-[15px] h-[15px]" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52524E]">
                    <span className="font-medium text-[#292929]">{acc.role}</span>
                    <span>{acc.designation || '—'}</span>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Three-dot Actions Dropdown */}
      {menuState && (
        <div
          ref={menuRef}
          role="menu"
          style={{ top: `${menuState.top}px`, right: `${menuState.right}px` }}
          className="fixed z-50 w-[204px] rounded-[10px] border border-[#E4E1E0] bg-white p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setSelectedAccountId(menuState.account.id);
              setMenuState(null);
            }}
            className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconEye className="w-[14px] h-[14px]" />
            <span>View Details</span>
          </button>

          {canAdministerUserAccount(actorRole, menuState.account, 'reset-password') && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setConfirmModal({ type: 'reset-password', account: menuState.account });
                setMenuState(null);
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[12px] font-medium text-[#1F3448] hover:bg-[#CBD9E6]/35 cursor-pointer"
            >
              <IconLock className="w-[14px] h-[14px]" />
              <span>Reset Password Link</span>
            </button>
          )}

          {canAdministerUserAccount(actorRole, menuState.account, 'resend-invite') && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setConfirmModal({ type: 'resend-invite', account: menuState.account });
                setMenuState(null);
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F5D66F]/35 cursor-pointer"
            >
              <IconCheckCircle className="w-[14px] h-[14px]" />
              <span>Resend Invitation</span>
            </button>
          )}

          {!isProtectedPortalAccount(menuState.account) && onDeleteAccount && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDeleteTarget(menuState.account);
                setMenuState(null);
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/65 cursor-pointer"
            >
              <IconTrash className="w-[14px] h-[14px]" />
              <span>Delete Account</span>
            </button>
          )}
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm account deletion"
        >
          <div onClick={() => !deleting && setDeleteTarget(null)} className="fixed inset-0 bg-black/45" />
          <div className="relative z-10 w-full max-w-[420px] rounded-[16px] border border-[#E4E1E0] bg-white p-5 shadow-xl">
            <h3 className="text-[16px] font-semibold text-[#292929]">Delete Account?</h3>
            <p className="mt-2 text-[12px] leading-relaxed text-[#52524E]">
              Permanently delete <strong className="text-[#292929]">{deleteTarget.fullName}</strong> ({deleteTarget.email})? This removes their portal login and linked employee record.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="h-[36px] rounded-[8px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742020] cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}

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
        onClose={() => setSelectedAccountId(null)}
      />

      <UserAccountActionModal
        modalState={confirmModal}
        onCancel={() => setConfirmModal(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
