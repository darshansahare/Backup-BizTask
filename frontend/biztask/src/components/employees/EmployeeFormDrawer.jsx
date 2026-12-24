import { useEffect, useMemo, useState } from 'react';
import { getTodayDateStr } from '../../utils/dateTime';
import {
  buildInitials,
  CREATABLE_EMPLOYEE_ROLES,
  EMPLOYEE_DEPARTMENTS,
  getTeamLeadsByDepartment,
  getTeamsByDepartment,
  TEAMS,
  validateEmployeeForm,
} from '../../data/employeeManagementData';
import { IconClose, IconUpload } from '../icons/NavIcons';
import EmployeeAvatar from './EmployeeAvatar';

function suggestNextEmployeeId(employees) {
  const maxNum = employees.reduce((max, emp) => {
    const parsed = Number(String(emp.id).replace('EMP-', ''));
    return Number.isFinite(parsed) ? Math.max(max, parsed) : max;
  }, 1026);
  return `EMP-${maxNum + 1}`;
}

function buildInitialForm(editingEmployee, employees) {
  if (editingEmployee) {
    return {
      id: editingEmployee.id,
      fullName: editingEmployee.fullName || '',
      email: editingEmployee.email || '',
      contactNumber: editingEmployee.contactNumber || '',
      designation: editingEmployee.designation || '',
      department: editingEmployee.department || EMPLOYEE_DEPARTMENTS[0],
      role: CREATABLE_EMPLOYEE_ROLES.includes(editingEmployee.role)
        ? editingEmployee.role
        : 'Employee',
      teamId: editingEmployee.teamId || '',
      reportingManagerId: editingEmployee.reportingManagerId || '',
      joiningDate: editingEmployee.joiningDate || getTodayDateStr(),
      avatarUrl: editingEmployee.avatarUrl || null,
    };
  }

  const defaultDept = EMPLOYEE_DEPARTMENTS[0];
  const deptTeams = getTeamsByDepartment(defaultDept);
  const deptLeads = getTeamLeadsByDepartment(defaultDept, employees);

  return {
    id: suggestNextEmployeeId(employees),
    fullName: '',
    email: '',
    contactNumber: '',
    designation: '',
    department: defaultDept,
    role: 'Employee',
    teamId: deptTeams[0]?.id || '',
    reportingManagerId: deptLeads[0]?.id || '',
    joiningDate: getTodayDateStr(),
    avatarUrl: null,
  };
}

/**
 * Right-side drawer (desktop/tablet) and full-screen modal form (mobile)
 * for Add Employee / Edit Employee Details.
 */
