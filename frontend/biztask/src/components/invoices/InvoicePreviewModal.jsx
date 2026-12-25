import { useEffect, useState } from 'react';
import { formatCurrencyAmount, formatFinanceDate } from '../../data/invoicesFinanceData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconClose } from '../icons/NavIcons';
import { downloadInvoicePdf } from '../../services/invoiceService';

/**
 * Clean printable Invoice Preview modal separated from dashboard chrome.
 * Uses authorized business branding without fabricating GSTIN, registration, or banking details.
 */
export default function InvoicePreviewModal({ invoice, onClose, apiToken = '' }) {
  const [downloadMsg, setDownloadMsg] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadMsg('');
    try {
      if (!apiToken) throw new Error('Sign in to download invoice PDFs.');
      await downloadInvoicePdf(apiToken, invoice.id);
      setDownloadMsg('PDF downloaded.');
    } catch (error) {
      setDownloadMsg(error.message || 'Failed to download invoice PDF.');
    } finally {
      setIsDownloading(false);
    }
  };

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice preview for ${invoice.invoiceNumber || 'Draft'}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/50"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-[780px] flex-col rounded-[16px] border border-[#E4E1E0] bg-white overflow-hidden">
        {/* Preview Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[#292929]">Invoice Preview</span>
            {downloadMsg && (
              <span className="text-[11px] font-medium text-[#1F4A2E]">{downloadMsg}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Print
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="h-[32px] rounded-[8px] bg-[#292929] px-3.5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {isDownloading ? 'Generating PDF…' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-white text-[#52524E] hover:text-[#292929] cursor-pointer"
            >
              <IconClose className="w-[15px] h-[15px]" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="flex-1 overflow-y-auto bg-white p-6 sm:p-8 space-y-6 text-[#292929]">
          {/* Business Header + Invoice Badge */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E4E1E0] pb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/biztask-logo.png"
                  alt="BizTask"
                  className="h-7 w-auto rounded-[6px] bg-[#292929] px-2 py-1"
                />
                <span className="text-[16px] font-bold tracking-[-0.015em] text-[#292929]">
                  BizLeap Operations
                </span>
              </div>
              <p className="mt-2 text-[12px] text-[#52524E]">
                Managed Agency Billing · BizTask Platform
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E6E6B]">
                Official tax & remittance coordinates are populated by backend billing services upon
                issuance.
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6E6E6B]">
                INVOICE
              </p>
              <h2 className="text-[22px] font-bold text-[#292929]">
                {invoice.invoiceNumber || 'DRAFT (PENDING ID)'}
              </h2>
              <div className="mt-1">
                <StatusBadge label={invoice.status || 'Draft'} />
              </div>
            </div>
          </div>

          {/* Bill To + Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/60 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6E6E6B]">
                Bill To
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[#292929]">
                {invoice.billingName || invoice.clientName}
              </p>
              <p className="mt-0.5 text-[12px] text-[#52524E]">{invoice.billingEmail}</p>
              {invoice.billingAddress && (
                <p className="mt-0.5 text-[12px] text-[#52524E]">{invoice.billingAddress}</p>
              )}
              {invoice.projectName && (
                <p className="mt-2 text-[11px] font-medium text-[#292929]">
                  Project: {invoice.projectName}
                </p>
              )}
            </div>

            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/60 p-4 grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <p className="text-[11px] text-[#6E6E6B]">Issue Date</p>
                <p className="font-semibold text-[#292929]">
                  {formatFinanceDate(invoice.issueDate)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6E6E6B]">Due Date</p>
                <p className="font-semibold text-[#292929]">
                  {formatFinanceDate(invoice.dueDate)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#6E6E6B]">Payment Terms</p>
                <p className="font-medium text-[#292929]">{invoice.paymentTerms || 'Net 15'}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#6E6E6B]">Currency</p>
                <p className="font-medium text-[#292929]">{invoice.currency || 'INR'}</p>
              </div>
            </div>
          </div>

          {/* Itemized Line Items */}
          <div className="overflow-x-auto rounded-[12px] border border-[#E4E1E0]">
            <table className="w-full min-w-[460px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]">
                  <th className="py-2.5 px-4 text-[11px] font-semibold text-[#52524E]">
                    Service / Item Description
                  </th>
                  <th className="py-2.5 px-3 text-right text-[11px] font-semibold text-[#52524E]">
                    Qty
                  </th>
                  <th className="py-2.5 px-3 text-right text-[11px] font-semibold text-[#52524E]">
                    Unit Price
                  </th>
                  <th className="py-2.5 px-4 text-right text-[11px] font-semibold text-[#52524E]">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75 text-[12px]">
                {(invoice.lineItems || []).map((line, idx) => {
                  const lineTotal =
                    line.lineTotal !== undefined
                      ? line.lineTotal
                      : (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                  return (
                    <tr key={line.id || idx}>
                      <td className="py-3 px-4 font-medium text-[#292929]">{line.description}</td>
                      <td className="py-3 px-3 text-right text-[#52524E]">{line.quantity}</td>
                      <td className="py-3 px-3 text-right text-[#52524E]">
                        {formatCurrencyAmount(line.unitPrice, invoice.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#292929]">
                        {formatCurrencyAmount(lineTotal, invoice.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals Breakdown */}
          <div className="flex flex-col sm:flex-row justify-between gap-4">
            <div className="flex-1 text-[12px] text-[#52524E]">
              {invoice.notes && (
                <div>
                  <p className="font-semibold text-[#292929] mb-1">Notes</p>
                  <p>{invoice.notes}</p>
                </div>
              )}
            </div>

            <div className="w-full sm:w-[290px] rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-4 space-y-2 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#52524E]">Subtotal</span>
                <span className="font-medium text-[#292929]">
                  {formatCurrencyAmount(invoice.subtotal, invoice.currency)}
                </span>
              </div>
              {Number(invoice.discountAmount) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#52524E]">Discount</span>
                  <span className="font-medium text-[#1F4A2E]">
                    -{formatCurrencyAmount(invoice.discountAmount, invoice.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#52524E]">
                  {invoice.taxLabel || 'Tax'} ({invoice.taxRate || 0}%)
                </span>
                <span className="font-medium text-[#292929]">
                  {formatCurrencyAmount(invoice.taxAmount || 0, invoice.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E4E1E0] pt-2 text-[14px] font-bold">
                <span>Total</span>
                <span>{formatCurrencyAmount(invoice.totalAmount, invoice.currency)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#52524E]">
                <span>Amount Paid</span>
                <span>{formatCurrencyAmount(invoice.amountPaid || 0, invoice.currency)}</span>
              </div>
              <div className="flex justify-between text-[12px] font-semibold">
                <span>Outstanding Balance</span>
                <span>{formatCurrencyAmount(balance, invoice.currency)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
