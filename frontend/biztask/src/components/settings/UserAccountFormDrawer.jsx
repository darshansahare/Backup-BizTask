import { useEffect, useMemo, useState } from 'react';
import { EMPLOYEE_DEPARTMENTS } from '../../data/employeeManagementData';
import {
  getCreatablePortalRoles,
  getPortalRedirectMetadata,
  validateCreateUserAccountForm,
} from '../../data/userAccessData';
import { IconClose, IconLock } from '../icons/NavIcons';

function buildInitialForm(actorRole, teams = [], availableClients = []) {
  const allowedRoles = getCreatablePortalRoles(actorRole);
  const defaultRole = allowedRoles.includes('Employee')
    ? 'Employee'
    : allowedRoles[0] || '';
  const defaultDept = EMPLOYEE_DEPARTMENTS[0] || '';
  const deptTeams = teams.filter((t) => t.department === defaultDept && t.status === 'Active');

  return {
    fullName: '',
    email: '',
    contactNumber: '',
    role: defaultRole,
    department: defaultDept,
    teamId: deptTeams[0]?.id || '',
    designation: '',
    clientId: availableClients[0]?.id || '',
  };
}

/**
 * Responsive Create Account drawer (right-side on desktop/tablet, full-screen on mobile).
 * Dynamically adapts fields per role and enforces frontend UX role restrictions.
 */
export default function UserAccountFormDrawer({
  isOpen,
  actorRole,
  accounts = [],
  employees = [],
  teams = [],
  clients = [],
  pendingOnboardingCount = 0,
  onClose,
  onCreateAccount,
}) {
  if (!isOpen) return null;

  const allowedRoles = getCreatablePortalRoles(actorRole);
  if (allowedRoles.length === 0) return null;

  return (
    <UserAccountFormDrawerContent
      key={`${actorRole}-${accounts.length}`}
      actorRole={actorRole}
      allowedRoles={allowedRoles}
      accounts={accounts}
      employees={employees}
      teams={teams}
      clients={clients}
      pendingOnboardingCount={pendingOnboardingCount}
      onClose={onClose}
      onCreateAccount={onCreateAccount}
    />
  );
}

