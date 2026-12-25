import { useEffect, useState } from 'react';
import { formatCurrencyAmount, formatFinanceDate } from '../../data/invoicesFinanceData';

/**
 * Confirmation dialog for Issuing an invoice or Cancelling an invoice.
 */
export default function InvoiceConfirmModal({
  confirmAction, // { type: 'issue' | 'cancel', target: invoiceOrPayload }
  onClose,
  onConfirm,
}) {
  if (!confirmAction) return null;
  return (
    <InvoiceConfirmModalContent
      key={`${confirmAction.type}-${confirmAction.target?.id || 'draft'}`}
      confirmAction={confirmAction}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function InvoiceConfirmModalContent({ confirmAction, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const isCancel = confirmAction.type === 'cancel';
  const target = confirmAction.target;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isCancel && !reason.trim()) {
      setError('Record a reason before cancelling an invoice.');
      return;
    }
    onConfirm(confirmAction, reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isCancel ? 'Cancel Invoice' : 'Issue Invoice'}
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[440px] rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-3.5"
      >
        <h3 className="text-[16px] font-semibold text-[#292929]">
          {isCancel ? 'Cancel Invoice' : 'Issue Invoice'}
        </h3>

        <p className="text-[12px] leading-relaxed text-[#52524E]">
          {isCancel ? (
            <>
              Confirm cancelling{' '}
              <strong className="text-[#292929]">{target.invoiceNumber}</strong> for{' '}
              {target.clientName}. Cancelled invoices are excluded from receivables.
            </>
          ) : (
            <>
              Confirm issuing invoice for{' '}
              <strong className="text-[#292929]">{target.clientName}</strong> totaling{' '}
              <strong className="text-[#292929]">
                {formatCurrencyAmount(target.totalAmount, target.currency)}
              </strong>{' '}
              (due {formatFinanceDate(target.dueDate)}). Once issued, financial totals cannot be
              silently edited.
            </>
          )}
        </p>

        {isCancel && (
          <div>
            <label
              htmlFor="inv-cancel-reason"
              className="block text-[12px] font-medium text-[#292929] mb-1"
            >
              Cancellation Reason <span className="text-[#8E2A2A]">*</span>
            </label>
            <textarea
              id="inv-cancel-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Replaced by updated Q1 scope agreement."
              className="w-full rounded-[12px] border border-[#E4E1E0] px-3 py-2 text-[12px] text-[#292929]"
            />
            {error && <p className="mt-1 text-[11px] text-[#8E2A2A]">{error}</p>}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            Back
          </button>
          <button
            type="submit"
            className={[
              'h-[36px] rounded-[8px] px-4 text-[12px] font-medium text-white cursor-pointer',
              isCancel ? 'bg-[#8E2A2A] hover:bg-[#742121]' : 'bg-[#292929] hover:bg-[#3A3A3A]',
            ].join(' ')}
          >
            {isCancel ? 'Confirm Cancellation' : 'Confirm & Issue'}
          </button>
        </div>
      </form>
    </div>
  );
}
