import { useEffect, useRef, useState } from 'react';
import { IconClose, IconLogout, NavIcon } from '../icons/NavIcons';

/**
 * Shared role-agnostic sidebar component for all BizTask portals.
 * Desktop/tablet: 80px icon-first rail expandable to 244px.
 * Mobile (<768px): Slide-in drawer with backdrop overlay.
 */
export default function Sidebar({
  navItems,
  activeItemId,
  onSelectItem,
  onLogout,
  isExpanded,
  isMobileOpen,
  onCloseMobile,
}) {
  const [tooltip, setTooltip] = useState(null);
  const drawerRef = useRef(null);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const showCollapsedTooltip = (event, id, label) => {
    if (isExpanded || isMobileOpen) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({
      id,
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };

  const hideTooltip = () => setTooltip(null);

  const handleNavClick = (itemId) => {
    onSelectItem(itemId);
    if (isMobileOpen) {
      onCloseMobile();
    }
  };

  const renderNavButton = (item, showLabels, isCollapsedDesktop) => {
    const isActive = activeItemId === item.id;
    const tooltipId = isCollapsedDesktop ? `sidebar-tooltip-${item.id}` : undefined;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavClick(item.id)}
        onMouseEnter={(e) => isCollapsedDesktop && showCollapsedTooltip(e, tooltipId, item.label)}
        onMouseLeave={hideTooltip}
        onFocus={(e) => isCollapsedDesktop && showCollapsedTooltip(e, tooltipId, item.label)}
        onBlur={hideTooltip}
        aria-current={isActive ? 'page' : undefined}
        aria-label={!showLabels ? item.label : undefined}
        aria-describedby={tooltip?.id === tooltipId ? tooltipId : undefined}
        className={[
          'group flex w-full items-center rounded-[8px] transition-colors duration-150 cursor-pointer',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D66F]',
          showLabels ? 'h-[40px] px-3 gap-3 justify-start' : 'h-[42px] px-0 justify-center',
          isActive
            ? 'bg-[#F5D66F] text-[#292929] font-semibold'
            : 'text-[#D2D2D0] hover:bg-white/10 hover:text-white font-medium',
        ].join(' ')}
      >
        <span className="flex shrink-0 items-center justify-center">
          <NavIcon name={item.icon} className="w-[18px] h-[18px]" />
        </span>
        {showLabels && (
          <span className="truncate text-[12px] leading-[1.2] tracking-[0.01em]">
            {item.label}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarContent = ({ showLabels, isCollapsedDesktop, isMobileDrawer }) => (
    <div className="flex h-full flex-col bg-[#292929] text-white select-none">
      {/* Brand Logo Zone (68px matches top header height) */}
      <div
        className={[
          'flex h-[68px] shrink-0 items-center border-b border-white/10',
          showLabels ? 'justify-between px-4' : 'justify-center px-2',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          aria-label="BizTask Home"
          className="flex items-center justify-center rounded-[8px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D66F] cursor-pointer"
        >
          <img
            src="/assets/biztask-logo.png"
            alt="BizTask"
            className={[
              'h-auto object-contain transition-all duration-200',
              showLabels ? 'w-[128px]' : 'w-[64px]',
            ].join(' ')}
          />
        </button>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[#D2D2D0] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#F5D66F] cursor-pointer"
          >
            <IconClose className="w-[18px] h-[18px]" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation Modules */}
      <nav
        aria-label="Primary navigation"
        onScroll={hideTooltip}
        className="sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-1"
      >
        {navItems.map((item) => renderNavButton(item, showLabels, isCollapsedDesktop))}
      </nav>

      {/* Bottom Logout Action */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <button
          type="button"
          onClick={() => {
            if (isMobileOpen) onCloseMobile();
            onLogout();
          }}
          onMouseEnter={(e) =>
            isCollapsedDesktop && showCollapsedTooltip(e, 'sidebar-tooltip-logout', 'Logout')
          }
          onMouseLeave={hideTooltip}
          onFocus={(e) =>
            isCollapsedDesktop && showCollapsedTooltip(e, 'sidebar-tooltip-logout', 'Logout')
          }
          onBlur={hideTooltip}
          aria-label={!showLabels ? 'Logout' : undefined}
          aria-describedby={tooltip?.id === 'sidebar-tooltip-logout' ? 'sidebar-tooltip-logout' : undefined}
          className={[
            'flex w-full items-center rounded-[8px] text-[#D2D2D0] hover:bg-white/10 hover:text-white transition-colors duration-150 cursor-pointer',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D66F]',
            showLabels ? 'h-[40px] px-3 gap-3 justify-start' : 'h-[42px] px-0 justify-center',
          ].join(' ')}
        >
          <IconLogout className="w-[18px] h-[18px] shrink-0" />
          {showLabels && (
            <span className="truncate text-[12px] font-medium leading-[1.2]">Logout</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop & Tablet Sidebar (>= 768px) */}
      <aside
        aria-label="Portal sidebar"
        style={{
          width: isExpanded ? 'var(--sidebar-expanded-width)' : 'var(--sidebar-width)',
        }}
        className="hidden md:block shrink-0 h-screen sticky top-0 z-30 transition-[width] duration-200 ease-out"
      >
        {renderSidebarContent({
          showLabels: isExpanded,
          isCollapsedDesktop: !isExpanded,
          isMobileDrawer: false,
        })}
      </aside>

      {/* Mobile Collapsible Drawer (< 768px) */}
      <div
        className={[
          'fixed inset-0 z-50 md:hidden transition-opacity duration-200',
          isMobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        ].join(' ')}
        aria-hidden={!isMobileOpen}
      >
        {/* Backdrop Overlay */}
        <div
          onClick={onCloseMobile}
          className="absolute inset-0 bg-black/45"
        />

        {/* Drawer Panel */}
        <aside
          ref={drawerRef}
          aria-label="Mobile navigation drawer"
          className={[
            'relative z-10 h-full w-[260px] max-w-[85vw] transition-transform duration-200 ease-out',
            isMobileOpen ? 'translate-x-0' : '-translate-x-full',
          ].join(' ')}
        >
          {renderSidebarContent({
            showLabels: true,
            isCollapsedDesktop: false,
            isMobileDrawer: true,
          })}
        </aside>
      </div>

      {/* Fixed-position accessible tooltip so scroll container never clips it */}
      {tooltip && !isExpanded && !isMobileOpen && (
        <div
          id={tooltip.id}
          role="tooltip"
          style={{
            top: `${tooltip.top}px`,
            left: `${tooltip.left}px`,
          }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-[8px] border border-white/10 bg-[#1F1F1F] px-2.5 py-1.5 text-[12px] font-medium text-white whitespace-nowrap shadow-sm"
        >
          {tooltip.label}
        </div>
      )}
    </>
  );
}
