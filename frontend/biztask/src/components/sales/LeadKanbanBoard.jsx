import { useEffect, useRef, useState } from 'react';
import {
  formatCurrencyINR,
  isFollowUpOverdue,
  PIPELINE_STAGES,
  STAGE_COLUMN_STYLES,
} from '../../data/salesPipelineData';
import StatusBadge from '../dashboard/StatusBadge';
import EmployeeAvatar from '../employees/EmployeeAvatar';
import { IconMoreVertical } from '../icons/NavIcons';

function formatShortDate(dateStr) {
  if (!dateStr) return 'Not set';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * Five-column Sales Pipeline Kanban board using native HTML5 drag-and-drop.
 * - Desktop (xl): All 5 columns side-by-side with internally scrollable cards.
 * - Tablet (md/lg): Adaptive 2-col / 3-col grid.
 * - Mobile (<md): Clear stage selector pills + compact stacked cards for selected stage.
 */
export default function LeadKanbanBoard({
  leads,
  employees,
  onSelectLead,
  onEditLead,
  onRequestStageChange,
}) {
  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);
  const [activeMobileStage, setActiveMobileStage] = useState('New');
  const [menuState, setMenuState] = useState(null); // { lead, top, right }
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

  const openMenu = (event, lead) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.lead?.id === lead.id
        ? null
        : {
            lead,
            top: Math.min(window.innerHeight - 160, rect.bottom + 6),
            right: Math.max(12, window.innerWidth - rect.right),
          },
    );
  };

  const handleDragStart = (event, leadId) => {
    setDraggedLeadId(leadId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', leadId);
  };

  const handleDragEnd = () => {
    setDraggedLeadId(null);
    setDragOverStage(null);
  };

  const handleDrop = (event, targetStage) => {
    event.preventDefault();
    const leadId = event.dataTransfer.getData('text/plain') || draggedLeadId;
    setDraggedLeadId(null);
    setDragOverStage(null);
    const lead = leads.find((l) => l.id === leadId);
    if (lead && lead.stage !== targetStage) {
      onRequestStageChange(lead, targetStage);
    }
  };

  const renderLeadCard = (lead) => {
    const overdue = isFollowUpOverdue(lead);
    const isDragging = draggedLeadId === lead.id;
    const repObj = employees.find((e) => e.id === lead.assignedRepId);

    return (
      <article
        key={lead.id}
        draggable
        onDragStart={(e) => handleDragStart(e, lead.id)}
        onDragEnd={handleDragEnd}
        onClick={() => onSelectLead(lead)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectLead(lead);
          }
        }}
        tabIndex={0}
        role="button"
        aria-label={`Open lead ${lead.companyName}`}
        className={[
          'rounded-[14px] border bg-white p-3 text-left transition-all duration-150 cursor-grab active:cursor-grabbing',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929]',
          isDragging ? 'opacity-50 scale-[0.98]' : 'opacity-100',
          overdue
            ? 'border-[#E6B8B8] hover:border-[#8E2A2A]/60'
            : 'border-[#E4E1E0] hover:border-[#292929]/50',
        ].join(' ')}
      >
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <h4 className="truncate text-[13px] font-semibold text-[#292929]">
              {lead.companyName}
            </h4>
            <p className="truncate text-[11px] text-[#666662]">{lead.contactPerson}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <StatusBadge label={lead.priority} />
            <button
              type="button"
              onClick={(e) => openMenu(e, lead)}
              aria-label={`Actions for ${lead.companyName}`}
              className="flex h-6 w-6 items-center justify-center rounded-[8px] text-[#52524E] hover:bg-[#F8F8F6] hover:text-[#292929] cursor-pointer"
            >
              <IconMoreVertical className="w-[14px] h-[14px]" />
            </button>
          </div>
        </div>

        {/* Interested Service & Deal Value */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <span className="truncate max-w-[130px] rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2 py-0.5 text-[10px] font-medium text-[#292929]">
            {lead.services[0]}
            {lead.services.length > 1 ? ` +${lead.services.length - 1}` : ''}
          </span>
          {lead.estimatedValue > 0 && (
            <span className="text-[12px] font-bold text-[#292929]">
              {formatCurrencyINR(lead.estimatedValue)}
            </span>
          )}
        </div>

        {/* Rep & Follow-up */}
        <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-[#E4E1E0]/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <EmployeeAvatar
              name={lead.assignedRepName}
              initials={repObj?.initials}
              avatarUrl={repObj?.avatarUrl}
              size="sm"
            />
            <span className="truncate text-[11px] font-medium text-[#52524E]">
              {lead.assignedRepName}
            </span>
          </div>

          <span
            className={[
              'shrink-0 text-[11px] font-medium',
              overdue ? 'text-[#8E2A2A] font-semibold' : 'text-[#666662]',
            ].join(' ')}
          >
            {formatShortDate(lead.followUpDate)}
          </span>
        </div>

        {/* Accessible Stage Selector for Mobile & Keyboard */}
        <div
          className="mt-2.5"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <label className="sr-only" htmlFor={`stage-select-${lead.id}`}>
            Change stage for {lead.companyName}
          </label>
          <select
            id={`stage-select-${lead.id}`}
            value={lead.stage}
            onChange={(e) => onRequestStageChange(lead, e.target.value)}
            className="h-[30px] w-full rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-2.5 text-[11px] font-medium text-[#292929] focus:border-[#292929] focus:outline-none cursor-pointer"
          >
            {PIPELINE_STAGES.map((st) => (
              <option key={st} value={st}>
                Stage: {st}
              </option>
            ))}
          </select>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-3 min-w-0 w-full">
      {/* Mobile Stage Selector Pills (< 768px) */}
      <div className="flex md:hidden flex-wrap items-center gap-1.5">
        {PIPELINE_STAGES.map((stage) => {
          const count = leads.filter((l) => l.stage === stage).length;
          const active = activeMobileStage === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setActiveMobileStage(stage)}
              aria-pressed={active}
              className={[
                'h-[32px] rounded-[8px] px-3 text-[11px] font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-[#292929] text-[#F5D66F]'
                  : 'border border-[#E4E1E0] bg-white text-[#292929]',
              ].join(' ')}
            >
              {stage} ({count})
            </button>
          );
        })}
      </div>

      {/* Mobile Active Stage Column (< 768px) */}
      <div className="md:hidden">
        {(() => {
          const stageStyle =
            STAGE_COLUMN_STYLES[activeMobileStage] || STAGE_COLUMN_STYLES.New;
          const columnLeads = leads.filter((l) => l.stage === activeMobileStage);
          return (
            <section
              aria-label={`${activeMobileStage} stage mobile`}
              className={`flex flex-col rounded-[20px] border border-[#E4E1E0] border-t-4 ${stageStyle.borderAccent} bg-white p-3.5`}
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
                <h3 className="text-[13px] font-semibold text-[#292929]">
                  {activeMobileStage}
                </h3>
                <span
                  className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-full px-2 text-[11px] font-semibold text-[#292929] ${stageStyle.badgeBg}`}
                >
                  {columnLeads.length}
                </span>
              </div>

              <div className="mt-3 flex flex-col gap-2.5">
                {columnLeads.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-[#8A8A85]">
                    No leads in {activeMobileStage}
                  </p>
                ) : (
                  columnLeads.map(renderLeadCard)
                )}
              </div>
            </section>
          );
        })()}
      </div>

      {/* Tablet & Desktop Adaptive Multi-Column Kanban Grid (>= 768px) */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-[14px]">
        {PIPELINE_STAGES.map((stage) => {
          const columnLeads = leads.filter((l) => l.stage === stage);
          const stageStyle = STAGE_COLUMN_STYLES[stage] || STAGE_COLUMN_STYLES.New;
          const isDropTarget = dragOverStage === stage;

          return (
            <section
              key={stage}
              aria-label={`${stage} stage`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverStage !== stage) setDragOverStage(stage);
              }}
              onDragLeave={() => {
                if (dragOverStage === stage) setDragOverStage(null);
              }}
              onDrop={(e) => handleDrop(e, stage)}
              className={[
                'flex min-w-0 flex-col rounded-[20px] border border-t-4 p-3 transition-colors duration-150',
                stageStyle.borderAccent,
                isDropTarget
                  ? 'border-[#292929] bg-[#F5D66F]/15'
                  : 'border-[#E4E1E0] bg-white',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
                <h3 className="truncate text-[13px] font-semibold text-[#292929]">{stage}</h3>
                <span
                  className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-full px-2 text-[11px] font-semibold text-[#292929] ${stageStyle.badgeBg}`}
                >
                  {columnLeads.length}
                </span>
              </div>

              <div className="mt-3 flex max-h-[600px] flex-1 flex-col gap-2.5 overflow-y-auto min-h-[220px]">
                {columnLeads.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-[14px] border border-dashed border-[#E4E1E0] bg-[#F8F8F6]/60 p-4 text-center">
                    <p className="text-[11px] text-[#8A8A85]">No leads in {stage}</p>
                  </div>
                ) : (
                  columnLeads.map(renderLeadCard)
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Fixed-position Card Action Menu */}
      {menuState && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${menuState.lead.companyName}`}
          style={{
            top: `${menuState.top}px`,
            right: `${menuState.right}px`,
          }}
          className="fixed z-50 w-[184px] rounded-[16px] border border-[#E4E1E0] bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.lead;
              setMenuState(null);
              onSelectLead(target);
            }}
            className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            View Details
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menuState.lead;
              setMenuState(null);
              onEditLead(target);
            }}
            className="flex w-full items-center rounded-[8px] px-3 py-2 text-left text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
          >
            Edit Lead
          </button>
        </div>
      )}
    </div>
  );
}
