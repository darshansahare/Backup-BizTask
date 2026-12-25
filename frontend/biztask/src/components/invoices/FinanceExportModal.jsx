import { useEffect, useState } from 'react';
import { FINANCE_REFERENCE_TODAY, INVOICE_STATUSES } from '../../data/invoicesFinanceData';
import { IconClose, IconUpload } from '../icons/NavIcons';

/**
 * Finance Report Export modal prepared for backend ExcelJS (.xlsx) and PDFKit (.pdf).
 */
export default function FinanceExportModal({ isOpen, clients, onClose, onExport }) {
  if (!isOpen) return null;
  return (
    <FinanceExportModalContent clients={clients} onClose={onClose} onExport={onExport} />
  );
}

function FinanceExportModalContent({ clients, onClose, onExport }) {
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState(FINANCE_REFERENCE_TODAY);
  const [clientId, setClientId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [format, setFormat] = useState('xlsx');
  const [error, setError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate || endDate < startDate) { setError('Select a valid date range.'); return; }
    setIsExporting(true);
    setError('');
    try {
      await onExport({ startDate, endDate, clientId, statusFilter, format });
      onClose();
    } catch (exportError) {
      setError(exportError.message || 'Failed to download the finance report.');
    } finally { setIsExporting(false); }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export Finance Report"
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[460px] rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] pb-3">
          <div>
            <h3 className="text-[16px] font-semibold text-[#292929]">Export Finance Report</h3>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              Export saved invoice and payment totals from Neon.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close finance export modal"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] text-[#52524E] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="fin-exp-start" className="block text-[11px] font-medium text-[#292929] mb-1">
              From Date
            </label>
            <input
              id="fin-exp-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] px-2.5 text-[12px]"
            />
          </div>
          <div>
            <label htmlFor="fin-exp-end" className="block text-[11px] font-medium text-[#292929] mb-1">
              To Date
            </label>
            <input
              id="fin-exp-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] px-2.5 text-[12px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <select
            aria-label="Finance export client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="h-[36px] rounded-[10px] border border-[#E4E1E0] px-2.5 text-[12px]"
          >
            <option value="all">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName}
              </option>
            ))}
          </select>

          <select
            aria-label="Finance export status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-[36px] rounded-[10px] border border-[#E4E1E0] px-2.5 text-[12px]"
          >
            <option value="all">All Statuses</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'xlsx', title: 'Excel (.xlsx)', subtitle: 'Spreadsheet workbook' },
            { id: 'pdf', title: 'PDF (.pdf)', subtitle: 'Printable report' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFormat(opt.id)}
              aria-pressed={format === opt.id}
              className={[
                'rounded-[8px] border p-2.5 text-left cursor-pointer',
                format === opt.id
                  ? 'border-[#292929] bg-[#F5D66F]/30'
                  : 'border-[#E4E1E0] bg-[#F8F8F6]',
              ].join(' ')}
            >
              <p className="text-[12px] font-semibold text-[#292929]">{opt.title}</p>
              <p className="text-[10px] text-[#52524E]">{opt.subtitle}</p>
            </button>
          ))}
        </div>

        <p className="rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 text-[11px] text-[#52524E]">
          The report includes invoices issued in the selected date range.
        </p>

        {error && <p role="alert" className="text-[11px] text-[#8E2A2A]">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isExporting}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            <IconUpload className="w-[13px] h-[13px] text-[#F5D66F]" />
            <span>{isExporting ? 'Generating…' : `Download ${format.toUpperCase()} Report`}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
