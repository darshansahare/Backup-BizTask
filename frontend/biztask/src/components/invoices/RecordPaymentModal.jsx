import { useEffect, useState } from 'react';
import {
  FINANCE_REFERENCE_TODAY,
  formatCurrencyAmount,
  PAYMENT_METHODS,
} from '../../data/invoicesFinanceData';
import { IconClose } from '../icons/NavIcons';

/**
 * Manual payment entry dialog. The backend records the transaction; no gateway charge is made.
 */
export default function RecordPaymentModal({ invoice, onClose, onRecordPayment }) {
  if (!invoice) return null;
  return (
    <RecordPaymentModalContent
      key={invoice.id}
      invoice={invoice}
      onClose={onClose}
      onRecordPayment={onRecordPayment}
    />
  );
}

function RecordPaymentModalContent({ invoice, onClose, onRecordPayment }) {
  const balance = Math.max(0, (invoice.totalAmount || 0) - (invoice.amountPaid || 0));
  const [amount, setAmount] = useState(String(balance));
  const [date, setDate] = useState(FINANCE_REFERENCE_TODAY);
  const [method, setMethod] = useState(PAYMENT_METHODS[0]);
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    if (numericAmount > balance) {
      setError(
        `Payment cannot exceed the outstanding balance of ${formatCurrencyAmount(balance, invoice.currency)}.`,
      );
      return;
    }
    if (!date) {
      setError('Payment date is required.');
      return;
    }

    onRecordPayment(invoice, {
      amount: Math.round(numericAmount * 100) / 100,
      date,
      method,
      reference: reference.trim(),
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Record payment for ${invoice.invoiceNumber}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[460px] rounded-[16px] border border-[#E4E1E0] bg-white p-5 space-y-3.5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] pb-3">
          <div>
            <h3 className="text-[16px] font-semibold text-[#292929]">Record Payment</h3>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              {invoice.invoiceNumber} · Outstanding:{' '}
              <strong className="text-[#292929]">
                {formatCurrencyAmount(balance, invoice.currency)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E4E1E0] text-[#52524E] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pay-amount" className="block text-[12px] font-medium text-[#292929] mb-1">
              Amount ({invoice.currency}) <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="pay-amount"
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError('');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] px-3 text-[13px] text-[#292929]"
            />
          </div>

          <div>
            <label htmlFor="pay-date" className="block text-[12px] font-medium text-[#292929] mb-1">
              Payment Date <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="pay-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (error) setError('');
              }}
              className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] px-3 text-[13px] text-[#292929]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pay-method" className="block text-[12px] font-medium text-[#292929] mb-1">
            Payment Method
          </label>
          <select
            id="pay-method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] px-3 text-[12px] text-[#292929]"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pay-ref" className="block text-[12px] font-medium text-[#292929] mb-1">
            Transaction Reference
          </label>
          <input
            id="pay-ref"
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g., MOCK-NEFT-91002"
            className="h-[38px] w-full rounded-[12px] border border-[#E4E1E0] px-3 text-[12px] text-[#292929]"
          />
        </div>

        <div>
          <label htmlFor="pay-notes" className="block text-[12px] font-medium text-[#292929] mb-1">
            Notes
          </label>
          <textarea
            id="pay-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional reconciliation remarks..."
            className="w-full rounded-[12px] border border-[#E4E1E0] px-3 py-2 text-[12px] text-[#292929]"
          />
        </div>

        {error && <p role="alert" className="text-[11px] text-[#8E2A2A]">{error}</p>}

        <p className="rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-2 text-[11px] text-[#52524E]">
          This saves a manually received payment; it does not charge a payment method.
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
          >
            Save Payment
          </button>
        </div>
      </form>
    </div>
  );
}
