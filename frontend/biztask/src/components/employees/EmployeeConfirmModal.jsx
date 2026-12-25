import { useEffect, useState } from 'react';
import { CREATABLE_EMPLOYEE_ROLES } from '../../data/employeeManagementData';

/**
 * Confirmation modal for Account Activation/Deactivation and Role Changes.
 */
export default function EmployeeConfirmModal({
  modalState, // { type: 'toggle-status' | 'change-role', employee }
  onCancel,
  onConfirmStatusToggle,
  onConfirmRoleChange,
}) {
  if (!modalState) return null;
  return (
    <EmployeeConfirmModalContent
      key={`${modalState.type}-${modalState.employee.id}`}
      modalState={modalState}
      onCancel={onCancel}
      onConfirmStatusToggle={onConfirmStatusToggle}
      onConfirmRoleChange={onConfirmRoleChange}
    />
  );
}

function EmployeeConfirmModalContent({
  modalState,
  onCancel,
  onConfirmStatusToggle,
  onConfirmRoleChange,
}) {
  const { type, employee } = modalState;
  const [selectedRole, setSelectedRole] = useState(
    CREATABLE_EMPLOYEE_ROLES.includes(employee.role) ? employee.role : 'Employee',
  );

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const isStatus = type === 'toggle-status';
  const nextStatus = employee.status === 'Active' ? 'Inactive' : 'Active';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isStatus ? 'Confirm account status change' : 'Confirm role change'}
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white p-5">
        {isStatus ? (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">
              {nextStatus === 'Inactive' ? 'Deactivate Account?' : 'Activate Account?'}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
              Confirm changing account status for{' '}
              <strong className="text-[#292929]">{employee.fullName}</strong> ({employee.id}) to{' '}
              <strong className="text-[#292929]">{nextStatus}</strong>.
              {nextStatus === 'Inactive' &&
                ' Inactive accounts cannot log in until reactivated.'}
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onConfirmStatusToggle(employee.id, nextStatus)}
                className={[
                  'h-[36px] rounded-[8px] px-4 text-[12px] font-medium text-white cursor-pointer',
                  nextStatus === 'Inactive'
                    ? 'bg-[#8E2A2A] hover:bg-[#742020]'
                    : 'bg-[#292929] hover:bg-[#3A3A3A]',
                ].join(' ')}
              >
                {nextStatus === 'Inactive' ? 'Deactivate Account' : 'Activate Account'}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-[17px] font-semibold text-[#292929]">
              Change Account Role
            </h2>
            <p className="mt-1.5 text-[12px] text-[#52524E]">
              Update operational role for{' '}
              <strong className="text-[#292929]">{employee.fullName}</strong> ({employee.id}). Only Employee and Team Lead transitions are permitted here.
            </p>

            <div className="mt-4">
              <label htmlFor="confirm-role-select" className="block text-[12px] font-medium text-[#292929]">
                New Role
              </label>
              <select
                id="confirm-role-select"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
              >
                {CREATABLE_EMPLOYEE_ROLES.map((roleOpt) => (
                  <option key={roleOpt} value={roleOpt}>
                    {roleOpt}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedRole === employee.role}
                onClick={() => onConfirmRoleChange(employee.id, selectedRole)}
                className="h-[36px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Confirm Role Change
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
