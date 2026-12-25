import { useEffect, useRef, useState } from 'react';
import {
  formatCurrencyAmount,
  formatFinanceDate,
  isInvoiceOverdue,
} from '../../data/invoicesFinanceData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconChevronLeft, IconChevronRight, IconEye, IconMoreVertical } from '../icons/NavIcons';

/**
 * Responsive Invoice Directory table (desktop/tablet) and compact invoice cards (mobile)
 * with pagination and workflow-guarded actions.
 */
export default function InvoiceDirectoryTable({
  invoices,
  totalCount,
  page,
  totalPages,
  pageSize,
  onPageChange,
  onSelectInvoice,
  onPreviewInvoice,
  onEditDraft,
  onDeleteDraft,
  onIssueDraft,
  onRecordPayment,
  onSendReminder,
  onRequestCancel,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenuId]);

  if (invoices.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No matching invoices</p>
        <p className="mt-1 text-[12px] text-[#666662]">
          Adjust your search or filters, or create a new invoice.
        </p>
      </div>
    );
  }

  const startNum = (page - 1) * pageSize + 1;
  const endNum = Math.min(totalCount, page * pageSize);

  return (
    <div className="space-y-3">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
              <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Invoice #</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Client</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Project</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Issue Date</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Due Date</th>
              <th className="py-3 px-3 text-right text-[11px] font-medium text-[#6E6E6B]">Total</th>
              <th className="py-3 px-3 text-right text-[11px] font-medium text-[#6E6E6B]">Paid</th>
              <th className="py-3 px-3 text-right text-[11px] font-medium text-[#6E6E6B]">Balance</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
              <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E1E0]/75">
            {invoices.map((inv) => {
              const balance = Math.max(0, (inv.totalAmount || 0) - (inv.amountPaid || 0));
              const overdue = inv.status === 'Overdue' || isInvoiceOverdue(inv);
              const isDraft = inv.status === 'Draft';
              const canPay =
                !isDraft &&
                inv.status !== 'Cancelled' &&
                inv.status !== 'Paid' &&
                balance > 0;
              const canCancel = inv.status !== 'Paid' && inv.status !== 'Cancelled';
              const isMenuOpen = openMenuId === inv.id;

              return (
                <tr key={inv.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectInvoice(inv)}
                      className="text-[13px] font-semibold text-[#292929] hover:underline cursor-pointer"
                    >
                      {inv.invoiceNumber}
                    </button>
                  </td>
                  <td className="py-3 px-3 text-[12px] font-medium text-[#292929]">
                    {inv.clientName}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#52524E]">
                    {inv.projectName || 'General Retainer'}
                  </td>
                  <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                    {formatFinanceDate(inv.issueDate)}
                  </td>
                  <td className="py-3 px-3 text-[12px] whitespace-nowrap">
                    <span className={overdue ? 'font-semibold text-[#8E2A2A]' : 'text-[#52524E]'}>
                      {formatFinanceDate(inv.dueDate)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-[12px] font-semibold text-[#292929] whitespace-nowrap">
                    {formatCurrencyAmount(inv.totalAmount, inv.currency)}
                  </td>
                  <td className="py-3 px-3 text-right text-[12px] text-[#1F4A2E] whitespace-nowrap">
                    {formatCurrencyAmount(inv.amountPaid, inv.currency)}
                  </td>
                  <td className="py-3 px-3 text-right text-[12px] font-semibold whitespace-nowrap">
                    <span className={balance > 0 && overdue ? 'text-[#8E2A2A]' : 'text-[#292929]'}>
                      {formatCurrencyAmount(balance, inv.currency)}
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <StatusBadge label={inv.status} />
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectInvoice(inv)}
                        aria-label={`View ${inv.invoiceNumber}`}
                        className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] cursor-pointer"
                      >
                        <IconEye className="w-[14px] h-[14px]" />
                      </button>

                      <div ref={isMenuOpen ? menuRef : undefined} className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((prev) => (prev === inv.id ? null : inv.id))
                          }
                          aria-label={`More actions for ${inv.invoiceNumber}`}
                          className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#52524E] hover:border-[#292929] hover:text-[#292929] cursor-pointer"
                        >
                          <IconMoreVertical className="w-[14px] h-[14px]" />
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            className="absolute right-0 top-9 z-30 w-44 rounded-[12px] border border-[#E4E1E0] bg-white p-1.5 text-left shadow-sm"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onPreviewInvoice(inv);
                              }}
                              className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                            >
                              Preview Invoice
                            </button>
                            {isDraft && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onEditDraft(inv);
                                  }}
                                  className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                                >
                                  Edit Draft
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDeleteDraft(inv);
                                  }}
                                  className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4] cursor-pointer"
                                >
                                  Delete Draft
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onIssueDraft(inv);
                                  }}
                                  className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#1F4A2E] hover:bg-[#D7E8DC]/40 cursor-pointer"
                                >
                                  Issue Invoice
                                </button>
                              </>
                            )}
                            {canPay && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onRecordPayment(inv);
                                }}
                                className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                              >
                                Record Payment
                              </button>
                            )}
                            {overdue && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onSendReminder(inv);
                                }}
                                className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#9A4A12] hover:bg-[#FCE1C8]/40 cursor-pointer"
                              >
                                Queue Reminder
                              </button>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onRequestCancel(inv);
                                }}
                                className="flex w-full rounded-[8px] px-3 py-2 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/60 cursor-pointer"
                              >
                                Cancel Invoice
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {invoices.map((inv) => {
          const balance = Math.max(0, (inv.totalAmount || 0) - (inv.amountPaid || 0));
          const overdue = inv.status === 'Overdue' || isInvoiceOverdue(inv);
          return (
            <article
              key={inv.id}
              className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectInvoice(inv)}
                    className="text-[14px] font-semibold text-[#292929] hover:underline cursor-pointer"
                  >
                    {inv.invoiceNumber}
                  </button>
                  <p className="text-[12px] text-[#52524E]">
                    {inv.clientName} · {inv.projectName || 'General'}
                  </p>
                </div>
                <StatusBadge label={inv.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#52524E]">
                <div>
                  <span className="text-[#6E6E6B]">Total:</span>{' '}
                  <strong className="text-[#292929]">
                    {formatCurrencyAmount(inv.totalAmount, inv.currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#6E6E6B]">Balance:</span>{' '}
                  <strong className={overdue ? 'text-[#8E2A2A]' : 'text-[#292929]'}>
                    {formatCurrencyAmount(balance, inv.currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#6E6E6B]">Issued:</span> {formatFinanceDate(inv.issueDate)}
                </div>
                <div>
                  <span className="text-[#6E6E6B]">Due:</span>{' '}
                  <span className={overdue ? 'font-semibold text-[#8E2A2A]' : ''}>
                    {formatFinanceDate(inv.dueDate)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-2.5">
                <button
                  type="button"
                  onClick={() => onSelectInvoice(inv)}
                  className="h-[30px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                >
                  Details
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPreviewInvoice(inv)}
                    className="h-[30px] rounded-[8px] border border-[#E4E1E0] bg-white px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
                  >
                    Preview
                  </button>
                  {inv.status !== 'Draft' &&
                    inv.status !== 'Cancelled' &&
                    inv.status !== 'Paid' &&
                    balance > 0 && (
                      <button
                        type="button"
                        onClick={() => onRecordPayment(inv)}
                        className="h-[30px] rounded-[8px] bg-[#292929] px-3 text-[11px] font-medium text-white cursor-pointer"
                      >
                        Record Pay
                      </button>
                    )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {totalCount > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-2.5 text-[12px]">
          <span className="text-[#52524E]">
            Showing <strong className="text-[#292929]">{startNum}–{endNum}</strong> of{' '}
            <strong className="text-[#292929]">{totalCount}</strong> invoices
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              aria-label="Previous page"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] disabled:opacity-40 cursor-pointer"
            >
              <IconChevronLeft className="w-[14px] h-[14px]" />
            </button>

            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={[
                  'h-8 min-w-[32px] rounded-[6px] px-2 text-[12px] font-semibold cursor-pointer',
                  p === page
                    ? 'bg-[#292929] text-[#F5D66F]'
                    : 'border border-[#E4E1E0] bg-white text-[#292929] hover:bg-[#F8F8F6]',
                ].join(' ')}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              aria-label="Next page"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] disabled:opacity-40 cursor-pointer"
            >
              <IconChevronRight className="w-[14px] h-[14px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