function UserAccountFormDrawerContent({
  actorRole,
  allowedRoles,
  accounts,
  employees,
  teams,
  clients,
  pendingOnboardingCount,
  onClose,
  onCreateAccount,
}) {
  // Only approved clients without an existing portal account can be linked
  const availableClients = useMemo(() => {
    const provisionedClientIds = new Set(
      accounts.map((a) => a.linkedClientId).filter(Boolean),
    );
    return clients.filter((c) => !provisionedClientIds.has(c.id));
  }, [accounts, clients]);

  const [form, setForm] = useState(() =>
    buildInitialForm(actorRole, teams, availableClients),
  );
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const departmentTeams = useMemo(
    () => teams.filter((t) => t.department === form.department),
    [teams, form.department],
  );

  const selectedPortalMeta = getPortalRedirectMetadata(form.role);
  const isInternalEmployeeRole = form.role === 'Team Lead' || form.role === 'Employee';
  const isAdminRole = form.role === 'Admin';
  const isClientRole = form.role === 'Client';

  const handleRoleChange = (nextRole) => {
    setErrors({});
    if (nextRole === 'Client') {
      const firstClient = availableClients[0] || null;
      setForm((prev) => ({
        ...prev,
        role: nextRole,
        clientId: firstClient?.id || '',
        fullName: prev.fullName || firstClient?.primaryContact || '',
        email: prev.email || firstClient?.email || '',
        contactNumber: prev.contactNumber || firstClient?.phone || '',
      }));
      return;
    }

    const firstTeam = teams.find((t) => t.department === form.department);
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      teamId: prev.teamId || firstTeam?.id || '',
      designation:
        prev.designation ||
        (nextRole === 'Admin'
          ? 'Operations Administrator'
          : nextRole === 'Team Lead'
            ? 'Team Lead'
            : ''),
    }));
  };

  const handleClientSelect = (clientId) => {
    const picked = availableClients.find((c) => c.id === clientId);
    setForm((prev) => ({
      ...prev,
      clientId,
      fullName: picked?.primaryContact || prev.fullName,
      email: picked?.email || prev.email,
      contactNumber: picked?.phone || prev.contactNumber,
    }));
    setErrors((er) => ({
      ...er,
      clientId: undefined,
      fullName: undefined,
      email: undefined,
      contactNumber: undefined,
    }));
  };

  const handleDepartmentChange = (dept) => {
    const matchingTeams = teams.filter((t) => t.department === dept);
    setForm((prev) => ({
      ...prev,
      department: dept,
      teamId: matchingTeams[0]?.id || '',
    }));
    setErrors((er) => ({ ...er, department: undefined, teamId: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateCreateUserAccountForm(form, {
      actorRole,
      existingAccounts: accounts,
      existingEmployees: employees,
      approvedClients: clients,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    onCreateAccount({
      ...form,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      contactNumber: form.contactNumber.trim(),
      designation: form.designation.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Create portal user account"
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[500px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold text-[#292929]">Create User Account</h2>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Provision portal access synced with shared directory records.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create user account drawer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        {/* Body */}
        <form id="create-user-account-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Governance Policy Banner */}
          <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[11px] text-[#52524E] space-y-1">
            <p className="flex items-center gap-1.5 font-semibold text-[#292929]">
              <IconLock className="w-[12px] h-[12px]" />
              <span>Protected Super Admin & Credential Policy</span>
            </p>
            <p>
              {actorRole === 'super_admin'
                ? 'Initial Super Admin is protected; unrestricted Super Admin creation is disabled. You can create Admin, Team Lead, Employee, and Client accounts.'
                : 'Admin role can create Team Lead, Employee, and Client accounts only.'}
            </p>
          </div>

          {/* Portal Role */}
          <div>
            <label htmlFor="ua-role" className="block text-[12px] font-medium text-[#292929] mb-1">
              Portal Role <span className="text-[#8E2A2A]">*</span>
            </label>
            <select
              id="ua-role"
              value={form.role}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929] cursor-pointer"
            >
              {allowedRoles.map((roleOpt) => (
                <option key={roleOpt} value={roleOpt}>
                  {roleOpt}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[#666662]">
              Post-login target: <strong className="text-[#292929]">{selectedPortalMeta.portalLabel}</strong> ({selectedPortalMeta.redirectPath})
            </p>
            {errors.role && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.role}</p>}
          </div>

          {/* Approved Client Link (Dynamic when Role === Client) */}
          {isClientRole && (
            <div className="rounded-[12px] border border-[#B8C9DA] bg-[#CBD9E6]/35 p-3.5 space-y-2.5">
              <div>
                <label htmlFor="ua-client" className="block text-[12px] font-semibold text-[#292929] mb-1">
                  Approved Client Record <span className="text-[#8E2A2A]">*</span>
                </label>
                {availableClients.length === 0 ? (
                  <p className="rounded-[10px] border border-[#E4E1E0] bg-white px-3 py-2 text-[12px] text-[#52524E]">
                    All approved clients already have portal accounts. Approve pending requests in Client Management first.
                  </p>
                ) : (
                  <select
                    id="ua-client"
                    value={form.clientId}
                    onChange={(e) => handleClientSelect(e.target.value)}
                    className="h-[38px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] cursor-pointer"
                  >
                    <option value="">Select approved client...</option>
                    {availableClients.map((cli) => (
                      <option key={cli.id} value={cli.id}>
                        {cli.companyName} ({cli.clientCode}) · {cli.status}
                      </option>
                    ))}
                  </select>
                )}
                {errors.clientId && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.clientId}</p>}
              </div>

              <p className="text-[11px] text-[#1F3448]">
                Only approved clients from Client Management are eligible.{' '}
                {pendingOnboardingCount > 0 && (
                  <span>
                    ({pendingOnboardingCount} unapproved onboarding{' '}
                    {pendingOnboardingCount === 1 ? 'request remains' : 'requests remain'} blocked until approved.)
                  </span>
                )}
              </p>
            </div>
          )}

          {/* Core Identity Fields */}
          <div>
            <label htmlFor="ua-fullname" className="block text-[12px] font-medium text-[#292929] mb-1">
              Full Name <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="ua-fullname"
              type="text"
              value={form.fullName}
              onChange={(e) => {
                setForm((p) => ({ ...p, fullName: e.target.value }));
                if (errors.fullName) setErrors((er) => ({ ...er, fullName: undefined }));
              }}
              placeholder={isClientRole ? 'Primary client contact name' : 'e.g., Tanvi Deshmukh'}
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929]"
            />
            {errors.fullName && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.fullName}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ua-email" className="block text-[12px] font-medium text-[#292929] mb-1">
                Registered Email <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="ua-email"
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm((p) => ({ ...p, email: e.target.value }));
                  if (errors.email) setErrors((er) => ({ ...er, email: undefined }));
                }}
                placeholder="name@company.in"
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929]"
              />
              {errors.email && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="ua-contact" className="block text-[12px] font-medium text-[#292929] mb-1">
                Contact Number <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="ua-contact"
                type="tel"
                value={form.contactNumber}
                onChange={(e) => {
                  setForm((p) => ({ ...p, contactNumber: e.target.value }));
                  if (errors.contactNumber) setErrors((er) => ({ ...er, contactNumber: undefined }));
                }}
                placeholder="+91 98200 12345"
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 text-[13px] text-[#292929]"
              />
              {errors.contactNumber && (
                <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.contactNumber}</p>
              )}
            </div>
          </div>

          {/* Internal Role Organization Fields (Admin, Team Lead, Employee) */}
          {(isInternalEmployeeRole || isAdminRole) && (
            <div className="space-y-3.5 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="ua-dept" className="block text-[12px] font-medium text-[#292929] mb-1">
                    Department <span className="text-[#8E2A2A]">*</span>
                  </label>
                  <select
                    id="ua-dept"
                    value={form.department}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="h-[38px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] cursor-pointer"
                  >
                    {EMPLOYEE_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                  {errors.department && (
                    <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.department}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="ua-team" className="block text-[12px] font-medium text-[#292929] mb-1">
                    Team {isInternalEmployeeRole && <span className="text-[#8E2A2A]">*</span>}
                  </label>
                  <select
                    id="ua-team"
                    value={form.teamId}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, teamId: e.target.value }));
                      if (errors.teamId) setErrors((er) => ({ ...er, teamId: undefined }));
                    }}
                    className="h-[38px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] cursor-pointer"
                  >
                    <option value="">{isAdminRole ? 'Optional / Cross-team' : 'Select team...'}</option>
                    {departmentTeams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                  {errors.teamId && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.teamId}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="ua-designation" className="block text-[12px] font-medium text-[#292929] mb-1">
                  Designation {isInternalEmployeeRole && <span className="text-[#8E2A2A]">*</span>}
                </label>
                <input
                  id="ua-designation"
                  type="text"
                  value={form.designation}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, designation: e.target.value }));
                    if (errors.designation) setErrors((er) => ({ ...er, designation: undefined }));
                  }}
                  placeholder={
                    form.role === 'Team Lead'
                      ? 'e.g., Growth Team Lead'
                      : form.role === 'Admin'
                        ? 'e.g., Operations Administrator'
                        : 'e.g., Senior Motion Designer'
                  }
                  className="h-[38px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929]"
                />
                {errors.designation && (
                  <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.designation}</p>
                )}
              </div>
            </div>
          )}

          {/* Backend Credential Generation Notice (No frontend passwords) */}
          <div className="rounded-[12px] border border-[#D7CCB1] bg-[#E7DDC5]/45 px-3.5 py-2.5 text-[11px] text-[#3F3522] space-y-1">
            <p className="font-semibold text-[#292929]">Secure Account Setup Email</p>
            <p>
              No password is generated or stored in the frontend. After the backend creates an
              Employee or Team Lead account, it emails a one-time password setup link. Delivery
              status is reported after the backend responds.
            </p>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E1E0] px-5 py-3.5 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-user-account-form"
            disabled={isClientRole && availableClients.length === 0}
            className="h-[38px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            Create & Send Invite
          </button>
        </div>
      </div>
    </div>
  );
}
