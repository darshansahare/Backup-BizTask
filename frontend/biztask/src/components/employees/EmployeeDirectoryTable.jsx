import { useEffect, useRef, useState } from 'react';
import {
  canModifyEmployeeAccount,
  isProtectedAccount,
} from '../../data/employeeManagementData';
import DashboardPanel from '../dashboard/DashboardPanel';
import StatusBadge from '../dashboard/StatusBadge';
import { IconLock, IconMoreVertical } from '../icons/NavIcons';
import EmployeeAvatar from './EmployeeAvatar';

function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Responsive Employee Directory:
 * - Tablet & Desktop: Clean horizontal-scroll table with fixed-position action menu.
 * - Mobile (<768px): Compact cards with direct profile & action triggers.
 */
export default function EmployeeDirectoryTable({
  employees,
  totalFilteredCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  actorRole,
  onViewProfile,
  onEditEmployee,
  onRequestRoleChange,
  onRequestToggleStatus,
  onClearFilters,
}) {
  const [menuState, setMenuState] = useState(null); // { employee, top, right }
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuState) return undefined;

    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuState(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMenuState(null);
    };
    const handleScroll = () => setMenuState(null);

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menuState]);

  const openRowMenu = (event, employee) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.employee?.id === employee.id
        ? null
        : {
            employee,
            top: Math.min(window.innerHeight - 190, rect.bottom + 6),
            right: Math.max(12, window.innerWidth - rect.right),
          },
    );
  };

  const startIdx = totalFilteredCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalFilteredCount, page * pageSize);

  return (
    <DashboardPanel>
      {employees.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">
            No employees match your criteria
          </p>
          <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
            Adjust your search query or filters to view matching employee records.
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Compact Cards (< 768px) */}
          <div className="md:hidden space-y-3">
            {employees.map((emp) => {
              const protectedAcc = isProtectedAccount(emp);
              return (
                <article
                  key={emp.id}
                  className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProfile(emp)}
                      className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <EmployeeAvatar
                        name={emp.fullName}
                        initials={emp.initials}
                        avatarUrl={emp.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#292929]">
                          {emp.fullName}
                        </p>
                        <p className="truncate text-[11px] text-[#666662]">
                          {emp.id} · {emp.designation}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => openRowMenu(e, emp)}
                      aria-label={`Actions for ${emp.fullName}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] cursor-pointer"
                    >
                      <IconMoreVertical />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-[#52524E]">
                    <div className="truncate">
                      <span className="text-[#8A8A85]">Dept: </span>
                      <span className="font-medium text-[#292929]">{emp.department}</span>
                    </div>
                    <div className="truncate">
                      <span className="text-[#8A8A85]">Team: </span>
                      <span className="font-medium text-[#292929]">{emp.teamName}</span>
                    </div>
                    <div className="col-span-2 truncate">
                      <span className="text-[#8A8A85]">Email: </span>
                      <span>{emp.email}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E4E1E0]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge label={emp.role} />
                      <StatusBadge label={emp.status} />
                      {protectedAcc && <StatusBadge label="Protected" />}
                    </div>
                    <span className="text-[11px] text-[#666662]">
                      Joined {formatShortDate(emp.joiningDate)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tablet & Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[1040px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0]">
                  <th className="py-2.5 pr-3 text-[11px] font-medium text-[#6E6E6B]">Employee</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Employee ID</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Department</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Designation</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Assigned Team</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Role</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Email</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Joining Date</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-2.5 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75">
                {employees.map((emp) => {
                  const protectedAcc = isProtectedAccount(emp);
                  return (
                    <tr
                      key={emp.id}
                      className="h-[54px] hover:bg-[#F8F8F6] transition-colors duration-150"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewProfile(emp)}
                          className="flex items-center gap-2.5 text-left cursor-pointer group"
                        >
                          <EmployeeAvatar
                            name={emp.fullName}
                            initials={emp.initials}
                            avatarUrl={emp.avatarUrl}
                            size="sm"
                          />
                          <span className="text-[12px] font-semibold text-[#292929] group-hover:underline underline-offset-2">
                            {emp.fullName}
                          </span>
                        </button>
                      </td>

                      <td className="py-2 px-3 text-[12px] font-medium text-[#52524E] whitespace-nowrap">
                        {emp.id}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {emp.department}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#292929] whitespace-nowrap">
                        {emp.designation}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {emp.teamName}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <StatusBadge label={emp.role} />
                          {protectedAcc && (
                            <span title="Protected Account" className="text-[#6E6E6B]">
                              <IconLock />
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {emp.email}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {formatShortDate(emp.joiningDate)}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <StatusBadge label={emp.status} />
                      </td>

                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => openRowMenu(e, emp)}
                          aria-label={`Actions for ${emp.fullName}`}
                          aria-haspopup="menu"
                          aria-expanded={menuState?.employee?.id === emp.id}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                        >
                          <IconMoreVertical />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E1E0] pt-4">
            <p className="text-[12px] text-[#666662]">
              Showing <strong className="text-[#292929]">{startIdx}</strong>&ndash;
              <strong className="text-[#292929]">{endIdx}</strong> of{' '}
              <strong className="text-[#292929]">{totalFilteredCount}</strong> employees
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-45 disabled:cursor-not-allowed hover:border-[#292929] cursor-pointer"
              >
                Prev
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                const active = pageNum === page;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => onPageChange(pageNum)}
                    aria-current={active ? 'page' : undefined}
                    className={[
                      'h-[34px] min-w-[34px] rounded-[8px] px-2.5 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                      active
                        ? 'bg-[#292929] text-[#F5D66F]'
                        : 'border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6]',
                    ].join(' ')}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-45 disabled:cursor-not-allowed hover:border-[#292929] cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {/* Fixed-position Row Action Menu (never clipped by table overflow) */}
      {menuState && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${menuState.employee.fullName}`}
          style={{
            top: `${menuState.top}px`,
            right: `${menuState.right}px`,
          }}
          className="fixed z-50 w-[210px] rounded-[16px] border border-[#E4E1E0] bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.employee;
              setMenuState(null);
              onViewProfile(target);
            }}
            className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            View Profile
          </button>

          {(() => {
            const target = menuState.employee;
            const canEdit = canModifyEmployeeAccount(actorRole, target, 'edit');
            const canRole = canModifyEmployeeAccount(actorRole, target, 'change-role');
            const canToggle = canModifyEmployeeAccount(actorRole, target, 'toggle-status');
            const isProtected = isProtectedAccount(target);

            return (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!canEdit}
                  onClick={() => {
                    setMenuState(null);
                    onEditEmployee(target);
                  }}
                  className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Edit Details</span>
                  {isProtected && <IconLock />}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={!canRole}
                  onClick={() => {
                    setMenuState(null);
                    onRequestRoleChange(target);
                  }}
                  className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Change Role</span>
                  {isProtected && <IconLock />}
                </button>

                <div className="my-1 border-t border-[#E4E1E0]" />

                <button
                  type="button"
                  role="menuitem"
                  disabled={!canToggle}
                  onClick={() => {
                    setMenuState(null);
                    onRequestToggleStatus(target);
                  }}
                  className={[
                    'flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-[12px] font-medium disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer',
                    target.status === 'Active'
                      ? 'text-[#8E2A2A] hover:bg-[#FBE4E4]/50'
                      : 'text-[#1F4A2E] hover:bg-[#D7E8DC]/50',
                  ].join(' ')}
                >
                  <span>
                    {target.status === 'Active' ? 'Deactivate Account' : 'Activate Account'}
                  </span>
                  {isProtected && <IconLock />}
                </button>
              </>
            );
          })()}
        </div>
      )}
    </DashboardPanel>
  );
}
