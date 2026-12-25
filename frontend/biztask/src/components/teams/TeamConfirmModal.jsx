import { useEffect, useState } from 'react';
import { getTeamLeadsByDepartment } from '../../data/employeeManagementData';

/**
 * Confirmation modal for Team Lead changes, member additions/removals, and team status changes.
 */
export default function TeamConfirmModal({
  modalState, // { type: 'change-lead' | 'toggle-status' | 'add-member' | 'remove-member', team, employee? }
  employees,
  onCancel,
  onConfirmChangeLead,
  onConfirmToggleStatus,
  onConfirmAddMember,
  onConfirmRemoveMember,
  onConfirmDeleteTeam,
}) {
  if (!modalState) return null;
  return (
    <TeamConfirmModalContent
      key={`${modalState.type}-${modalState.team.id}-${modalState.employee?.id || ''}`}
      modalState={modalState}
      employees={employees}
      onCancel={onCancel}
      onConfirmChangeLead={onConfirmChangeLead}
      onConfirmToggleStatus={onConfirmToggleStatus}
      onConfirmAddMember={onConfirmAddMember}
      onConfirmRemoveMember={onConfirmRemoveMember}
      onConfirmDeleteTeam={onConfirmDeleteTeam}
    />
  );
}

function TeamConfirmModalContent({
  modalState,
  employees,
  onCancel,
  onConfirmChangeLead,
  onConfirmToggleStatus,
  onConfirmAddMember,
  onConfirmRemoveMember,
  onConfirmDeleteTeam,
}) {
  const { type, team, employee } = modalState;
  const deptLeads = getTeamLeadsByDepartment(team.department, employees);
  const availableLeads = deptLeads.length
    ? deptLeads
    : employees.filter((e) => e.status === 'Active' && e.role === 'Team Lead');
  const [selectedLeadId, setSelectedLeadId] = useState(team.teamLeadId || availableLeads[0]?.id || '');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  const nextStatus = team.status === 'Active' ? 'Inactive' : 'Active';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm team update"
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white p-5">
        {type === 'change-lead' && (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">Change Team Lead</h2>
            <p className="mt-1.5 text-[12px] text-[#52524E]">
              Select a new active Team Lead in <strong>{team.department}</strong> for{' '}
              <strong>{team.name}</strong>. Existing employee accounts and tasks will remain intact.
            </p>

            <div className="mt-4">
              <label htmlFor="team-modal-lead" className="block text-[12px] font-medium text-[#292929]">
                New Team Lead
              </label>
              <select
                id="team-modal-lead"
                value={selectedLeadId}
                onChange={(e) => setSelectedLeadId(e.target.value)}
                className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
              >
                {availableLeads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.fullName} ({lead.designation})
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedLeadId || selectedLeadId === team.teamLeadId}
                onClick={() => onConfirmChangeLead(team.id, selectedLeadId)}
                className="h-[36px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Confirm Lead Change
              </button>
            </div>
          </>
        )}

        {type === 'toggle-status' && (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">
              {nextStatus === 'Inactive' ? 'Deactivate Team?' : 'Activate Team?'}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Change status of <strong className="text-[#292929]">{team.name}</strong> to{' '}
              <strong className="text-[#292929]">{nextStatus}</strong>? Employee accounts and existing task records will not be deleted.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmToggleStatus(team.id, nextStatus)}
                className={[
                  'h-[36px] rounded-[24px] px-4 text-[12px] font-medium text-white cursor-pointer',
                  nextStatus === 'Inactive'
                    ? 'bg-[#8E2A2A] hover:bg-[#742020]'
                    : 'bg-[#292929] hover:bg-[#3A3A3A]',
                ].join(' ')}
              >
                Confirm {nextStatus}
              </button>
            </div>
          </>
        )}

        {type === 'add-member' && employee && (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">Add Team Member?</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Assign <strong className="text-[#292929]">{employee.fullName}</strong> ({employee.id}) to{' '}
              <strong className="text-[#292929]">{team.name}</strong>? Their employee team assignment and reporting lead will update across shared records.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmAddMember(team.id, employee.id)}
                className="h-[36px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
              >
                Confirm Assignment
              </button>
            </div>
          </>
        )}

        {type === 'remove-member' && employee && (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">Remove Team Member?</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Remove <strong className="text-[#292929]">{employee.fullName}</strong> from{' '}
              <strong className="text-[#292929]">{team.name}</strong>? Their employee account and existing task history will remain intact.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmRemoveMember(team.id, employee.id)}
                className="h-[36px] rounded-[24px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742020] cursor-pointer"
              >
                Confirm Removal
              </button>
            </div>
          </>
        )}

        {type === 'delete-team' && (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">Delete Team Branch?</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Delete <strong className="text-[#292929]">{team.name}</strong>? Assigned members will be unassigned from this team while preserving their employee accounts and task history.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmDeleteTeam?.(team.id)}
                className="h-[36px] rounded-[24px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742020] cursor-pointer"
              >
                Delete Branch
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
