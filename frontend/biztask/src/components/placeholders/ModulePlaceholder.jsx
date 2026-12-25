import { IconUser, NavIcon } from '../icons/NavIcons';

/**
 * Minimal page placeholder for Portal 01 navigation verification.
 * Intentionally avoids statistics, charts, tables, or full module UIs.
 */
export default function ModulePlaceholder({
  portalLabel,
  activeItem,
  isProfileView,
  portalPath,
  user,
  searchQuery,
  matchingModules,
  onSelectItem,
  onClearSearch,
  logoutNotice,
  onDismissLogoutNotice,
}) {
  const title = isProfileView ? 'My Profile' : activeItem?.label || 'Dashboard';
  const description = isProfileView
    ? `Manage ${user?.roleTitle || 'User'} account details, security credentials, and notification preferences.`
    : activeItem?.description || 'Module workspace placeholder.';
  const routePath = portalPath || (isProfileView ? '/profile' : activeItem?.path || '/dashboard');

  return (
    <div className="flex flex-col gap-[16px]">
      {logoutNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E4E1E0] bg-[#E7DDC5]/60 px-4 py-3"
        >
          <p className="text-[12px] font-medium text-[#292929]">
            Mock logout triggered for {user.name} ({user.roleTitle}). Backend authentication will handle session termination.
          </p>
          <button
            type="button"
            onClick={onDismissLogoutNotice}
            className="h-[32px] rounded-[8px] bg-[#292929] px-3.5 text-[11px] font-medium text-white hover:bg-[#3A3A3A] transition-colors duration-150 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {searchQuery.trim() !== '' && (
        <section
          aria-label="Module search results"
          className="rounded-[20px] border border-[#E4E1E0] bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
            <h2 className="text-[14px] font-semibold text-[#292929]">
              Module results for &ldquo;{searchQuery.trim()}&rdquo;
            </h2>
            <button
              type="button"
              onClick={onClearSearch}
              className="text-[12px] font-medium text-[#52524E] hover:text-[#292929] cursor-pointer"
            >
              Clear filter
            </button>
          </div>

          {matchingModules.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {matchingModules.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectItem(item.id);
                    onClearSearch();
                  }}
                  className="inline-flex h-[36px] items-center gap-2 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] hover:bg-[#F5D66F]/45 transition-colors duration-150 cursor-pointer"
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-[12px] text-[#666662]">
              No navigation modules match your search.
            </p>
          )}
        </section>
      )}

      <section className="rounded-[20px] border border-[#E4E1E0] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#F5D66F] text-[#292929]">
              {isProfileView ? (
                <IconUser className="w-[20px] h-[20px]" />
              ) : (
                <NavIcon name={activeItem?.icon} className="w-[20px] h-[20px]" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#CBD9E6]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#292929]">
                  {portalLabel}
                </span>
                <span className="inline-flex items-center rounded-full bg-[#E5D9E9]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#292929]">
                  Placeholder View
                </span>
              </div>

              <h2 className="mt-2.5 text-[17px] font-semibold text-[#292929]">
                {title}
              </h2>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[#52524E]">
                {description}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
            <span className="block text-[11px] font-medium text-[#6E6E6B]">
              Route Identifier
            </span>
            <p className="mt-1 text-[13px] font-semibold text-[#292929] break-all">
              {routePath}
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4">
            <span className="block text-[11px] font-medium text-[#6E6E6B]">
              Active Portal Role
            </span>
            <p className="mt-1 text-[13px] font-semibold text-[#292929]">
              {user.roleTitle} (Mock UI Session)
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6] p-4 sm:col-span-2 lg:col-span-1">
            <span className="block text-[11px] font-medium text-[#6E6E6B]">
              Implementation Status
            </span>
            <p className="mt-1 text-[13px] font-semibold text-[#292929]">
              Shell &amp; Navigation Ready
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
