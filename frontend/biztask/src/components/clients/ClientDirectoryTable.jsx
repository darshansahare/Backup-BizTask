import { useEffect, useRef, useState } from 'react';
import { getClientProjects } from '../../data/clientManagementData';
import DashboardPanel from '../dashboard/DashboardPanel';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconMoreVertical } from '../icons/NavIcons';

/**
 * Responsive Client Directory:
 * - Tablet & Desktop: Clean horizontal-scroll table with fixed-position action menu.
 * - Mobile (<768px): Compact cards with direct profile & action triggers.
 */
export default function ClientDirectoryTable({
  clients,
  tasks,
  totalFilteredCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  canManage,
  onViewProfile,
  onEditClient,
  onRequestToggleStatus,
  onDeleteClient,
  onResendInvite,
  onClearFilters,
}) {
  const [menuState, setMenuState] = useState(null); // { client, top, right }
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuState(null);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuState(null);
    };
    const handleScroll = () => setMenuState(null);

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menuState]);

  const openMenu = (event, client) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.client?.id === client.id
        ? null
        : {
            client,
            top: Math.min(window.innerHeight - 160, rect.bottom + 6),
            right: Math.max(12, window.innerWidth - rect.right),
          },
    );
  };

  const startIdx = totalFilteredCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalFilteredCount, page * pageSize);

  return (
    <DashboardPanel>
      {clients.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">
            No clients match your filters
          </p>
          <p className="mt-1 max-w-sm text-[12px] text-[#666662]">
            Clear active filters or check the Onboarding Requests tab for pending submissions.
          </p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 h-[36px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Compact Cards (< 768px) */}
          <div className="md:hidden space-y-3">
            {clients.map((client) => {
              const projects = getClientProjects(client, tasks);
              return (
                <article
                  key={client.id}
                  className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProfile(client)}
                      className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <EmployeeAvatar
                        name={client.companyName}
                        initials={client.initials}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#292929]">
                          {client.companyName}
                        </p>
                        <p className="truncate text-[11px] text-[#666662]">
                          {client.clientCode} · {client.industry}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => openMenu(e, client)}
                      aria-label={`Actions for ${client.companyName}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#292929] cursor-pointer"
                    >
                      <IconMoreVertical />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-[#52524E]">
                    <div className="truncate">
                      <span className="text-[#8A8A85]">Contact: </span>
                      <span className="font-medium text-[#292929]">{client.primaryContact}</span>
                    </div>
                    <div className="truncate">
                      <span className="text-[#8A8A85]">Projects: </span>
                      <span className="font-medium text-[#292929]">{projects.length}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-[#E4E1E0]">
                    <StatusBadge label={client.status} />
                    <button
                      type="button"
                      onClick={() => onViewProfile(client)}
                      className="text-[11px] font-semibold text-[#292929] underline underline-offset-2 cursor-pointer"
                    >
                      View Profile
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tablet & Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0]">
                  <th className="py-2.5 pr-3 text-[11px] font-medium text-[#6E6E6B]">Company</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Client ID</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Primary Contact</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Industry</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Projects</th>
                  <th className="py-2.5 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-2.5 pl-3 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75">
                {clients.map((client) => {
                  const projects = getClientProjects(client, tasks);
                  return (
                    <tr
                      key={client.id}
                      className="h-[54px] hover:bg-[#F8F8F6] transition-colors duration-150"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewProfile(client)}
                          className="flex items-center gap-2.5 text-left cursor-pointer group"
                        >
                          <EmployeeAvatar
                            name={client.companyName}
                            initials={client.initials}
                            size="sm"
                          />
                          <span className="text-[12px] font-semibold text-[#292929] group-hover:underline underline-offset-2">
                            {client.companyName}
                          </span>
                        </button>
                      </td>

                      <td className="py-2 px-3 text-[12px] font-medium text-[#52524E] whitespace-nowrap">
                        {client.clientCode}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#292929] whitespace-nowrap">
                        {client.primaryContact}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                        {client.industry}
                      </td>

                      <td className="py-2 px-3 text-[12px] text-[#292929] whitespace-nowrap">
                        <span className="font-semibold">{projects.length}</span>
                        {projects[0] && (
                          <span className="ml-1.5 text-[11px] text-[#666662]">
                            ({projects[0].name}{projects.length > 1 ? ` +${projects.length - 1}` : ''})
                          </span>
                        )}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <StatusBadge label={client.status} />
                      </td>

                      <td className="py-2 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => openMenu(e, client)}
                          aria-label={`Actions for ${client.companyName}`}
                          aria-haspopup="menu"
                          aria-expanded={menuState?.client?.id === client.id}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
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
              <strong className="text-[#292929]">{totalFilteredCount}</strong> clients
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-45 disabled:cursor-not-allowed hover:border-[#292929] cursor-pointer"
              >
                Prev
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = menuState.client;
                  setMenuState(null);
                  onDeleteClient(target);
                }}
                className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
              >
                Delete Client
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
                      'h-[34px] min-w-[34px] rounded-full px-2.5 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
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
                className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] font-medium text-[#292929] disabled:opacity-45 disabled:cursor-not-allowed hover:border-[#292929] cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      {/* Fixed-position Row Action Menu */}
      {menuState && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${menuState.client.companyName}`}
          style={{
            top: `${menuState.top}px`,
            right: `${menuState.right}px`,
          }}
          className="fixed z-50 w-[196px] rounded-[16px] border border-[#E4E1E0] bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.client;
              setMenuState(null);
              onViewProfile(target);
            }}
            className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            View Profile
          </button>

          {canManage && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = menuState.client;
                  setMenuState(null);
                  onResendInvite(target);
                }}
                className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
              >
                Resend Invite
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = menuState.client;
                  setMenuState(null);
                  onEditClient(target);
                }}
                className="flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
              >
                Edit Details
              </button>

              <div className="my-1 border-t border-[#E4E1E0]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = menuState.client;
                  setMenuState(null);
                  onRequestToggleStatus(target);
                }}
                className={[
                  'flex w-full items-center rounded-[10px] px-3 py-2 text-left text-[12px] font-medium cursor-pointer',
                  menuState.client.status === 'Active'
                    ? 'text-[#8E2A2A] hover:bg-[#FBE4E4]/50'
                    : 'text-[#1F4A2E] hover:bg-[#D7E8DC]/50',
                ].join(' ')}
              >
                {menuState.client.status === 'Active'
                  ? 'Deactivate Account'
                  : 'Activate Account'}
              </button>
            </>
          )}
        </div>
      )}
    </DashboardPanel>
  );
}
