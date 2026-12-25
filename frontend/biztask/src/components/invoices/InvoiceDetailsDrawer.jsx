import { useEffect } from 'react';
import {
  formatCurrencyAmount,
  formatFinanceDate,
  isInvoiceOverdue,
} from '../../data/invoicesFinanceData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconClose, IconEdit } from '../icons/NavIcons';

/**
 * Right-side Invoice Details Drawer showing billing details, line items,
 * mock payment history, reminder history, timeline, and workflow-guarded actions.
 */
export default function InvoiceDetailsDrawer({
  invoice,
  readOnlyClient = false,
  onClose,
  onPreview,
  onEditDraft,
  onIssueDraft,
  onRecordPayment,
  onSendReminder,
  onRequestCancel,
}) {
  useEffect(() => {
    if (!invoice) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const balance = Math.max(0, (invoice.totalAmount || 0) - (invoice.amountPaid || 0));
  const overdue = invoice.status === 'Overdue' || isInvoiceOverdue(invoice);
  const isDraft = invoice.status === 'Draft';
  const canPay = !isDraft && invoice.status !== 'Cancelled' && invoice.status !== 'Paid' && balance > 0;
  const canCancel = invoice.status !== 'Paid' && invoice.status !== 'Cancelled';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice details for ${invoice.invoiceNumber}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[560px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              <h2 className="text-[19px] font-bold text-[#292929]">{invoice.invoiceNumber}</h2>
              <StatusBadge label={invoice.status} />
            </div>
            <p className="text-[12px] text-[#666662]">
              {invoice.clientName} · {invoice.projectName || 'General Retainer'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice details"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Balance Summary Cards */}
          <section className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3">
              <span className="block text-[10px] font-medium text-[#6E6E6B]">Total Amount</span>
              <span className="mt-1 block text-[15px] font-bold text-[#292929]">
                {formatCurrencyAmount(invoice.totalAmount, invoice.currency)}
              </span>
            </div>
            <div className="rounded-[12px] border border-[#C3DEC9] bg-[#D7E8DC]/45 p-3">
              <span className="block text-[10px] font-medium text-[#1F4A2E]">Paid</span>
              <span className="mt-1 block text-[15px] font-bold text-[#1F4A2E]">
                {formatCurrencyAmount(invoice.amountPaid, invoice.currency)}
              </span>
            </div>
            <div
              className={[
                'rounded-[12px] border p-3',
                overdue
                  ? 'border-[#E9C1C1] bg-[#FBE4E4]/65'
                  : 'border-[#E7C658] bg-[#F5D66F]/25',
              ].join(' ')}
            >
              <span className="block text-[10px] font-medium text-[#292929]">Balance</span>
              <span
                className={[
                  'mt-1 block text-[15px] font-bold',
                  overdue ? 'text-[#8E2A2A]' : 'text-[#292929]',
                ].join(' ')}
              >
                {formatCurrencyAmount(balance, invoice.currency)}
              </span>
            </div>
          </section>

          {/* Dates & Client Info */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 grid grid-cols-2 gap-3 text-[12px]">
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Issue Date</p>
              <p className="font-semibold text-[#292929]">{formatFinanceDate(invoice.issueDate)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#6E6E6B]">Due Date</p>
              <p className={overdue ? 'font-semibold text-[#8E2A2A]' : 'font-semibold text-[#292929]'}>
                {formatFinanceDate(invoice.dueDate)}
              </p>
            </div>
            <div className="col-span-2 border-t border-[#E4E1E0] pt-2.5">
              <p className="text-[11px] text-[#6E6E6B]">Billing Entity</p>
              <p className="font-semibold text-[#292929]">{invoice.billingName}</p>
              <p className="text-[11px] text-[#52524E]">{invoice.billingEmail}</p>
            </div>
          </section>

          {/* Line Items */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">Line Items</h3>
            <ul className="divide-y divide-[#E4E1E0] rounded-[12px] border border-[#E4E1E0] bg-white text-[12px]">
              {(invoice.lineItems || []).map((line, idx) => (
                <li key={line.id || idx} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
                  <div>
                    <p className="font-medium text-[#292929]">{line.description}</p>
                    <p className="text-[11px] text-[#666662]">
                      Qty {line.quantity} × {formatCurrencyAmount(line.unitPrice, invoice.currency)}
                    </p>
                  </div>
                  <span className="font-semibold text-[#292929] whitespace-nowrap">
                    {formatCurrencyAmount(
                      (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0),
                      invoice.currency,
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Payment History */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-[13px] font-semibold text-[#292929]">Payment History</h3>
              <span className="text-[10px] font-medium text-[#6E6E6B]">Saved Transactions</span>
            </div>
            {invoice.paymentHistory && invoice.paymentHistory.length > 0 ? (
              <ul className="space-y-2">
                {invoice.paymentHistory.map((pay) => (
                  <li
                    key={pay.id}
                    className="rounded-[12px] border border-[#C3DEC9] bg-[#D7E8DC]/30 p-3 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1F4A2E]">
                        {formatCurrencyAmount(pay.amount, invoice.currency)}
                      </span>
                      <span className="text-[11px] text-[#52524E]">
                        {formatFinanceDate(pay.date)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#292929]">
                      {pay.method} {pay.reference ? `· Ref: ${pay.reference}` : ''}
                    </p>
                    {pay.notes && <p className="mt-0.5 text-[11px] text-[#52524E]">{pay.notes}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-[#666662]">No payments recorded yet.</p>
            )}
          </section>

          {/* Timeline */}
          <section>
            <h3 className="text-[13px] font-semibold text-[#292929] mb-2">Invoice Activity Timeline</h3>
            <ol className="space-y-2">
              {(invoice.timeline || []).map((entry, idx) => (
                <li key={`${entry.timestamp}-${idx}`} className="flex items-start gap-2.5 text-[12px]">
                  <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#292929]" />
                  <div>
                    <p className="text-[#292929]">{entry.text}</p>
                    <p className="text-[10px] text-[#8A8A85]">{entry.timestamp}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {!isDraft && (
            <p className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3.5 py-2.5 text-[11px] text-[#52524E]">
              Issued financial records cannot be silently edited. Record a payment or cancel with an
              audit reason if needed.
            </p>
          )}
        </div>

        <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPreview(invoice)}
                className="h-[34px] rounded-[8px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Preview / PDF
              </button>

              {!readOnlyClient && isDraft && (
                <>
                  <button
                    type="button"
                    onClick={() => onEditDraft(invoice)}
                    className="inline-flex h-[34px] items-center gap-1 rounded-[8px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                  >
                    <IconEdit className="w-[13px] h-[13px]" />
                    <span>Edit Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onIssueDraft(invoice)}
                    className="h-[34px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                  >
                    Issue Invoice
                  </button>
                </>
              )}

              {!readOnlyClient && canPay && (
                <button
                  type="button"
                  onClick={() => onRecordPayment(invoice)}
                  className="h-[34px] rounded-[8px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  Record Payment
                </button>
              )}

              {!readOnlyClient && overdue && (
                <button
                  type="button"
                  onClick={() => onSendReminder(invoice)}
                  className="h-[34px] rounded-[8px] border border-[#ECC5A1] bg-[#FCE1C8]/60 px-3.5 text-[12px] font-medium text-[#9A4A12] cursor-pointer"
                >
                  Queue Reminder
                </button>
              )}
            </div>

            {!readOnlyClient && canCancel && (
              <button
                type="button"
                onClick={() => onRequestCancel(invoice)}
                className="h-[34px] rounded-[8px] border border-[#E9C1C1] bg-white px-3.5 text-[12px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
              >
                Cancel Invoice
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
