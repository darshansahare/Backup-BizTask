import { useEffect, useMemo, useState } from 'react';
import { addDaysToDateStr, getTodayDateStr } from '../../utils/dateTime';
import {
  computeInvoiceTotals,
  CURRENCY_OPTIONS,
  formatCurrencyAmount,
  PAYMENT_TERMS_OPTIONS,
  validateInvoiceForm,
} from '../../data/invoicesFinanceData';
import { IconClose, IconPlus, IconTrash } from '../icons/NavIcons';

function buildInitialForm(editingInvoice, clients, projects = []) {
  const defaultIssueDate = getTodayDateStr();
  const defaultDueDate = addDaysToDateStr(defaultIssueDate, 15);
  if (editingInvoice) {
    return {
      clientId: editingInvoice.clientId || '',
      projectId: editingInvoice.projectId || '',
      currency: editingInvoice.currency || 'INR',
      issueDate: editingInvoice.issueDate || defaultIssueDate,
      dueDate: editingInvoice.dueDate || defaultDueDate,
      billingName: editingInvoice.billingName || '',
      billingEmail: editingInvoice.billingEmail || '',
      billingAddress: editingInvoice.billingAddress || '',
      lineItems: (editingInvoice.lineItems || []).map((l, idx) => ({
        id: l.id || `li-${idx + 1}`,
        description: l.description || '',
        quantity: l.quantity ?? 1,
        unitPrice: l.unitPrice ?? 0,
      })),
      discountType: editingInvoice.discountType || 'amount',
      discountValue: editingInvoice.discountValue ?? 0,
      taxLabel: editingInvoice.taxLabel || 'Configured Tax',
      taxRate: editingInvoice.taxRate ?? 0,
      paymentTerms: editingInvoice.paymentTerms || 'Net 15',
      notes: editingInvoice.notes || '',
    };
  }

  const firstClient = clients[0] || null;
  const firstProject = firstClient
    ? projects.find((p) => p.clientId === firstClient.id)
    : null;

  return {
    clientId: firstClient?.id || '',
    projectId: firstProject?.id || '',
    currency: 'INR',
    issueDate: defaultIssueDate,
    dueDate: defaultDueDate,
    billingName: firstClient?.companyName || '',
    billingEmail: firstClient?.email || '',
    billingAddress: firstClient?.address || '',
    lineItems: [{ id: `li-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 }],
    discountType: 'amount',
    discountValue: 0,
    taxLabel: 'GST / Tax (Configurable)',
    taxRate: 0,
    paymentTerms: 'Net 15',
    notes: '',
  };
}

/**
 * Right-side drawer (full-screen on mobile) for creating invoices or editing drafts.
 * Supports multi-line items, configurable taxes, INR default currency, Save Draft,
 * Preview Invoice, and guarded Issue Invoice.
 */
export default function InvoiceFormDrawer({
  isOpen,
  editingInvoice = null,
  clients,
  projects = [],
  onClose,
  onSaveDraft,
  onRequestIssue,
  onPreviewDraft,
}) {
  if (!isOpen) return null;
  return (
    <InvoiceFormDrawerContent
      key={editingInvoice?.id || 'new-invoice'}
      editingInvoice={editingInvoice}
      clients={clients}
      projects={projects}
      onClose={onClose}
      onSaveDraft={onSaveDraft}
      onRequestIssue={onRequestIssue}
      onPreviewDraft={onPreviewDraft}
    />
  );
}

function InvoiceFormDrawerContent({
  editingInvoice,
  clients,
  projects = [],
  onClose,
  onSaveDraft,
  onRequestIssue,
  onPreviewDraft,
}) {
  const [form, setForm] = useState(() => buildInitialForm(editingInvoice, clients, projects));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const filteredProjects = useMemo(() => {
    if (!form.clientId) return projects;
    return projects.filter((p) => p.clientId === form.clientId);
  }, [projects, form.clientId]);

  const totals = useMemo(() => computeInvoiceTotals(form), [form]);

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'clientId') {
        const clientObj = clients.find((c) => c.id === value);
        const validProjects = projects.filter((p) => p.clientId === value);
        next.projectId = validProjects[0]?.id || '';
        if (clientObj) {
          next.billingName = clientObj.companyName || '';
          next.billingEmail = clientObj.email || '';
          next.billingAddress = clientObj.address || '';
        }
      }
      return next;
    });
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const updateLineItem = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((line, i) =>
        i === idx ? { ...line, [field]: value } : line,
      ),
    }));
    if (errors.lineItems || errors.total) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.lineItems;
        delete copy.total;
        return copy;
      });
    }
  };

  const addLineItem = () => {
    setForm((prev) => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        { id: `li-${Date.now()}-${prev.lineItems.length}`, description: '', quantity: 1, unitPrice: 0 },
      ],
    }));
  };

  const removeLineItem = (idx) => {
    if (form.lineItems.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== idx),
    }));
  };

  const buildComputedPayload = () => {
    const clientObj = clients.find((c) => c.id === form.clientId);
    const projObj = projects.find((p) => p.id === form.projectId);
    return {
      ...form,
      clientName: clientObj?.companyName || form.billingName,
      projectName: projObj?.name || 'General Retainer',
      lineItems: totals.lineItems,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
    };
  };

  const validateAndRun = (callback) => {
    const validationErrors = validateInvoiceForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    callback(buildComputedPayload());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={editingInvoice ? `Edit draft ${editingInvoice.invoiceNumber}` : 'Create Invoice'}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[600px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-center justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div>
            <h2 className="text-[18px] font-semibold text-[#292929]">
              {editingInvoice ? `Edit Draft (${editingInvoice.invoiceNumber})` : 'Create Invoice'}
            </h2>
            <p className="text-[12px] text-[#666662]">
              Invoice numbers are assigned by the backend when you save a draft or issue the invoice.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice drawer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] text-[#52524E] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Client & Project */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-client" className="block text-[12px] font-medium text-[#292929] mb-1">
                Client <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="inv-client"
                value={form.clientId}
                onChange={(e) => updateField('clientId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929]"
              >
                <option value="">Select client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
              {errors.clientId && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.clientId}</p>}
            </div>

            <div>
              <label htmlFor="inv-project" className="block text-[12px] font-medium text-[#292929] mb-1">
                Associated Project
              </label>
              <select
                id="inv-project"
                value={form.projectId}
                onChange={(e) => updateField('projectId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929]"
              >
                <option value="">General Retainer</option>
                {filteredProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Number Placeholder, Currency, Issue & Due Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-[#292929] mb-1">
                Invoice Number (Backend)
              </label>
              <input
                type="text"
                readOnly
                value={editingInvoice ? editingInvoice.invoiceNumber : 'Assigned when saved'}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[12px] text-[#666662]"
              />
            </div>

            <div>
              <label htmlFor="inv-currency" className="block text-[12px] font-medium text-[#292929] mb-1">
                Currency
              </label>
              <select
                id="inv-currency"
                value={form.currency}
                onChange={(e) => updateField('currency', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929]"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-terms" className="block text-[12px] font-medium text-[#292929] mb-1">
                Payment Terms
              </label>
              <select
                id="inv-terms"
                value={form.paymentTerms}
                onChange={(e) => updateField('paymentTerms', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-2.5 text-[12px] text-[#292929]"
              >
                {PAYMENT_TERMS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-issue-date" className="block text-[12px] font-medium text-[#292929] mb-1">
                Issue Date <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="inv-issue-date"
                type="date"
                value={form.issueDate}
                onChange={(e) => updateField('issueDate', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929]"
              />
              {errors.issueDate && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.issueDate}</p>}
            </div>

            <div>
              <label htmlFor="inv-due-date" className="block text-[12px] font-medium text-[#292929] mb-1">
                Due Date <span className="text-[#8E2A2A]">*</span>
              </label>
              <input
                id="inv-due-date"
                type="date"
                value={form.dueDate}
                onChange={(e) => updateField('dueDate', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px] text-[#292929]"
              />
              {errors.dueDate && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.dueDate}</p>}
            </div>
          </div>

          {/* Billing Details */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5 space-y-2.5">
            <h3 className="text-[12px] font-semibold text-[#292929]">Client Billing Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <input
                  type="text"
                  aria-label="Billing name"
                  value={form.billingName}
                  onChange={(e) => updateField('billingName', e.target.value)}
                  placeholder="Billing entity name"
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929]"
                />
                {errors.billingName && (
                  <p className="mt-0.5 text-[10px] text-[#8E2A2A]">{errors.billingName}</p>
                )}
              </div>
              <div>
                <input
                  type="email"
                  aria-label="Billing email"
                  value={form.billingEmail}
                  onChange={(e) => updateField('billingEmail', e.target.value)}
                  placeholder="Billing email address"
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929]"
                />
                {errors.billingEmail && (
                  <p className="mt-0.5 text-[10px] text-[#8E2A2A]">{errors.billingEmail}</p>
                )}
              </div>
            </div>
            <input
              type="text"
              aria-label="Billing address"
              value={form.billingAddress}
              onChange={(e) => updateField('billingAddress', e.target.value)}
              placeholder="Billing address"
              className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929]"
            />
          </section>

          {/* Line Items */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#292929]">Service Line Items</h3>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex h-[30px] items-center gap-1 rounded-[20px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                <IconPlus className="w-[12px] h-[12px]" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {form.lineItems.map((line, idx) => {
                const lineTotal =
                  Math.round(
                    (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0) * 100,
                  ) / 100;

                return (
                  <div
                    key={line.id}
                    className="rounded-[12px] border border-[#E4E1E0] bg-white p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        aria-label={`Line item ${idx + 1} description`}
                        value={line.description}
                        onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                        placeholder="Service or deliverable description"
                        className="h-[36px] flex-1 min-w-0 rounded-[10px] border border-[#E4E1E0] px-3 text-[12px] text-[#292929]"
                      />
                      {form.lineItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          aria-label={`Remove item ${idx + 1}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E1E0] text-[#8E2A2A] hover:bg-[#FBE4E4]/50 cursor-pointer"
                        >
                          <IconTrash className="w-[13px] h-[13px]" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 items-center text-[12px]">
                      <div>
                        <span className="block text-[10px] text-[#6E6E6B] mb-0.5">Qty</span>
                        <input
                          type="number"
                          min="1"
                          aria-label={`Line item ${idx + 1} quantity`}
                          value={line.quantity}
                          onChange={(e) => updateLineItem(idx, 'quantity', e.target.value)}
                          className="h-[34px] w-full rounded-[8px] border border-[#E4E1E0] px-2.5 text-[12px]"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-[#6E6E6B] mb-0.5">Unit Price</span>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          aria-label={`Line item ${idx + 1} unit price`}
                          value={line.unitPrice}
                          onChange={(e) => updateLineItem(idx, 'unitPrice', e.target.value)}
                          className="h-[34px] w-full rounded-[8px] border border-[#E4E1E0] px-2.5 text-[12px]"
                        />
                      </div>
                      <div className="text-right">
                        <span className="block text-[10px] text-[#6E6E6B] mb-0.5">Line Total</span>
                        <span className="font-semibold text-[#292929]">
                          {formatCurrencyAmount(lineTotal, form.currency)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {errors.lineItems && <p className="text-[11px] text-[#8E2A2A]">{errors.lineItems}</p>}
          </section>

          {/* Configurable Discount & Tax */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#292929]">
                Discount (Optional)
              </label>
              <div className="flex gap-1.5">
                <select
                  aria-label="Discount type"
                  value={form.discountType}
                  onChange={(e) => updateField('discountType', e.target.value)}
                  className="h-[36px] rounded-[10px] border border-[#E4E1E0] bg-white px-2 text-[12px]"
                >
                  <option value="amount">Flat ({form.currency})</option>
                  <option value="percent">Percent (%)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  aria-label="Discount value"
                  value={form.discountValue}
                  onChange={(e) => updateField('discountValue', e.target.value)}
                  className="h-[36px] flex-1 min-w-0 rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#292929]">
                Configurable Tax / GST (%)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  aria-label="Tax label"
                  value={form.taxLabel}
                  onChange={(e) => updateField('taxLabel', e.target.value)}
                  placeholder="Tax label"
                  className="h-[36px] flex-1 min-w-0 rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  aria-label="Tax rate percentage"
                  value={form.taxRate}
                  onChange={(e) => updateField('taxRate', e.target.value)}
                  className="h-[36px] w-[72px] rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
              </div>
              {errors.taxRate && <p className="text-[10px] text-[#8E2A2A]">{errors.taxRate}</p>}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="inv-notes" className="block text-[12px] font-medium text-[#292929] mb-1">
              Additional Notes
            </label>
            <textarea
              id="inv-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Milestone breakdown, deliverables reference, or billing remarks..."
              className="w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3.5 py-2 text-[12px] text-[#292929]"
            />
          </div>

          {/* Live Totals Summary */}
          <div className="rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-1.5 text-[12px]">
            <div className="flex justify-between">
              <span className="text-[#52524E]">Subtotal</span>
              <span className="font-medium text-[#292929]">
                {formatCurrencyAmount(totals.subtotal, form.currency)}
              </span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-[#52524E]">Discount</span>
                <span className="font-medium text-[#1F4A2E]">
                  -{formatCurrencyAmount(totals.discountAmount, form.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#52524E]">
                {form.taxLabel || 'Tax'} ({totals.taxRate}%)
              </span>
              <span className="font-medium text-[#292929]">
                {formatCurrencyAmount(totals.taxAmount, form.currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E4E1E0] pt-2 text-[15px] font-bold text-[#292929]">
              <span>Final Invoice Total</span>
              <span>{formatCurrencyAmount(totals.totalAmount, form.currency)}</span>
            </div>
            {errors.total && <p className="text-[11px] text-[#8E2A2A]">{errors.total}</p>}
          </div>
        </div>

        {/* Sticky Actions */}
        <footer className="border-t border-[#E4E1E0] bg-[#F8F8F6] px-5 py-3.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => validateAndRun((payload) => onPreviewDraft(payload))}
              className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-3.5 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Preview Invoice
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => validateAndRun((payload) => onSaveDraft(payload))}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => validateAndRun((payload) => onRequestIssue(payload))}
                className="h-[36px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
              >
                Issue Invoice
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
