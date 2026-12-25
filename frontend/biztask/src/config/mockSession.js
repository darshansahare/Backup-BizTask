import { PORTAL_ROLES } from './navigation';

/**
 * Clearly marked mock session and notifications for frontend layout verification
 * until backend authentication & notification APIs are connected.
 */
export const MOCK_SUPER_ADMIN_USER = {
  id: 'usr_mock_sa_01',
  linkedEmployeeId: 'EMP-1001',
  name: 'Aarav Mehta',
  initials: 'AM',
  avatarUrl: null,
  email: 'aarav.mehta@bizleap.in',
  phone: '+91 98201 11001',
  role: PORTAL_ROLES.SUPER_ADMIN,
  roleTitle: 'Super Admin',
  department: 'Platform Ops',
  teamName: 'Core Platform',
  isMock: true,
};

export const MOCK_ADMIN_USER = {
  id: 'usr_mock_adm_01',
  linkedEmployeeId: 'EMP-1002',
  name: 'Kavya Nair',
  initials: 'KN',
  avatarUrl: null,
  email: 'kavya.nair@bizleap.in',
  phone: '+91 98201 11002',
  role: PORTAL_ROLES.ADMIN,
  roleTitle: 'Admin',
  department: 'Finance & Admin',
  teamName: 'Accounts & Billing',
  isMock: true,
};

export const MOCK_TEAM_LEAD_USER = {
  id: 'usr_mock_tl_01',
  linkedEmployeeId: 'EMP-1011',
  name: 'Riya Kulkarni',
  initials: 'RK',
  avatarUrl: null,
  email: 'riya.kulkarni@bizleap.in',
  phone: '+91 98204 22111',
  role: PORTAL_ROLES.TEAM_LEAD,
  roleTitle: 'Team Lead',
  department: 'Creative & Content',
  teamId: 'team-1',
  teamName: 'Brand Studio',
  isMock: true,
};

export const MOCK_EMPLOYEE_USER = {
  id: 'usr_mock_emp_01',
  linkedEmployeeId: 'EMP-1021',
  name: 'Karan Nair',
  initials: 'KN',
  avatarUrl: null,
  email: 'karan.nair@bizleap.in',
  phone: '+91 98205 33021',
  role: PORTAL_ROLES.EMPLOYEE,
  roleTitle: 'Employee',
  designation: 'Senior Visual Designer',
  department: 'Creative & Content',
  teamId: 'team-1',
  teamName: 'Brand Studio',
  reportingManagerName: 'Riya Kulkarni',
  isMock: true,
};

export const MOCK_CLIENT_USER = {
  id: 'usr_mock_cli_01',
  clientId: 'cli-1',
  name: 'Nikhil Malhotra',
  companyName: 'Northstar Retail',
  initials: 'NM',
  avatarUrl: null,
  email: 'nikhil.malhotra@northstarretail.in',
  phone: '+91 98201 77401',
  role: PORTAL_ROLES.CLIENT,
  roleTitle: 'Client',
  teamId: 'team-1',
  teamName: 'Brand Studio',
  isMock: true,
};

export const MOCK_NOTIFICATIONS = [
  {
    id: 'notif-mock-1',
    title: 'Client onboarding awaiting review',
    detail: 'Mock alert: New submission synced for approval.',
    time: '8m ago',
    unread: true,
  },
  {
    id: 'notif-mock-2',
    title: 'Overdue invoice reminder',
    detail: 'Mock alert: Invoice #BT-2041 requires follow-up.',
    time: '1h ago',
    unread: true,
  },
  {
    id: 'notif-mock-3',
    title: 'Daily report reminder scheduled',
    detail: 'Mock alert: 7:00 PM in-app and email reminder active.',
    time: '3h ago',
    unread: false,
  },
];
