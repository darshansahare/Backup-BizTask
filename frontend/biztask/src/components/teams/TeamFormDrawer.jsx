import { useEffect, useMemo, useState } from 'react';
import {
  EMPLOYEE_DEPARTMENTS,
  getTeamLeadsByDepartment,
} from '../../data/employeeManagementData';
import {
  getTeamMembers,
  TEAM_STATUSES,
  validateTeamForm,
} from '../../data/teamManagementData';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconClose, IconSearch } from '../icons/NavIcons';

function buildInitialForm(editingTeam, employees) {
  if (editingTeam) {
    const existingMembers = getTeamMembers(editingTeam, employees)
      .filter((m) => m.id !== editingTeam.teamLeadId)
      .map((m) => m.id);
    return {
      name: editingTeam.name || '',
      description: editingTeam.description || '',
      department: editingTeam.department || EMPLOYEE_DEPARTMENTS[0],
      teamLeadId: editingTeam.teamLeadId || '',
      memberIds: existingMembers,
      status: editingTeam.status || 'Active',
    };
  }

  const defaultDept = EMPLOYEE_DEPARTMENTS[0];
  const deptLeads = getTeamLeadsByDepartment(defaultDept, employees);
  return {
    name: '',
    description: '',
    department: defaultDept,
    teamLeadId: deptLeads[0]?.id || '',
    memberIds: [],
    status: 'Active',
  };
}

/**
 * Right-side drawer (full-screen on mobile) for Create Team & Edit Team Details.
 * Filters Team Leads and eligible members from shared Employee Management data.
 */
