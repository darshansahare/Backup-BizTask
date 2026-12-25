import { PORTAL_ROLES, ROLE_NAVIGATION_CONFIG } from '../config/navigation';
import { buildInitials } from './employeeManagementData';

/**
 * Single shared user account model & RBAC helper utilities for Portal 01 — Super Admin Settings.
 *
 * SECURITY ARCHITECTURE NOTES:
 * - Frontend role checks and UI hiding are presentation helpers ONLY; the backend API must
 *   enforce account creation permissions, Super Admin / Admin mutual protection, duplicate
 *   email/record checks, and first-login password change enforcement.
 * - Passwords and temporary credentials MUST ONLY be generated and emailed by the backend.
 *   Never generate, store, return, display, or log real or simulated passwords in frontend JS.
 */

export const PORTAL_ACCOUNT_STATUSES = [
  'Active',
  'Invitation Pending',
  'Password Change Required',
  'Inactive',
];

export const ALL_USER_PORTAL_ROLES = [
  'Super Admin',
  'Admin',
  'Team Lead',
  'Employee',
  'Client',
];

export const ACCOUNT_ROLE_TO_PORTAL_KEY = {
  'Super Admin': PORTAL_ROLES.SUPER_ADMIN,
  Admin: PORTAL_ROLES.ADMIN,
  'Team Lead': PORTAL_ROLES.TEAM_LEAD,
  Employee: PORTAL_ROLES.EMPLOYEE,
  Client: PORTAL_ROLES.CLIENT,
};

/**
 * Returns the target portal label & default post-authentication redirect route for each role.
 */
export function getPortalRedirectMetadata(roleLabel) {
  const portalKey = ACCOUNT_ROLE_TO_PORTAL_KEY[roleLabel];
  const config = ROLE_NAVIGATION_CONFIG[portalKey];
  return {
    portalKey: portalKey || PORTAL_ROLES.EMPLOYEE,
    portalLabel: config?.portalLabel || 'Portal · BizTask',
    redirectPath: config?.items?.[0]?.path || '/dashboard',
  };
}

/**
 * Account creation authorization matrix:
 * - Super Admin: can create Admin, Team Lead, Employee, Client (never unrestricted Super Admin).
 * - Admin: can create Team Lead, Employee, Client ONLY (must NOT create Super Admin or Admin).
 * - Team Lead, Employee, Client: zero account creation or credential administration access.
 */
export function getCreatablePortalRoles(actorRole) {
  if (actorRole === PORTAL_ROLES.SUPER_ADMIN) {
    return ['Admin', 'Team Lead', 'Employee', 'Client'];
  }
  if (actorRole === PORTAL_ROLES.ADMIN) {
    return ['Team Lead', 'Employee', 'Client'];
  }
  return [];
}

export function canAccessUserManagement(actorRole) {
  return actorRole === PORTAL_ROLES.SUPER_ADMIN || actorRole === PORTAL_ROLES.ADMIN;
}

export function isProtectedPortalAccount(account) {
  if (!account) return false;
  return Boolean(
    account.isInitialSuperAdmin ||
      account.role === 'Super Admin' ||
      account.role === 'Admin',
  );
}

/**
 * Protected account guard:
 * - View details is allowed for authorized administrators (Super Admin & Admin).
 * - Super Admin and Admin cannot modify, delete, deactivate, or alter credentials of
 *   the initial protected Super Admin or one another's protected Admin/Super Admin accounts.
 * - Team Lead, Employee, and Client roles cannot perform any account or credential action.
 */
export function canAdministerUserAccount(actorRole, targetAccount, action) {
  if (!canAccessUserManagement(actorRole) || !targetAccount) return false;
  if (action === 'view') return true;

  if (isProtectedPortalAccount(targetAccount)) {
    return false;
  }

  if (action === 'resend-invite') {
    return Boolean(
      targetAccount.mustChangePassword ||
        targetAccount.accountStatus === 'Invitation Pending' ||
        targetAccount.accountStatus === 'Password Change Required',
    );
  }

  if (action === 'reset-password') {
    return targetAccount.accountStatus !== 'Inactive';
  }

  if (action === 'toggle-status') {
    return true;
  }

  return false;
}

/**
 * Builds the unified shared user account directory from existing Employees and approved Clients,
 * preventing split/duplicate account records across modules.
 */
