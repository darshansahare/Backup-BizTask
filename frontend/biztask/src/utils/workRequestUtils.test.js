import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterWorkRequestsForClient,
  filterWorkRequestsForEmployee,
  filterWorkRequestsForTeamLead,
  isPendingWorkRequest,
  normalizeWorkRequestStatus,
  WORK_REQUEST_PENDING_STATUS,
} from './workRequestUtils.js';

test('normalizeWorkRequestStatus uses Pending Approval as canonical pending status', () => {
  assert.equal(normalizeWorkRequestStatus('Pending Approval'), WORK_REQUEST_PENDING_STATUS);
  assert.equal(normalizeWorkRequestStatus('pending approval'), WORK_REQUEST_PENDING_STATUS);
  assert.equal(normalizeWorkRequestStatus('Pending'), WORK_REQUEST_PENDING_STATUS);
  assert.equal(normalizeWorkRequestStatus('approved'), 'Approved');
  assert.equal(normalizeWorkRequestStatus('Rejected'), 'Rejected');
  assert.equal(isPendingWorkRequest({ status: 'Pending Approval' }), true);
  assert.equal(isPendingWorkRequest({ status: 'Pending' }), true);
  assert.equal(isPendingWorkRequest({ status: 'Approved' }), false);
});

test('filterWorkRequestsForClient scopes strictly to clientId', () => {
  const list = [
    { id: 'WR-1', clientId: 'CLI-1', status: 'Pending Approval' },
    { id: 'WR-2', clientId: 'CLI-2', status: 'Pending Approval' },
  ];
  assert.deepEqual(
    filterWorkRequestsForClient(list, 'CLI-1').map((r) => r.id),
    ['WR-1'],
  );
});

test('filterWorkRequestsForTeamLead scopes to team clients, projects, and tasks', () => {
  const list = [
    { id: 'WR-1', clientId: 'CLI-1', status: 'Pending Approval' },
    { id: 'WR-2', clientId: 'CLI-2', status: 'Pending Approval' },
    { id: 'WR-3', clientId: 'CLI-3', projectId: 'PRJ-9', status: 'Pending Approval' },
  ];
  const scoped = filterWorkRequestsForTeamLead({
    workRequests: list,
    user: { id: 'U-TL', linkedEmployeeId: 'EMP-TL', teamId: 'team-1' },
    teams: [{ id: 'team-1', teamLeadId: 'EMP-TL' }],
    clients: [
      { id: 'CLI-1', assignedTeamId: 'team-1' },
      { id: 'CLI-2', assignedTeamId: 'team-2' },
    ],
    tasks: [{ id: 'T-1', teamId: 'team-1', projectId: 'PRJ-9' }],
  });
  assert.deepEqual(
    scoped.map((r) => r.id),
    ['WR-1', 'WR-3'],
  );
});

test('filterWorkRequestsForEmployee scopes to employee assigned tasks and work', () => {
  const list = [
    { id: 'WR-1', clientId: 'CLI-1', projectId: 'PRJ-1', status: 'Pending Approval' },
    { id: 'WR-2', clientId: 'CLI-2', projectId: 'PRJ-2', status: 'Pending Approval' },
    { id: 'WR-3', clientId: 'CLI-3', assignedEmployee: 'Asha Rao', status: 'Pending Approval' },
  ];
  const scoped = filterWorkRequestsForEmployee({
    workRequests: list,
    user: { name: 'Asha Rao', linkedEmployeeId: 'EMP-10' },
    tasks: [{ id: 'T-10', assignedEmployee: 'Asha Rao', clientId: 'CLI-1', projectId: 'PRJ-1' }],
  });
  assert.deepEqual(
    scoped.map((r) => r.id),
    ['WR-1', 'WR-3'],
  );
});
