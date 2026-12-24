/**
 * Role-based frontend navigation configuration for all five BizTask portals.
 *
 * IMPORTANT SECURITY NOTE:
 * This configuration controls UI navigation presentation only. It must NOT be
 * treated as client-side authorization. All route data, actions, and RBAC rules
 * must be enforced by the backend API.
 */

export const PORTAL_ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  TEAM_LEAD: 'team_lead',
  EMPLOYEE: 'employee',
  CLIENT: 'client',
};

const SUPER_ADMIN_AND_ADMIN_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    path: '/dashboard',
    description: 'Overview of employees, attendance, tasks, projects, and clients.',
  },
  {
    id: 'tasks',
    label: 'Task Management',
    icon: 'tasks',
    path: '/tasks',
    description: 'Create tasks and assign them through departments, Team Leads, and employees.',
  },
  {
    id: 'employees',
    label: 'Employee Management',
    icon: 'employees',
    path: '/employees',
    description: 'Manage accounts, teams, roles, and employee performance.',
  },
  {
    id: 'teams',
    label: 'Team Management',
    icon: 'teams',
    path: '/teams',
    description: 'Create teams, assign Team Leads, and manage team structures.',
  },
  {
    id: 'clients',
    label: 'Client Management',
    icon: 'clients',
    path: '/clients',
    description: 'Review onboarding submissions and approve new clients.',
  },
  {
    id: 'sales-pipeline',
    label: 'Sales Pipeline',
    icon: 'sales-pipeline',
    path: '/sales-pipeline',
    description: 'Manage leads through New, Contacted, Interested, Converted, and Lost stages.',
  },
  {
    id: 'meetings',
    label: 'Meetings',
    icon: 'meetings',
    path: '/meetings',
    description: 'Schedule and manage employee, team, and client meetings.',
  },
  {
    id: 'content-calendar',
    label: 'Content Calendar',
    icon: 'content-calendar',
    path: '/content-calendar',
    description: 'Manage shared publishing schedules and content across portals.',
  },
  {
    id: 'attendance',
    label: 'Attendance & Leave',
    icon: 'attendance',
    path: '/attendance',
    description: 'Monitor attendance, leave, half-days, and work-from-home records.',
  },
  {
    id: 'reviews-reports',
    label: 'Reviews & Reports',
    icon: 'reviews-reports',
    path: '/reviews-reports',
    description: 'Review employee reports, submitted work, and client feedback.',
  },
  {
    id: 'invoices-finance',
    label: 'Invoices & Finance',
    icon: 'invoices-finance',
    path: '/invoices-finance',
    description: 'Create invoices, track payments, and monitor overdue invoices.',
  },
  {
    id: 'growth-analytics',
    label: 'Growth Analytics',
    icon: 'growth-analytics',
    path: '/growth-analytics',
    description: 'Track business growth and performance metrics.',
  },
  {
    id: 'activity-logs',
    label: 'Activity Logs',
    icon: 'activity-logs',
    path: '/activity-logs',
    description: 'Monitor logins and important user activities.',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    path: '/settings',
    description: 'Manage contact details, authorization, reminders, and alerts.',
  },
];