export function buildInitialUserAccounts(employees = [], clients = []) {
  const accounts = [];

  employees.forEach((emp, idx) => {
    const portalMeta = getPortalRedirectMetadata(emp.role);
    const isInitialSuperAdmin = emp.id === 'EMP-1001' || emp.role === 'Super Admin';
    const isProtected = isInitialSuperAdmin || emp.role === 'Admin';

    // Demonstrate supported credential lifecycle statuses on non-protected operational accounts
    let accountStatus = emp.status === 'Inactive' ? 'Inactive' : 'Active';
    let mustChangePassword = false;
    let invitationState = 'Accepted & Active';
    let lastInviteSentAt = emp.joiningDate || '2026-12-01';

    if (!isProtected && emp.status === 'Active') {
      if (idx === employees.length - 1) {
        accountStatus = 'Invitation Pending';
        mustChangePassword = true;
        invitationState = 'Invitation emailed (awaiting first login)';
        lastInviteSentAt = '2026-12-18 · 10:15 AM';
      } else if (idx === employees.length - 2) {
        accountStatus = 'Password Change Required';
        mustChangePassword = true;
        invitationState = 'Temporary credential active (first-login change required)';
        lastInviteSentAt = '2026-12-17 · 04:20 PM';
      }
    }

    accounts.push({
      id: `USR-${1001 + idx}`,
      fullName: emp.fullName,
      initials: emp.initials || buildInitials(emp.fullName),
      avatarUrl: emp.avatarUrl || null,
      email: emp.email,
      contactNumber: emp.contactNumber,
      role: emp.role,
      accountStatus,
      mustChangePassword,
      isInitialSuperAdmin,
      isProtected,
      department: emp.department || '',
      teamId: emp.teamId || '',
      teamName: emp.teamName || '',
      designation: emp.designation || '',
      linkedEmployeeId: emp.id,
      linkedClientId: null,
      clientCompanyName: '',
      portalLabel: portalMeta.portalLabel,
      portalRedirectPath: portalMeta.redirectPath,
      invitationState,
      lastInviteSentAt,
      lastPasswordResetAt: null,
      createdAt: emp.joiningDate || '2026-12-01',
    });
  });

  // Provision portal accounts for initially onboarded & approved clients (leave cli-5 & cli-6 unprovisioned
  // so admins can demonstrate creating a Client portal account from an approved client record).
  const seededClientIds = new Set(['cli-1', 'cli-2', 'cli-3', 'cli-4']);
  let nextNum = 1001 + employees.length;

  clients
    .filter((cli) => seededClientIds.has(cli.id))
    .forEach((cli, cIdx) => {
      const portalMeta = getPortalRedirectMetadata('Client');
      let accountStatus = cli.status === 'Inactive' ? 'Inactive' : 'Active';
      let mustChangePassword = false;
      let invitationState = 'Accepted & Active';
      let lastInviteSentAt = cli.onboardingDate || '2026-12-01';

      if (cIdx === 3 && cli.status === 'Active') {
        accountStatus = 'Invitation Pending';
        mustChangePassword = true;
        invitationState = 'Invitation emailed (awaiting first login)';
        lastInviteSentAt = '2026-12-18 · 09:40 AM';
      }

      accounts.push({
        id: `USR-${nextNum++}`,
        fullName: cli.primaryContact,
        initials: buildInitials(cli.primaryContact),
        avatarUrl: null,
        email: cli.email,
        contactNumber: cli.phone,
        role: 'Client',
        accountStatus,
        mustChangePassword,
        isInitialSuperAdmin: false,
        isProtected: false,
        department: '',
        teamId: cli.assignedTeamId || '',
        teamName: '',
        designation: `Client Contact · ${cli.companyName}`,
        linkedEmployeeId: null,
        linkedClientId: cli.id,
        clientCompanyName: cli.companyName,
        portalLabel: portalMeta.portalLabel,
        portalRedirectPath: portalMeta.redirectPath,
        invitationState,
        lastInviteSentAt,
        lastPasswordResetAt: null,
        createdAt: cli.onboardingDate || '2026-12-01',
      });
    });

  return accounts;
}

export function validateCreateUserAccountForm(
  form,
  { actorRole, existingAccounts = [], existingEmployees = [], approvedClients = [] },
) {
  const errors = {};
  const allowedRoles = getCreatablePortalRoles(actorRole);

  if (!allowedRoles.includes(form.role)) {
    errors.role = 'Selected role is not permitted for your administrator level.';
  }

  const trimmedName = (form.fullName || '').trim();
  if (!trimmedName) {
    errors.fullName = 'Full name is required.';
  }

  const trimmedEmail = (form.email || '').trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail) {
    errors.email = 'Registered email address is required.';
  } else if (!emailRegex.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.';
  } else {
    const duplicateInAccounts = existingAccounts.some(
      (acc) => (acc.email || '').toLowerCase() === trimmedEmail,
    );
    const duplicateInEmployees = existingEmployees.some(
      (emp) => (emp.email || '').toLowerCase() === trimmedEmail,
    );
    if (duplicateInAccounts || duplicateInEmployees) {
      errors.email = 'An account or employee record with this email address already exists.';
    }
  }

  const trimmedContact = (form.contactNumber || '').trim();
  const digits = trimmedContact.replace(/[\s\-()+]/g, '');
  if (!trimmedContact) {
    errors.contactNumber = 'Contact number is required.';
  } else if (!/^\d{10,15}$/.test(digits)) {
    errors.contactNumber = 'Enter a valid 10–15 digit contact number.';
  }

  if (form.role === 'Team Lead' || form.role === 'Employee') {
    if (!form.department) {
      errors.department = 'Department is required for internal team accounts.';
    }
    if (!form.teamId) {
      errors.teamId = 'Team assignment is required.';
    }
    if (!(form.designation || '').trim()) {
      errors.designation = 'Designation is required.';
    }
  }

  if (form.role === 'Admin') {
    if (!form.department) {
      errors.department = 'Operational department is required.';
    }
  }

  if (form.role === 'Client') {
    if (!form.clientId) {
      errors.clientId = 'Select an approved client record from Client Management.';
    } else {
      const approvedRecord = approvedClients.find((c) => c.id === form.clientId);
      if (!approvedRecord) {
        errors.clientId = 'Only approved clients can receive a Client portal account.';
      } else if (existingAccounts.some((acc) => acc.linkedClientId === form.clientId)) {
        errors.clientId = 'A portal account is already provisioned for this client.';
      }
    }
  }

  return errors;
}