export default function EmployeeFormDrawer({
  isOpen,
  editingEmployee,
  employees,
  teams = TEAMS,
  onClose,
  onSave,
}) {
  if (!isOpen) return null;
  return (
    <EmployeeFormDrawerContent
      key={editingEmployee?.id || 'new-employee'}
      editingEmployee={editingEmployee}
      employees={employees}
      teams={teams}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function EmployeeFormDrawerContent({ editingEmployee, employees, teams, onClose, onSave }) {
  const [form, setForm] = useState(() => buildInitialForm(editingEmployee, employees));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const availableTeams = useMemo(
    () => teams.filter((t) => t.department === form.department),
    [teams, form.department],
  );

  const availableLeads = useMemo(
    () =>
      getTeamLeadsByDepartment(form.department, employees).filter(
        (lead) => lead.id !== editingEmployee?.id,
      ),
    [form.department, employees, editingEmployee?.id],
  );

  const handleDepartmentChange = (nextDept) => {
    const deptTeams = teams.filter((t) => t.department === nextDept);
    const deptLeads = getTeamLeadsByDepartment(nextDept, employees).filter(
      (lead) => lead.id !== editingEmployee?.id,
    );
    setForm((prev) => ({
      ...prev,
      department: nextDept,
      teamId: deptTeams.some((t) => t.id === prev.teamId)
        ? prev.teamId
        : deptTeams[0]?.id || '',
      reportingManagerId:
        prev.role === 'Employee'
          ? deptLeads.some((l) => l.id === prev.reportingManagerId)
            ? prev.reportingManagerId
            : deptLeads[0]?.id || ''
          : prev.reportingManagerId,
    }));
    setErrors((prev) => ({ ...prev, department: undefined, teamId: undefined }));
  };

  const handlePhotoUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, avatarUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validateEmployeeForm(
      form,
      employees,
      editingEmployee?.id || null,
    );
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const selectedTeam = teams.find((t) => t.id === form.teamId) || null;
    const selectedLead =
      employees.find((e) => e.id === form.reportingManagerId) || null;

    onSave({
      id: form.id.trim().toUpperCase(),
      fullName: form.fullName.trim(),
      initials: buildInitials(form.fullName),
      avatarUrl: form.avatarUrl,
      email: form.email.trim().toLowerCase(),
      contactNumber: form.contactNumber.trim(),
      designation: form.designation.trim(),
      department: form.department,
      role: form.role,
      teamId: form.teamId,
      teamName: selectedTeam?.name || '',
      reportingManagerId:
        form.role === 'Employee' && selectedLead ? selectedLead.id : null,
      reportingManagerName:
        form.role === 'Employee' && selectedLead
          ? selectedLead.fullName
          : 'Organization Admin',
      joiningDate: form.joiningDate,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={editingEmployee ? 'Edit Employee Details' : 'Add Employee'}
    >
      <div onClick={onClose} className="fixed inset-0 bg-black/40" />

      <div className="relative z-10 flex h-full w-full sm:max-w-[540px] flex-col bg-white border-l border-[#E4E1E0]">
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#E4E1E0] px-5">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-[#292929]">
              {editingEmployee ? `Edit ${editingEmployee.id}` : 'Add Employee'}
            </h2>
            <p className="text-[11px] text-[#666662]">
              {editingEmployee
                ? 'Update profile, department, and team assignment'
                : 'Create an Employee or Team Lead account'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close employee form"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0] cursor-pointer"
          >
            <IconClose />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Optional Photo Upload & Preview */}
            <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5">
              <EmployeeAvatar
                name={form.fullName || 'New Employee'}
                initials={buildInitials(form.fullName || 'NE')}
                avatarUrl={form.avatarUrl}
                size="lg"
              />
              <div className="flex-1 min-w-[180px]">
                <span className="block text-[12px] font-semibold text-[#292929]">
                  Profile Photo (Optional)
                </span>
                <p className="text-[11px] text-[#666662]">
                  PNG or JPG preview for directory display.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-[32px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer">
                    <IconUpload />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                  {form.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, avatarUrl: null }))}
                      className="text-[11px] font-medium text-[#8E2A2A] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Full Name & Employee ID */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="emp-fullname" className="block text-[12px] font-medium text-[#292929]">
                  Full Name <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="emp-fullname"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, fullName: e.target.value }));
                    if (errors.fullName) setErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  placeholder="e.g., Tanvi Deshmukh"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.fullName && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-id" className="block text-[12px] font-medium text-[#292929]">
                  Employee ID <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="emp-id"
                  type="text"
                  value={form.id}
                  disabled={Boolean(editingEmployee)}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, id: e.target.value }));
                    if (errors.id) setErrors((p) => ({ ...p, id: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] disabled:opacity-65 focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.id && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.id}</p>
                )}
              </div>
            </div>

            {/* Email & Contact Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="emp-email" className="block text-[12px] font-medium text-[#292929]">
                  Email Address <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="emp-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, email: e.target.value }));
                    if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                  }}
                  placeholder="name@bizleap.in"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-contact" className="block text-[12px] font-medium text-[#292929]">
                  Contact Number <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="emp-contact"
                  type="tel"
                  value={form.contactNumber}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, contactNumber: e.target.value }));
                    if (errors.contactNumber)
                      setErrors((p) => ({ ...p, contactNumber: undefined }));
                  }}
                  placeholder="+91 98200 12345"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.contactNumber && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.contactNumber}
                  </p>
                )}
              </div>
            </div>

            {/* Designation & Joining Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="emp-designation" className="block text-[12px] font-medium text-[#292929]">
                  Designation <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="emp-designation"
                  type="text"
                  value={form.designation}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, designation: e.target.value }));
                    if (errors.designation)
                      setErrors((p) => ({ ...p, designation: undefined }));
                  }}
                  placeholder="e.g., Content Strategist"
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.designation && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.designation}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="emp-joining" className="block text-[12px] font-medium text-[#292929]">
                  Joining Date <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="emp-joining"
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, joiningDate: e.target.value }));
                    if (errors.joiningDate)
                      setErrors((p) => ({ ...p, joiningDate: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
                />
                {errors.joiningDate && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">
                    {errors.joiningDate}
                  </p>
                )}
              </div>
            </div>

            {/* Department & Role */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="emp-dept" className="block text-[12px] font-medium text-[#292929]">
                  Department <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="emp-dept"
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
                <label htmlFor="emp-role" className="block text-[12px] font-medium text-[#292929]">
                  Account Role <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="emp-role"
                  value={form.role}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {CREATABLE_EMPLOYEE_ROLES.map((roleOpt) => (
                    <option key={roleOpt} value={roleOpt}>
                      {roleOpt}
                    </option>
                  ))}
                </select>
                {errors.role && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.role}</p>
                )}
              </div>
            </div>

            {/* Team & Reporting Team Lead */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="emp-team" className="block text-[12px] font-medium text-[#292929]">
                  Team Assignment <span className="text-[#8E2A2A]">*</span>
                </label>
                <select
                  id="emp-team"
                  value={form.teamId}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, teamId: e.target.value }));
                    if (errors.teamId) setErrors((p) => ({ ...p, teamId: undefined }));
                  }}
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  <option value="">Select team</option>
                  {availableTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
                {errors.teamId && (
                  <p className="mt-1 text-[11px] font-medium text-[#8E2A2A]">{errors.teamId}</p>
                )}
              </div>

              <div>
                <label htmlFor="emp-manager" className="block text-[12px] font-medium text-[#292929]">
                  Reporting Team Lead
                </label>
                <select
                  id="emp-manager"
                  disabled={form.role === 'Team Lead'}
                  value={form.role === 'Team Lead' ? '' : form.reportingManagerId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, reportingManagerId: e.target.value }))
                  }
                  className="mt-1.5 h-[38px] w-full rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[13px] text-[#292929] disabled:opacity-60 focus:border-[#292929] focus:bg-white focus:outline-none cursor-pointer"
                >
                  {form.role === 'Team Lead' ? (
                    <option value="">Reports to Super Admin / Admin</option>
                  ) : (
                    <>
                      <option value="">Select Team Lead (optional)</option>
                      {availableLeads.map((lead) => (
                        <option key={lead.id} value={lead.id}>
                          {lead.fullName}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>

            {!editingEmployee && (
              <div className="rounded-[14px] border border-[#D7CCB1] bg-[#E7DDC5]/50 p-3.5">
                <p className="text-[12px] font-medium text-[#292929]">
                  Backend Credential Delivery
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#52524E]">
                  No passwords are generated or stored in the frontend. Upon REST API integration, the backend will generate temporary login credentials, enforce first-login reset, and email them to the employee&rsquo;s registered address.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              {editingEmployee ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
