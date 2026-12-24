import { useMemo, useState } from 'react';
import KpiCard from '../components/dashboard/KpiCard';
import StatusBadge from '../components/dashboard/StatusBadge';
import {
  IconCheckCircle,
  IconClose,
  IconEye,
  IconInvoices,
  IconSearch,
  IconUpload,
} from '../components/icons/NavIcons';
import InvoiceDetailsDrawer from '../components/invoices/InvoiceDetailsDrawer';
import InvoicePreviewModal from '../components/invoices/InvoicePreviewModal';
import { downloadInvoicePdf } from '../services/invoiceService';
import {
  formatCurrencyAmount,
  formatFinanceDate,
  isInvoiceOverdue,
} from '../data/invoicesFinanceData';

/**
 * Portal 05 — Client Invoices Module (Task 5.4).
 * Read-only view displaying ONLY issued invoices belonging to the authenticated client.
 * Excludes Drafts, Cancelled, internal reports, and other clients' invoices.
 */
export default function ClientInvoicesPage({
  user,
  invoices = [],
  apiToken = '',
}) {
  const clientId = user?.clientId || '';
  const companyName = user?.companyName || user?.name || 'Client Workspace';

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [notice, setNotice] = useState(null);

  const clientInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) =>
          inv.clientId === clientId &&
          inv.status !== 'Draft' &&
          inv.status !== 'Cancelled',
      ),
    [invoices, clientId],
  );

  const summary = useMemo(() => {
    const total = clientInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const paid = clientInvoices.reduce((s, i) => s + (i.amountPaid || 0), 0);
    const outstanding = Math.max(0, total - paid);
    const overdue = clientInvoices
      .filter((i) => i.status === 'Overdue' || isInvoiceOverdue(i))
      .reduce((s, i) => s + Math.max(0, (i.totalAmount || 0) - (i.amountPaid || 0)), 0);
    return {
      total,
      paid,
      outstanding,
      overdue,
      currency: clientInvoices[0]?.currency || 'INR',
    };
  }, [clientInvoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clientInvoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (q) {
        const hay = `${inv.invoiceNumber} ${inv.projectName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clientInvoices, statusFilter, searchQuery]);

  const selectedInvoice = useMemo(
    () => clientInvoices.find((i) => i.id === selectedInvoiceId) || null,
    [clientInvoices, selectedInvoiceId],
  );

  const handleDownloadPdf = async (inv) => {
    try {
      if (!apiToken) throw new Error('Sign in to download invoices.');
      await downloadInvoicePdf(apiToken, inv.id);
      setNotice(`Downloaded ${inv.invoiceNumber}.`);
    } catch (error) {
      setNotice(error.message || 'Failed to download invoice PDF.');
    }
  };

  return (
    <div className="flex flex-col gap-[16px] min-w-0">
      <section aria-label="Client Invoices header" className="min-w-0">
        <h2 className="text-[22px] sm:text-[24px] font-semibold leading-tight tracking-[-0.015em] text-[#292929]">
          Invoices
        </h2>
        <p className="mt-1 text-[12px] text-[#666662]">
          Issued billing statements, payment status, and downloadable PDFs for {companyName}.
        </p>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-4 py-2.5 text-[12px] text-[#1F4A2E]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="hover:opacity-75 cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>
      )}

      {/* KPIs */}
      <section
        aria-label="Client invoice summary cards"
        className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-[16px]"
      >
        <KpiCard
          title="Total Billed"
          value={formatCurrencyAmount(summary.total, summary.currency)}
          subtitle={`${clientInvoices.length} issued invoices`}
          tone="blue"
          icon={<IconInvoices className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Amount Paid"
          value={formatCurrencyAmount(summary.paid, summary.currency)}
          subtitle="Confirmed payments"
          tone="green"
          icon={<IconCheckCircle className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Outstanding"
          value={formatCurrencyAmount(summary.outstanding, summary.currency)}
          subtitle="Remaining balance"
          tone="yellow"
          icon={<IconInvoices className="w-[18px] h-[18px]" />}
        />
        <KpiCard
          title="Overdue"
          value={formatCurrencyAmount(summary.overdue, summary.currency)}
          subtitle="Past due date"
          tone="rose"
          icon={<IconClose className="w-[18px] h-[18px]" />}
        />
      </section>

      {/* Filters */}
      <section className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {['all', 'Issued', 'Partially Paid', 'Paid', 'Overdue'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={[
                'h-[32px] rounded-[24px] px-3.5 text-[12px] font-medium cursor-pointer',
                statusFilter === st
                  ? 'bg-[#292929] text-white'
                  : 'border border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E]',
              ].join(' ')}
            >
              {st === 'all' ? 'All' : st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-[240px]">
          <IconSearch className="w-[15px] h-[15px] text-[#6E6E6B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoice # or project..."
            aria-label="Search client invoices"
            className="h-[36px] w-full rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] pl-9 pr-3.5 text-[12px] text-[#292929] focus:border-[#292929] focus:bg-white focus:outline-none"
          />
        </div>
      </section>

      {/* Invoice Table (Desktop/Tablet) + Mobile Cards */}
      {filteredInvoices.length === 0 ? (
        <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">No issued invoices found</p>
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
                  <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Invoice #</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Issue Date</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Due Date</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Total</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Paid</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Balance</th>
                  <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Status</th>
                  <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E1E0]/75 text-[12px]">
                {filteredInvoices.map((inv) => {
                  const balance = Math.max(0, (inv.totalAmount || 0) - (inv.amountPaid || 0));
                  return (
                    <tr key={inv.id} className="hover:bg-[#F8F8F6]/75">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#292929]">{inv.invoiceNumber}</p>
                        <p className="text-[11px] text-[#666662]">{inv.projectName}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#52524E]">
                        {formatFinanceDate(inv.issueDate)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#52524E]">
                        {formatFinanceDate(inv.dueDate)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#292929] whitespace-nowrap">
                        {formatCurrencyAmount(inv.totalAmount, inv.currency)}
                      </td>
                      <td className="py-3 px-3 text-[#1F4A2E] whitespace-nowrap">
                        {formatCurrencyAmount(inv.amountPaid, inv.currency)}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#292929] whitespace-nowrap">
                        {formatCurrencyAmount(balance, inv.currency)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge label={inv.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceId(inv.id)}
                            className="inline-flex h-[30px] items-center gap-1 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                          >
                            <IconEye className="w-[12px] h-[12px]" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(inv)}
                            className="inline-flex h-[30px] items-center gap-1 rounded-[20px] bg-[#292929] px-3 text-[11px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                          >
                            <IconUpload className="w-[12px] h-[12px] text-[#F5D66F]" />
                            <span>Download</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredInvoices.map((inv) => {
              const balance = Math.max(0, (inv.totalAmount || 0) - (inv.amountPaid || 0));
              return (
                <article
                  key={inv.id}
                  className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#292929]">{inv.invoiceNumber}</span>
                    <StatusBadge label={inv.status} />
                  </div>
                  <p className="text-[11px] text-[#666662]">{inv.projectName}</p>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <span>Total: {formatCurrencyAmount(inv.totalAmount, inv.currency)}</span>
                    <span>Balance: {formatCurrencyAmount(balance, inv.currency)}</span>
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E1E0]/75">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoiceId(inv.id)}
                      className="h-[30px] rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(inv)}
                      className="h-[30px] rounded-[20px] bg-[#292929] px-3 text-[11px] font-medium text-white cursor-pointer"
                    >
                      Download
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <InvoiceDetailsDrawer
        invoice={selectedInvoice}
        readOnlyClient
        onClose={() => setSelectedInvoiceId(null)}
        onPreview={(inv) => setPreviewInvoice(inv)}
      />

      <InvoicePreviewModal
        invoice={previewInvoice}
        apiToken={apiToken}
        onClose={() => setPreviewInvoice(null)}
      />
    </div>
  );
}