export default function TeamFormDrawer({
  isOpen,
  editingTeam,
  teams,
  employees,
  onClose,
  onSave,
}) {
  if (!isOpen) return null;
  return (
    <TeamFormDrawerContent
      key={editingTeam?.id || 'new-team'}
      editingTeam={editingTeam}
      teams={teams}
      employees={employees}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function TeamFormDrawerContent({
  editingTeam,
  teams,
  employees,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() => buildInitialForm(editingTeam, employees));
  const [memberSearch, setMemberSearch] = useState('');
  const [errors, setErrors] = useState({});
  const [duplicateWarning, setDuplicateWarning] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const availableLeads = useMemo(
    () => getTeamLeadsByDepartment(form.department, employees),
    [form.department, employees],
  );

  // Eligible employees in the selected department (excluding Admin/Super Admin and selected Team Lead)
  const eligibleMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return employees.filter((emp) => {
      if (emp.department !== form.department) return false;
      if (emp.role === 'Super Admin' || emp.role === 'Admin') return false;
      if (emp.id === form.teamLeadId) return false;
      if (q) {
        const hay = `${emp.fullName} ${emp.designation} ${emp.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employees, form.department, form.teamLeadId, memberSearch]);

  const selectedMemberObjects = useMemo(
    () => employees.filter((e) => form.memberIds.includes(e.id)),
    [employees, form.memberIds],
  );

  const handleDepartmentChange = (nextDept) => {
    const deptLeads = getTeamLeadsByDepartment(nextDept, employees);
    setForm((prev) => ({
      ...prev,
      department: nextDept,
      teamLeadId: deptLeads.some((l) => l.id === prev.teamLeadId)
        ? prev.teamLeadId
        : deptLeads[0]?.id || '',
      memberIds: prev.memberIds.filter((id) => {
        const emp = employees.find((e) => e.id === id);
        return emp && emp.department === nextDept;
      }),
    }));
    setDuplicateWarning('');
    setErrors((prev) => ({ ...prev, department: undefined, teamLeadId: undefined }));
  };

  const handleTeamLeadChange = (nextLeadId) => {
    if (form.memberIds.includes(nextLeadId)) {
      setDuplicateWarning(
        'Selected Team Lead was removed from the member list to prevent duplicate assignment.',
      );
    } else {
      setDuplicateWarning('');
    }
    setForm((prev) => ({
      ...prev,
      teamLeadId: nextLeadId,
      memberIds: prev.memberIds.filter((id) => id !== nextLeadId),
    }));
    if (errors.teamLeadId) setErrors((p) => ({ ...p, teamLeadId: undefined }));
  };

  const toggleMember = (empId) => {
    setDuplicateWarning('');
    if (empId === form.teamLeadId) {
      setDuplicateWarning('The assigned Team Lead is already part of this team.');
      return;
    }
    setForm((prev) => {
      const exists = prev.memberIds.includes(empId);
      return {
        ...prev,
        memberIds: exists
          ? prev.memberIds.filter((id) => id !== empId)
          : [...prev.memberIds, empId],
      };
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateTeamForm(form, teams, editingTeam?.id || null);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    onSave({
      name: form.name.trim(),
      description: form.description.trim(),
      department: form.department,
      teamLeadId: form.teamLeadId,
      memberIds: Array.from(new Set(form.memberIds)),
      status: form.status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={editingTeam ? 'Edit Team Details' : 'Create Team'}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[540px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-[#292929]">
              {editingTeam ? `Edit ${editingTeam.name}` : 'Create Team'}
            </h2>
            <p className="text-[11px] text-[#666662]">
              Configure department, Team Lead, and member assignments
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team form"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
          >
            <IconClose />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Team Name */}
            <div>
              <label htmlFor="team-name" className="block text-[12px] font-medium text-[#292929]">
                Team Name <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="team-name"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm((p) => ({ ...p, name: e.target.value }));
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder="e.g., Digital Campaigns"
                className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.name}</p>
              )}
            </div>

            {/* Team Description */}
            <div>
              <label htmlFor="team-desc" className="block text-[12px] font-medium text-[#292929]">
                Team Description <span className="text-[#8E2A2A]">*</span>
              </label>
              <textarea
                id="team-desc"
                rows={3}
                value={form.description}
                onChange={(e) => {
                  setForm((p) => ({ ...p, description: e.target.value }));
                  if (errors.description) setErrors((p) => ({ ...p, description: undefined }));
                }}
                placeholder="Describe responsibilities and focus area..."
                className="mt-1.5 w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
              />
              {errors.description && (
                <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.description}</p>
              )}
            </div>

            {/* Department & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="team-dept" className="block text-[12px] font-medium text-[#292929]">
                  Department <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="team-dept"
                  value={form.department}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {EMPLOYEE_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="team-status" className="block text-[12px] font-medium text-[#292929]">
                  Team Status
                </label>
                <select
                  id="team-status"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {TEAM_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Assign Team Lead */}
            <div>
              <label htmlFor="team-lead" className="block text-[12px] font-medium text-[#292929]">
                Assign Team Lead <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="team-lead"
                value={form.teamLeadId}
                onChange={(e) => handleTeamLeadChange(e.target.value)}
                className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="">Select Team Lead</option>
                {availableLeads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.fullName} ({lead.designation})
                  </option>
                ))}
              </select>
              {errors.teamLeadId && (
                <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.teamLeadId}</p>
              )}
            </div>

            {/* Searchable Multi-Select for Team Members */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#292929]">
                  Select Team Members ({form.memberIds.length})
                </span>
                <span className="text-[11px] text-[#666662]">
                  Filtered by {form.department}
                </span>
              </div>

              {duplicateWarning && (
                <p className="mt-1.5 rounded-[10px] border border-[#E7C658] bg-[#F5D66F]/30 px-3 py-1.5 text-[11px] font-medium text-[#292929]">
                  {duplicateWarning}
                </p>
              )}

              {/* Selected Member Chips */}
              {selectedMemberObjects.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedMemberObjects.map((emp) => (
                    <span
                      key={emp.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F5D66F]/70 px-2.5 py-1 text-[11px] font-medium text-[#292929]"
                    >
                      <span>{emp.fullName}</span>
                      <button
                        type="button"
                        onClick={() => toggleMember(emp.id)}
                        aria-label={`Remove ${emp.fullName}`}
                        className="hover:opacity-70 cursor-pointer"
                      >
                        <IconClose className="w-[12px] h-[12px]" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Search Input + Checklist */}
              <div className="mt-2 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-2.5">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E6B]">
                    <IconSearch className="w-[14px] h-[14px]" />
                  </span>
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search department employees..."
                    aria-label="Search department employees"
                    className="h-[34px] w-full rounded-[24px] border border-[#E4E1E0] bg-white pl-8 pr-3 text-[12px] text-[#292929] placeholder:text-[#8A8A85] focus:border-[#292929] focus:outline-none"
                  />
                </div>

                <div className="mt-2 max-h-[176px] overflow-y-auto space-y-1">
                  {eligibleMembers.length === 0 ? (
                    <p className="py-3 text-center text-[11px] text-[#666662]">
                      No eligible employees available in {form.department}.
                    </p>
                  ) : (
                    eligibleMembers.map((emp) => {
                      const checked = form.memberIds.includes(emp.id);
                      const inOtherTeam =
                        emp.teamId && emp.teamId !== editingTeam?.id;

                      return (
                        <label
                          key={emp.id}
                          className="flex items-center justify-between gap-2 rounded-[10px] px-2.5 py-2 hover:bg-white cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleMember(emp.id)}
                              className="h-4 w-4 rounded accent-[#292929] cursor-pointer"
                            />
                            <EmployeeAvatar
                              name={emp.fullName}
                              initials={emp.initials}
                              avatarUrl={emp.avatarUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <span className="block truncate text-[12px] font-medium text-[#292929]">
                                {emp.fullName}
                              </span>
                              <span className="block truncate text-[10px] text-[#666662]">
                                {emp.designation}
                              </span>
                            </div>
                          </div>

                          {inOtherTeam && (
                            <span className="shrink-0 rounded-full bg-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#52524E]">
                              {emp.teamName}
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              {editingTeam ? 'Save Team' : 'Create Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