export const ROLE_NAVIGATION_CONFIG = {
  [PORTAL_ROLES.SUPER_ADMIN]: {
    portalLabel: 'Portal 01 · Super Admin',
    items: SUPER_ADMIN_AND_ADMIN_ITEMS,
  },
  [PORTAL_ROLES.ADMIN]: {
    portalLabel: 'Portal 02 · Admin',
    items: SUPER_ADMIN_AND_ADMIN_ITEMS,
  },
  [PORTAL_ROLES.TEAM_LEAD]: {
    portalLabel: 'Portal 03 · Team Lead',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', path: '/dashboard', description: 'Overview of team members, assigned tasks, pending reviews, and deadlines.' },
      { id: 'my-tasks', label: 'My Tasks', icon: 'tasks', path: '/my-tasks', description: 'View and manage tasks assigned to the Team Lead.' },
      { id: 'tasks', label: 'Team Tasks', icon: 'tasks', path: '/team-tasks', description: 'Assign tasks to team employees and monitor their progress.' },
      { id: 'teams', label: 'My Team', icon: 'teams', path: '/my-team', description: 'View team members, roles, responsibilities, and workload.' },
      { id: 'reviews-reports', label: 'Task Reviews', icon: 'reviews-reports', path: '/task-reviews', description: 'Review employee submissions, approve work, or request changes.' },
      { id: 'attendance', label: 'Attendance', icon: 'attendance', path: '/attendance', description: 'Monitor team attendance, leave, half-days, and WFH records.' },
      { id: 'daily-reports', label: 'Daily Reports', icon: 'reviews-reports', path: '/daily-reports', description: 'View and review daily work reports submitted by team members.' },
      { id: 'meetings', label: 'Meetings', icon: 'meetings', path: '/meetings', description: 'Schedule and manage team and client meetings.' },
      { id: 'content-calendar', label: 'Content Calendar', icon: 'content-calendar', path: '/content-calendar', description: 'View, create, edit, and manage shared content schedules.' },
      { id: 'clients', label: 'Projects & Clients', icon: 'clients', path: '/projects-clients', description: 'View assigned projects, client details, and project updates.' },
      { id: 'growth-analytics', label: 'Team Analytics', icon: 'growth-analytics', path: '/team-analytics', description: 'Monitor team performance, task completion, and monthly reports.' },
      { id: 'settings', label: 'Settings', icon: 'settings', path: '/settings', description: 'Manage personal profile, password, email, and contact details.' },
    ],
  },
  [PORTAL_ROLES.EMPLOYEE]: {
    portalLabel: 'Portal 04 · Employee',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', path: '/dashboard', description: 'Overview of assigned tasks, upcoming deadlines, and attendance.' },
      { id: 'my-tasks', label: 'My Tasks', icon: 'tasks', path: '/my-tasks', description: 'View assigned tasks, priorities, deadlines, and current status.' },
      { id: 'task-submissions', label: 'Task Submissions', icon: 'reviews-reports', path: '/submissions', description: 'Submit completed work and deliverables for Team Lead review.' },
      { id: 'daily-reports', label: 'Daily Work Report', icon: 'reviews-reports', path: '/daily-report', description: 'Submit daily activities, completed work, and progress updates.' },
      { id: 'attendance', label: 'Attendance', icon: 'attendance', path: '/attendance', description: 'Check in with photo and GPS, view history, and submit leave or WFH requests.' },
      { id: 'meetings', label: 'Meetings', icon: 'meetings', path: '/meetings', description: 'View scheduled meetings and create meeting requests.' },
      { id: 'content-calendar', label: 'Content Calendar', icon: 'content-calendar', path: '/content-calendar', description: 'View shared content schedules in read-only mode.' },
      { id: 'teams', label: 'My Team', icon: 'teams', path: '/my-team', description: 'View Team Lead details and relevant team information.' },
      { id: 'settings', label: 'Settings', icon: 'settings', path: '/settings', description: 'Update personal profile, email, contact number, and password.' },
    ],
  },
  [PORTAL_ROLES.CLIENT]: {
    portalLabel: 'Portal 05 · Client',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', path: '/dashboard', description: 'View new tasks, ongoing work, assigned team members, and project progress.' },
      { id: 'work-requests', label: 'Work Requests', icon: 'tasks', path: '/work-requests', description: 'Submit new work requests for Admin approval.' },
      { id: 'reviews-notes', label: 'Reviews & Notes', icon: 'reviews-reports', path: '/reviews-notes', description: 'Approve, reject, or request changes to submitted work.' },
      { id: 'invoices', label: 'Invoices', icon: 'invoices-finance', path: '/invoices', description: 'View and download invoices and check payment status.' },
      { id: 'content-calendar', label: 'Content Calendar', icon: 'content-calendar', path: '/content-calendar', description: 'View scheduled and upcoming content.' },
      { id: 'growth', label: 'Growth Analytics', icon: 'growth-analytics', path: '/growth', description: 'Monitor business performance and growth.' },
      { id: 'meetings', label: 'Meetings', icon: 'meetings', path: '/meetings', description: 'View meetings and important updates.' },
      { id: 'settings', label: 'Settings', icon: 'settings', path: '/settings', description: 'Manage your profile, security, and notification preferences.' },
    ],
  },
};

export function getPortalNavigation(role) {
  return ROLE_NAVIGATION_CONFIG[role] ?? ROLE_NAVIGATION_CONFIG[PORTAL_ROLES.SUPER_ADMIN];
}

