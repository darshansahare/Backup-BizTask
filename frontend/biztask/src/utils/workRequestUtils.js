export const WORK_REQUEST_PENDING_STATUS = 'Pending Approval';

export function normalizeWorkRequestStatus(status) {
  const lower = String(status || '').trim().toLowerCase();
  if (lower === 'approved') return 'Approved';
  if (lower === 'rejected') return 'Rejected';
  return WORK_REQUEST_PENDING_STATUS;
}

export function isPendingWorkRequest(request) {
  return normalizeWorkRequestStatus(request?.status) === WORK_REQUEST_PENDING_STATUS;
}

export function filterWorkRequestsForClient(workRequests = [], clientId = '') {
  if (!clientId) return workRequests;
  return workRequests.filter((r) => !r.clientId || r.clientId === clientId);
}

export function filterWorkRequestsForTeamLead({
  workRequests = [],
  user = null,
  teams = [],
  clients = [],
  tasks = [],
}) {
  const leadEmployeeId = user?.linkedEmployeeId || '';
  const leadUserId = user?.id || '';
  const ledTeamIds = new Set(
    teams
      .filter(
        (t) =>
          (leadEmployeeId && t.teamLeadId === leadEmployeeId) ||
          (leadUserId && t.teamLeadId === leadUserId) ||
          (user?.teamId && t.id === user.teamId),
      )
      .map((t) => t.id),
  );
  if (user?.teamId) ledTeamIds.add(user.teamId);

  if (ledTeamIds.size === 0 && tasks.length === 0) {
    return workRequests;
  }

  const scopedClientIds = new Set(
    clients.filter((c) => ledTeamIds.has(c.assignedTeamId)).map((c) => c.id),
  );
  const scopedProjectIds = new Set();
  const scopedTaskIds = new Set();
  tasks.forEach((t) => {
    const inLeadTeam =
      ledTeamIds.has(t.teamId) ||
      (leadUserId && t.teamLeadId === leadUserId) ||
      (leadEmployeeId && t.teamLeadId === leadEmployeeId);
    if (!inLeadTeam) return;
    if (t.clientId) scopedClientIds.add(t.clientId);
    if (t.projectId) scopedProjectIds.add(t.projectId);
    if (t.id) scopedTaskIds.add(t.id);
    if (t.taskId) scopedTaskIds.add(t.taskId);
  });

  return workRequests.filter((r) => {
    if (r.assignedTeamId && ledTeamIds.has(r.assignedTeamId)) return true;
    if (r.teamId && ledTeamIds.has(r.teamId)) return true;
    if (r.clientId && scopedClientIds.has(r.clientId)) return true;
    if (r.projectId && scopedProjectIds.has(r.projectId)) return true;
    if (r.linkedTaskId && scopedTaskIds.has(r.linkedTaskId)) return true;
    return false;
  });
}

export function filterWorkRequestsForEmployee({
  workRequests = [],
  user = null,
  tasks = [],
}) {
  const empName = String(user?.name || '').trim().toLowerCase();
  const empId = user?.linkedEmployeeId || '';
  const myTasks = tasks.filter((t) => {
    if (empId && t.assignedEmployeeId && t.assignedEmployeeId === empId) return true;
    if (empName && String(t.assignedEmployee || '').trim().toLowerCase() === empName) return true;
    return false;
  });

  const myClientIds = new Set(myTasks.map((t) => t.clientId).filter(Boolean));
  const myProjectIds = new Set(myTasks.map((t) => t.projectId).filter(Boolean));
  const myTaskIds = new Set(
    myTasks.flatMap((t) => [t.id, t.taskId].filter(Boolean)),
  );

  return workRequests.filter((r) => {
    if (empName && String(r.assignedEmployee || '').trim().toLowerCase() === empName) return true;
    if (r.linkedTaskId && myTaskIds.has(r.linkedTaskId)) return true;
    if (r.projectId && myProjectIds.has(r.projectId)) return true;
    if (r.clientId && myClientIds.has(r.clientId)) return true;
    return false;
  });
}