export function getNextUserAccountId(accounts = []) {
  const maxNum = accounts.reduce((max, acc) => {
    const num = Number(String(acc.id).replace('USR-', ''));
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 1020);
  return `USR-${maxNum + 1}`;
}

export function getNextLinkedEmployeeId(employees = []) {
  const maxNum = employees.reduce((max, emp) => {
    const num = Number(String(emp.id).replace('EMP-', ''));
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 1030);
  return `EMP-${maxNum + 1}`;
}

/**
 * Keeps the single shared user account registry synchronized when records change
 * inside Employee Management or Team Management.
 */
export function syncAccountsWithEmployees(prevAccounts = [], nextEmployees = []) {
  const empById = new Map(nextEmployees.map((emp) => [emp.id, emp]));
  let maxUsrNum = prevAccounts.reduce((max, acc) => {
    const num = Number(String(acc.id).replace('USR-', ''));
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 1020);

  const updated = prevAccounts.map((acc) => {
    if (!acc.linkedEmployeeId) return acc;
    const emp = empById.get(acc.linkedEmployeeId);
    if (!emp) return acc;
    const portalMeta = getPortalRedirectMetadata(emp.role);
    const nextStatus =
      emp.status === 'Inactive'
        ? 'Inactive'
        : acc.accountStatus === 'Inactive'
          ? acc.mustChangePassword
            ? 'Password Change Required'
            : 'Active'
          : acc.accountStatus;

    return {
      ...acc,
      fullName: emp.fullName,
      initials: emp.initials || buildInitials(emp.fullName),
      avatarUrl: emp.avatarUrl ?? acc.avatarUrl,
      email: emp.email,
      contactNumber: emp.contactNumber,
      role: emp.role,
      department: emp.department || '',
      teamId: emp.teamId || '',
      teamName: emp.teamName || '',
      designation: emp.designation || '',
      accountStatus: nextStatus,
      portalLabel: portalMeta.portalLabel,
      portalRedirectPath: portalMeta.redirectPath,
    };
  });

  const existingLinkedEmpIds = new Set(
    updated.map((a) => a.linkedEmployeeId).filter(Boolean),
  );
  const existingEmails = new Set(updated.map((a) => (a.email || '').toLowerCase()));

  nextEmployees.forEach((emp) => {
    if (existingLinkedEmpIds.has(emp.id)) return;
    if (existingEmails.has((emp.email || '').toLowerCase())) return;
    maxUsrNum += 1;
    const portalMeta = getPortalRedirectMetadata(emp.role);
    updated.push({
      id: `USR-${maxUsrNum}`,
      fullName: emp.fullName,
      initials: emp.initials || buildInitials(emp.fullName),
      avatarUrl: emp.avatarUrl || null,
      email: emp.email,
      contactNumber: emp.contactNumber,
      role: emp.role,
      accountStatus: emp.status === 'Inactive' ? 'Inactive' : 'Invitation Pending',
      mustChangePassword: true,
      isInitialSuperAdmin: false,
      isProtected: emp.role === 'Admin' || emp.role === 'Super Admin',
      department: emp.department || '',
      teamId: emp.teamId || '',
      teamName: emp.teamName || '',
      designation: emp.designation || '',
      linkedEmployeeId: emp.id,
      linkedClientId: null,
      clientCompanyName: '',
      portalLabel: portalMeta.portalLabel,
      portalRedirectPath: portalMeta.redirectPath,
      invitationState: 'Invitation queued (awaiting backend email dispatch)',
      lastInviteSentAt: 'Just now (Dec 18, 2026)',
      lastPasswordResetAt: null,
      createdAt: emp.joiningDate || '2026-12-18',
    });
  });

  return updated;
}

/**
 * Synchronizes approved client status/company edits with linked Client portal accounts.
 */
export function syncAccountsWithClients(prevAccounts = [], nextClients = []) {
  const clientById = new Map(nextClients.map((c) => [c.id, c]));
  return prevAccounts.map((acc) => {
    if (!acc.linkedClientId) return acc;
    const cli = clientById.get(acc.linkedClientId);
    if (!cli) return acc;
    const nextStatus =
      cli.status === 'Inactive'
        ? 'Inactive'
        : acc.accountStatus === 'Inactive'
          ? acc.mustChangePassword
            ? 'Password Change Required'
            : 'Active'
          : acc.accountStatus;
    return {
      ...acc,
      clientCompanyName: cli.companyName,
      designation: `Client Contact · ${cli.companyName}`,
      accountStatus: nextStatus,
    };
  });
}