export const PORTAL_ROUTE_PREFIXES = {
  [PORTAL_ROLES.SUPER_ADMIN]: '',
  [PORTAL_ROLES.ADMIN]: '/admin',
  [PORTAL_ROLES.TEAM_LEAD]: '/team-lead',
  [PORTAL_ROLES.EMPLOYEE]: '/employee',
  [PORTAL_ROLES.CLIENT]: '/client',
};

export function getPortalHomePath(role) {
  const prefix = PORTAL_ROUTE_PREFIXES[role] || '';
  return `${prefix}/dashboard`;
}

export function buildPortalPath(role, itemId, navItems = []) {
  const prefix = PORTAL_ROUTE_PREFIXES[role] || '';
  if (itemId === '__profile__') {
    return `${prefix}/profile`;
  }
  const matchedPath = navItems.find((item) => item.id === itemId)?.path || '/dashboard';
  return `${prefix}${matchedPath}`;
}

/**
 * Parses URL pathname into `{ routePortalRole, itemId, isProfileView }`.
 * Supports `/admin/...` for Portal 02 — Admin and root module paths for Portal 01 — Super Admin.
 */
export function parsePortalPathname(pathname = '/', authenticatedRole = PORTAL_ROLES.SUPER_ADMIN) {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') {
    return {
      viewType: 'landing',
      routePortalRole: authenticatedRole,
      itemId: 'dashboard',
      isProfileView: false,
    };
  }
  if (normalized === '/login') {
    return {
      viewType: 'login',
      routePortalRole: authenticatedRole,
      itemId: 'dashboard',
      isProfileView: false,
    };
  }
  const adminNav = getPortalNavigation(PORTAL_ROLES.ADMIN).items;
  const tlNav = getPortalNavigation(PORTAL_ROLES.TEAM_LEAD).items;
  const empNav = getPortalNavigation(PORTAL_ROLES.EMPLOYEE).items;
  const cliNav = getPortalNavigation(PORTAL_ROLES.CLIENT).items;
  const saNav = getPortalNavigation(PORTAL_ROLES.SUPER_ADMIN).items;

  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    const subPath = normalized === '/admin' ? '/dashboard' : normalized.slice('/admin'.length);
    if (subPath === '/profile') {
      return {
        routePortalRole: PORTAL_ROLES.ADMIN,
        itemId: '__profile__',
        isProfileView: true,
      };
    }
    const matched = adminNav.find((item) => item.path === subPath);
    return {
      routePortalRole: PORTAL_ROLES.ADMIN,
      itemId: matched ? matched.id : 'dashboard',
      isProfileView: false,
    };
  }

  if (normalized === '/team-lead' || normalized.startsWith('/team-lead/')) {
    const subPath =
      normalized === '/team-lead' ? '/dashboard' : normalized.slice('/team-lead'.length);
    if (subPath === '/profile') {
      return {
        routePortalRole: PORTAL_ROLES.TEAM_LEAD,
        itemId: '__profile__',
        isProfileView: true,
      };
    }
    const matched = tlNav.find((item) => item.path === subPath);
    return {
      routePortalRole: PORTAL_ROLES.TEAM_LEAD,
      itemId: matched ? matched.id : 'dashboard',
      isProfileView: false,
    };
  }

  if (normalized === '/employee' || normalized.startsWith('/employee/')) {
    const subPath =
      normalized === '/employee' ? '/dashboard' : normalized.slice('/employee'.length);
    if (subPath === '/profile') {
      return {
        routePortalRole: PORTAL_ROLES.EMPLOYEE,
        itemId: '__profile__',
        isProfileView: true,
      };
    }
    if (subPath === '/attendance-history') {
      return {
        routePortalRole: PORTAL_ROLES.EMPLOYEE,
        itemId: 'attendance',
        isProfileView: false,
        attendanceInitialTab: 'history',
      };
    }
    if (subPath === '/leave-wfh') {
      return {
        routePortalRole: PORTAL_ROLES.EMPLOYEE,
        itemId: 'attendance',
        isProfileView: false,
        attendanceInitialTab: 'leave-wfh',
      };
    }
    const matched = empNav.find((item) => item.path === subPath);
    return {
      routePortalRole: PORTAL_ROLES.EMPLOYEE,
      itemId: matched ? matched.id : 'dashboard',
      isProfileView: false,
    };
  }

  if (normalized === '/client' || normalized.startsWith('/client/')) {
    const subPath =
      normalized === '/client' ? '/dashboard' : normalized.slice('/client'.length);
    if (subPath === '/profile') {
      return {
        routePortalRole: PORTAL_ROLES.CLIENT,
        itemId: '__profile__',
        isProfileView: true,
      };
    }
    if (subPath === '/settings') {
      return {
        routePortalRole: PORTAL_ROLES.CLIENT,
        itemId: 'settings',
        isProfileView: false,
      };
    }
    if (subPath === '/notifications') {
      return {
        routePortalRole: PORTAL_ROLES.CLIENT,
        itemId: 'settings',
        isProfileView: false,
        settingsSection: 'notifications',
      };
    }
    const matched = cliNav.find((item) => item.path === subPath);
    return {
      routePortalRole: PORTAL_ROLES.CLIENT,
      itemId: matched ? matched.id : 'dashboard',
      isProfileView: false,
    };
  }

  if (normalized === '/profile') {
    return {
      routePortalRole:
        authenticatedRole === PORTAL_ROLES.ADMIN ||
        authenticatedRole === PORTAL_ROLES.TEAM_LEAD ||
        authenticatedRole === PORTAL_ROLES.EMPLOYEE ||
        authenticatedRole === PORTAL_ROLES.CLIENT
          ? authenticatedRole
          : PORTAL_ROLES.SUPER_ADMIN,
      itemId: '__profile__',
      isProfileView: true,
    };
  }

  const matchedSa = saNav.find((item) => item.path === normalized);
  if (!matchedSa) {
    return {
      viewType: 'not-found',
      routePortalRole: null,
      itemId: null,
      isProfileView: false,
    };
  }
  return {
    viewType: 'portal',
    routePortalRole:
      authenticatedRole === PORTAL_ROLES.ADMIN ||
      authenticatedRole === PORTAL_ROLES.TEAM_LEAD ||
      authenticatedRole === PORTAL_ROLES.EMPLOYEE ||
      authenticatedRole === PORTAL_ROLES.CLIENT
        ? authenticatedRole
        : PORTAL_ROLES.SUPER_ADMIN,
    itemId: matchedSa.id,
    isProfileView: false,
  };
}

