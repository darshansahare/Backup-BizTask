import { useEffect, useRef, useState } from 'react';
import {
  IconArrowRight,
  IconBell,
  IconChevronDown,
  IconClose,
  IconLogout,
  IconMenu,
  IconSearch,
  IconSettings,
  IconSidebarToggle,
  IconUser,
  NavIcon,
} from '../icons/NavIcons';

/**
 * Shared 68px top header across all BizTask portals.
 * Adapts controls cleanly across desktop, tablet, and mobile (>=320px).
 */
export default function TopHeader({
  pageTitle,
  searchQuery,
  onSearchChange,
  isSidebarExpanded,
  onToggleSidebar,
  onOpenMobileMenu,
  user,
  notifications,
  unreadNotificationCount,
  notificationsLoading = false,
  onMarkAllRead,
  onSelectNotification,
  onDeleteNotification,
  onViewAllNotifications,
  onOpenProfile,
  onOpenSettings,
  onLogout,
  devPortalSwitch = null,
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'notifications' | 'profile' | null
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const notificationRef = useRef(null);
  const profileRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  const unreadCount = Number.isFinite(unreadNotificationCount) ? unreadNotificationCount : notifications.filter((item) => item.unread).length;

  useEffect(() => {
    if (!openMenu) return undefined;

    const handleClickOutside = (event) => {
      if (
        openMenu === 'notifications' &&
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setOpenMenu(null);
      }
      if (
        openMenu === 'profile' &&
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    if (isMobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [isMobileSearchOpen]);

  const toggleMenu = (menuName) => {
    setOpenMenu((prev) => (prev === menuName ? null : menuName));
  };

  return (
    <header className="sticky top-0 z-20 bg-white border-b border-[#E4E1E0]">
      <div className="flex h-[67px] items-center justify-between gap-2.5 px-4 md:px-[22px]">
        {/* Left: Sidebar toggle / Mobile hamburger + Dynamic Page Title */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          {/* Mobile drawer trigger */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex md:hidden h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0]/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929] cursor-pointer"
          >
            <IconMenu className="w-[18px] h-[18px]" />
          </button>

          {/* Desktop/Tablet sidebar expand/collapse trigger */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={isSidebarExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-expanded={isSidebarExpanded}
            title={isSidebarExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className="hidden md:flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0]/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929] cursor-pointer"
          >
            <IconSidebarToggle expanded={isSidebarExpanded} className="w-[18px] h-[18px]" />
          </button>

          <h1 className="min-w-0 truncate text-[17px] sm:text-[20px] font-semibold tracking-[-0.01em] text-[#292929]">
            {pageTitle}
          </h1>
        </div>

        {/* Right: Search, Notifications, Profile */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Desktop & Tablet Search Input */}
          <div className="relative hidden md:flex items-center">
            <span className="pointer-events-none absolute left-3.5 text-[#6E6E6B]">
              <IconSearch className="w-[16px] h-[16px]" />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search modules..."
              aria-label="Search modules"
              className="h-[38px] w-[190px] lg:w-[260px] rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-8 text-[13px] text-[#292929] placeholder:text-[#7A7A76] focus:border-[#292929] focus:bg-white focus:outline-none transition-colors duration-150"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-[8px] text-[#6E6E6B] hover:bg-[#E4E1E0] hover:text-[#292929] cursor-pointer"
              >
                <IconClose className="w-[12px] h-[12px]" />
              </button>
            )}
          </div>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen((prev) => !prev)}
            aria-label={isMobileSearchOpen ? 'Close search' : 'Open search'}
            aria-expanded={isMobileSearchOpen}
            className={[
              'flex md:hidden h-[38px] w-[38px] items-center justify-center rounded-[8px] border transition-colors duration-150 cursor-pointer',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929]',
              isMobileSearchOpen
                ? 'border-[#292929] bg-[#292929] text-white'
                : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0]/60',
            ].join(' ')}
          >
            <IconSearch className="w-[16px] h-[16px]" />
          </button>

          {/* Notifications Dropdown */}
          <div ref={notificationRef} className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('notifications')}
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              aria-expanded={openMenu === 'notifications'}
              aria-haspopup="true"
              className="relative flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0]/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929] cursor-pointer"
            >
              <IconBell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-[#F5D66F] ring-2 ring-white"
                />
              )}
            </button>

            {openMenu === 'notifications' && (
              <div
                role="region"
                aria-label="Notifications"
                className="fixed left-3 right-3 top-[74px] sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[360px] rounded-[20px] border border-[#E4E1E0] bg-white p-4 shadow-sm z-40"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-[#292929]">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-[#F5D66F] px-2 py-0.5 text-[10px] font-semibold text-[#292929]">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-[11px] font-medium text-[#52524E] hover:text-[#292929] cursor-pointer"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                {notificationsLoading ? <p role="status" className="py-8 text-center text-[12px] text-[#666662]">Loading notifications…</p> : notifications.length === 0 ? <p className="py-8 text-center text-[12px] text-[#666662]">No notifications yet.</p> : <ul className="mt-2 divide-y divide-[#E4E1E0]/70 max-h-[280px] overflow-y-auto">
                  {notifications.slice(0, 8).map((item) => (
                    <li key={item.id} className="flex items-start">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          onSelectNotification?.(item);
                        }}
                        className={[
                          'flex w-full items-start gap-2.5 rounded-[8px] px-2 py-2.5 text-left transition-colors cursor-pointer',
                          item.unread ? 'bg-[#F5D66F]/12 hover:bg-[#F5D66F]/20' : 'hover:bg-[#F8F8F6]',
                        ].join(' ')}
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] bg-white text-[#292929]">
                          <NavIcon
                            name={item.iconName || item.moduleRouteId || 'dashboard'}
                            className="w-[14px] h-[14px]"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={[
                                'text-[12px] leading-snug',
                                item.unread
                                  ? 'font-semibold text-[#292929]'
                                  : 'font-medium text-[#52524E]',
                              ].join(' ')}
                            >
                              {item.title}
                            </p>
                            {item.unread && (
                              <span
                                aria-label="Unread"
                                className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#F5D66F] ring-1 ring-[#292929]/40"
                              />
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#666662] leading-snug line-clamp-2">
                            {item.detail}
                          </p>
                          <span className="mt-1 block text-[10px] text-[#8A8A85]">
                            {item.category ? `${item.category} · ` : ''}
                            {item.time}
                          </span>
                        </div>
                      </button>
                      {onDeleteNotification && <button type="button" aria-label={`Delete ${item.title}`} onClick={() => onDeleteNotification(item)} className="mt-2 px-1 text-[10px] text-[#8E2A2A] hover:underline">Delete</button>}
                    </li>
                  ))}
                </ul>}

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#E4E1E0] pt-2.5">
                  <span className="text-[10px] text-[#8A8A85]">
                    Prepared for Socket.IO stream
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onViewAllNotifications?.();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#292929] hover:underline cursor-pointer"
                  >
                    <span>View all notifications</span>
                    <IconArrowRight className="w-[12px] h-[12px]" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Super Admin Profile Avatar & Dropdown */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('profile')}
              aria-label="Account menu"
              aria-expanded={openMenu === 'profile'}
              aria-haspopup="menu"
              className="flex h-[38px] w-[38px] sm:w-auto items-center justify-center sm:justify-start gap-2 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] sm:pl-[3px] sm:pr-3 hover:bg-[#E4E1E0]/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929] cursor-pointer"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-[30px] w-[30px] shrink-0 rounded-full object-cover border border-[#E4E1E0]"
                />
              ) : (
                <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-[#292929] text-[11px] font-semibold text-[#F5D66F]">
                  {user.initials}
                </span>
              )}
              <span className="hidden lg:block text-[12px] font-medium text-[#292929] max-w-[110px] truncate">
                {user.roleTitle}
              </span>
              <IconChevronDown className="hidden sm:block w-[14px] h-[14px] text-[#52524E]" />
            </button>

            {openMenu === 'profile' && (
              <div
                role="menu"
                aria-label="Profile actions"
                className={[
                  'absolute right-0 top-[calc(100%+8px)] rounded-[20px] border border-[#E4E1E0] bg-white p-2 shadow-sm z-40',
                  devPortalSwitch ? 'w-[272px]' : 'w-[236px]',
                ].join(' ')}
              >
                <div className="px-3 py-2.5 border-b border-[#E4E1E0]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] font-semibold text-[#292929]">{user.name}</p>
                    <span className="shrink-0 rounded-full bg-[#CBD9E6] px-2 py-0.5 text-[10px] font-medium text-[#292929]">
                      {user.roleTitle}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#666662]">{user.email}</p>
                </div>

                <div className="py-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenProfile();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] transition-colors duration-150 cursor-pointer"
                  >
                    <IconUser className="w-[16px] h-[16px] text-[#52524E]" />
                    <span>My Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenSettings();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] transition-colors duration-150 cursor-pointer"
                  >
                    <IconSettings className="w-[16px] h-[16px] text-[#52524E]" />
                    <span>Settings</span>
                  </button>
                </div>

                <div className="pt-1.5 border-t border-[#E4E1E0]">
                  {devPortalSwitch && (
                    <div className="mb-2 rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-2">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-[#666662]">
                        Dev Preview · Portal
                      </p>
                      <div className="grid grid-cols-2 gap-1">
                        {[
                          { id: 'super_admin', label: 'Super Admin' },
                          { id: 'admin', label: 'Admin' },
                          { id: 'team_lead', label: 'Team Lead' },
                          { id: 'employee', label: 'Employee' },
                          { id: 'client', label: 'Client' },
                        ].map((opt) => {
                          const selected = devPortalSwitch.activeRole === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setOpenMenu(null);
                                devPortalSwitch.onSwitchRole(opt.id);
                              }}
                              className={[
                                'h-[28px] rounded-[8px] px-1.5 text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap',
                                selected
                                  ? 'bg-[#292929] text-[#F5D66F]'
                                  : 'border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929]',
                              ].join(' ')}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#292929] hover:bg-[#F5D66F]/40 transition-colors duration-150 cursor-pointer"
                  >
                    <IconLogout className="w-[16px] h-[16px] text-[#292929]" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Expandable Search Row (< 768px) */}
      {isMobileSearchOpen && (
        <div className="md:hidden border-t border-[#E4E1E0] bg-white px-4 py-2.5">
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3.5 text-[#6E6E6B]">
              <IconSearch className="w-[16px] h-[16px]" />
            </span>
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search modules..."
              aria-label="Search modules"
              className="h-[38px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-9 text-[13px] text-[#292929] placeholder:text-[#7A7A76] focus:border-[#292929] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 flex h-6 w-6 items-center justify-center rounded-[8px] text-[#6E6E6B] hover:bg-[#E4E1E0]"
              >
                <IconClose className="w-[14px] h-[14px]" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