/**
 * Role-based portal route access check (for frontend UX preparation; backend enforces auth).
 */
export function canAccessPortalRoute(authenticatedRole, requestedPortalRole) {
  return authenticatedRole === requestedPortalRole;
}

/**
 * Resolves the target portal route for a backend-verified authenticated role.
 * External login/auth wrappers can call this after `/api/auth/login` or `/api/auth/me`
 * to redirect users to their role's authorized portal or enforce route isolation.
 */
export function resolveAuthenticatedPortalRoute(pathname = '/', authenticatedRole) {
  const validRoles = Object.values(PORTAL_ROLES);
  const verifiedRole = validRoles.includes(authenticatedRole)
    ? authenticatedRole
    : PORTAL_ROLES.SUPER_ADMIN;
  const parsed = parsePortalPathname(pathname, verifiedRole);
  if (parsed.viewType === 'not-found') {
    return {
      role: verifiedRole,
      itemId: 'dashboard',
      isProfileView: false,
      attendanceInitialTab: undefined,
      redirectPath: getPortalHomePath(verifiedRole),
      unauthorizedRoute: false,
    };
  }
  const authorized = canAccessPortalRoute(verifiedRole, parsed.routePortalRole);

  if (!authorized) {
    return {
      role: verifiedRole,
      itemId: 'dashboard',
      isProfileView: false,
      attendanceInitialTab: undefined,
      redirectPath: getPortalHomePath(verifiedRole),
      unauthorizedRoute: true,
    };
  }

  const navItems = getPortalNavigation(verifiedRole).items;
  return {
    role: verifiedRole,
    itemId: parsed.itemId,
    isProfileView: parsed.isProfileView,
    attendanceInitialTab: parsed.attendanceInitialTab,
    redirectPath: buildPortalPath(verifiedRole, parsed.itemId, navItems),
    unauthorizedRoute: false,
  };
}
