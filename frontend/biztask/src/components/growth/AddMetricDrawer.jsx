import { useEffect, useMemo, useState } from 'react';
import { CLIENT_PROJECTS_MOCK } from '../../data/clientManagementData';
import { addDaysToDateStr, getMonthRange, getTodayDateStr } from '../../utils/dateTime';
import {
  calculateGrowthMetrics,
  METRIC_CATEGORIES,
  METRIC_UNITS,
  validateGrowthMetricForm,
} from '../../data/growthAnalyticsData';
import { IconClose } from '../icons/NavIcons';

function buildInitialForm(editingMetric, clients) {
  const today = getTodayDateStr();
  const currentMonth = getMonthRange(today);
  const prevMonthEnd = addDaysToDateStr(currentMonth.startDate, -1);
  const prevMonth = getMonthRange(prevMonthEnd);

  if (editingMetric) {
    return {
      clientId: editingMetric.clientId || '',
      projectId: editingMetric.projectId || '',
      metricName: editingMetric.metricName || '',
      category: editingMetric.category || METRIC_CATEGORIES[0],
      unit: editingMetric.unit || METRIC_UNITS[0],
      baselineValue: String(editingMetric.baselineValue ?? ''),
      baselineStart: editingMetric.baselineStart || prevMonth.startDate,
      baselineEnd: editingMetric.baselineEnd || prevMonth.endDate,
      currentValue: String(editingMetric.currentValue ?? ''),
      currentStart: editingMetric.currentStart || currentMonth.startDate,
      currentEnd: editingMetric.currentEnd || today,
      dataSource: editingMetric.dataSource || '',
      notes: editingMetric.notes || '',
    };
  }

  const firstClient = clients[0] || null;
  const firstProj = firstClient
    ? CLIENT_PROJECTS_MOCK.find((p) => p.clientId === firstClient.id)
    : null;

  return {
    clientId: firstClient?.id || '',
    projectId: firstProj?.id || '',
    metricName: '',
    category: METRIC_CATEGORIES[0],
    unit: METRIC_UNITS[0],
    baselineValue: '',
    baselineStart: prevMonth.startDate,
    baselineEnd: prevMonth.endDate,
    currentValue: '',
    currentStart: currentMonth.startDate,
    currentEnd: today,
    dataSource: '',
    notes: '',
  };
}

/**
 * Right-side drawer (full-screen on mobile) for adding or editing manual client growth metrics.
 */
export default function AddMetricDrawer({
  isOpen,
  editingMetric = null,
  clients,
  onClose,
  onSubmit,
}) {
  if (!isOpen) return null;
  return (
    <AddMetricDrawerContent
      key={editingMetric?.id || 'new-metric'}
      editingMetric={editingMetric}
      clients={clients}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function AddMetricDrawerContent({ editingMetric, clients, onClose, onSubmit }) {
  const [form, setForm] = useState(() => buildInitialForm(editingMetric, clients));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const clientProjects = useMemo(
    () => CLIENT_PROJECTS_MOCK.filter((p) => p.clientId === form.clientId),
    [form.clientId],
  );

  const liveGrowthPreview = useMemo(() => {
    if (form.baselineValue === '' || form.currentValue === '') return null;
    return calculateGrowthMetrics({
      baselineValue: Number(form.baselineValue),
      currentValue: Number(form.currentValue),
      unit: form.unit,
    });
  }, [form.baselineValue, form.currentValue, form.unit]);

  const updateField = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'clientId') {
        const validProjects = CLIENT_PROJECTS_MOCK.filter((p) => p.clientId === value);
        next.projectId = validProjects[0]?.id || '';
      }
      if (field === 'category' && value === 'Engagement Rate') {
        next.unit = '% Rate';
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

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateGrowthMetricForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const clientObj = clients.find((c) => c.id === form.clientId);
    const projObj = CLIENT_PROJECTS_MOCK.find((p) => p.id === form.projectId);

    onSubmit({
      ...form,
      metricName: form.metricName.trim(),
      dataSource: form.dataSource.trim(),
      notes: form.notes.trim(),
      baselineValue: Number(form.baselineValue),
      currentValue: Number(form.currentValue),
      baselinePeriodLabel: `${form.baselineStart} – ${form.baselineEnd}`,
      currentPeriodLabel: `${form.currentStart} – ${form.currentEnd}`,
      clientName: clientObj?.companyName || '',
      projectName: projObj?.name || 'Client Scope',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={editingMetric ? 'Edit Growth Metric' : 'Add Growth Metric'}
    >
      <div
        className="fixed inset-0 bg-[#292929]/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex h-full w-full sm:max-w-[540px] flex-col bg-white border-l border-[#E4E1E0]">
        <header className="flex items-center justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div>
            <h2 className="text-[18px] font-semibold text-[#292929]">
              {editingMetric ? `Edit Metric (${editingMetric.id})` : 'Add Growth Metrics'}
            </h2>
            <p className="text-[12px] text-[#666662]">
              Manually log verified before-and-after client performance benchmarks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close metric drawer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E1E0] text-[#52524E] cursor-pointer"
          >
            <IconClose className="w-[16px] h-[16px]" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="grm-client" className="block text-[12px] font-medium text-[#292929] mb-1">
                Client <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="grm-client"
                value={form.clientId}
                onChange={(e) => updateField('clientId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px]"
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
              <label htmlFor="grm-project" className="block text-[12px] font-medium text-[#292929] mb-1">
                Associated Project
              </label>
              <select
                id="grm-project"
                value={form.projectId}
                onChange={(e) => updateField('projectId', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px]"
              >
                <option value="">General Client Scope</option>
                {clientProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="grm-name" className="block text-[12px] font-medium text-[#292929] mb-1">
              Metric Name <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="grm-name"
              type="text"
              value={form.metricName}
              onChange={(e) => updateField('metricName', e.target.value)}
              placeholder="e.g., Organic Storefront Sessions"
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] px-3.5 text-[13px]"
            />
            {errors.metricName && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.metricName}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="grm-cat" className="block text-[12px] font-medium text-[#292929] mb-1">
                Metric Category <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="grm-cat"
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px]"
              >
                {METRIC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="grm-unit" className="block text-[12px] font-medium text-[#292929] mb-1">
                Unit of Measurement <span className="text-[#8E2A2A]">*</span>
              </label>
              <select
                id="grm-unit"
                value={form.unit}
                onChange={(e) => updateField('unit', e.target.value)}
                className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] bg-white px-3 text-[13px]"
              >
                {METRIC_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Baseline Section */}
          <div className="rounded-[14px] border border-[#B8C9DA] bg-[#CBD9E6]/25 p-3.5 space-y-2.5">
            <h3 className="text-[12px] font-semibold text-[#1F3448]">Baseline Measurement</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="grm-base-val" className="block text-[11px] font-medium text-[#292929] mb-1">
                  Baseline Value ({form.unit}) <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="grm-base-val"
                  type="number"
                  step="any"
                  min="0"
                  value={form.baselineValue}
                  onChange={(e) => updateField('baselineValue', e.target.value)}
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px]"
                />
                {errors.baselineValue && (
                  <p className="mt-0.5 text-[10px] text-[#8E2A2A]">{errors.baselineValue}</p>
                )}
              </div>
              <div>
                <label htmlFor="grm-base-start" className="block text-[11px] font-medium text-[#292929] mb-1">
                  From Date
                </label>
                <input
                  id="grm-base-start"
                  type="date"
                  value={form.baselineStart}
                  onChange={(e) => updateField('baselineStart', e.target.value)}
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
              </div>
              <div>
                <label htmlFor="grm-base-end" className="block text-[11px] font-medium text-[#292929] mb-1">
                  To Date
                </label>
                <input
                  id="grm-base-end"
                  type="date"
                  value={form.baselineEnd}
                  onChange={(e) => updateField('baselineEnd', e.target.value)}
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
              </div>
            </div>
            {errors.baselinePeriod && (
              <p className="text-[11px] text-[#8E2A2A]">{errors.baselinePeriod}</p>
            )}
          </div>

          {/* Current Section */}
          <div className="rounded-[14px] border border-[#BDD7C5] bg-[#D7E8DC]/25 p-3.5 space-y-2.5">
            <h3 className="text-[12px] font-semibold text-[#1F4A2E]">Current Measurement</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="grm-curr-val" className="block text-[11px] font-medium text-[#292929] mb-1">
                  Current Value ({form.unit}) <span className="text-[#8E2A2A]">*</span>
                </label>
                <input
                  id="grm-curr-val"
                  type="number"
                  step="any"
                  min="0"
                  value={form.currentValue}
                  onChange={(e) => updateField('currentValue', e.target.value)}
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px]"
                />
                {errors.currentValue && (
                  <p className="mt-0.5 text-[10px] text-[#8E2A2A]">{errors.currentValue}</p>
                )}
              </div>
              <div>
                <label htmlFor="grm-curr-start" className="block text-[11px] font-medium text-[#292929] mb-1">
                  From Date
                </label>
                <input
                  id="grm-curr-start"
                  type="date"
                  value={form.currentStart}
                  onChange={(e) => updateField('currentStart', e.target.value)}
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
              </div>
              <div>
                <label htmlFor="grm-curr-end" className="block text-[11px] font-medium text-[#292929] mb-1">
                  To Date
                </label>
                <input
                  id="grm-curr-end"
                  type="date"
                  value={form.currentEnd}
                  onChange={(e) => updateField('currentEnd', e.target.value)}
                  className="h-[36px] w-full rounded-[10px] border border-[#E4E1E0] bg-white px-2.5 text-[12px]"
                />
              </div>
            </div>
            {errors.currentPeriod && (
              <p className="text-[11px] text-[#8E2A2A]">{errors.currentPeriod}</p>
            )}
          </div>

          {/* Live Calculated Growth Preview */}
          {liveGrowthPreview && (
            <div className="rounded-[12px] border border-[#E7C658] bg-[#F5D66F]/25 px-3.5 py-2.5 text-[12px] flex flex-wrap items-center justify-between gap-2">
              <span>
                Absolute Change: <strong>{liveGrowthPreview.absoluteFormatted}</strong>
              </span>
              <span>
                {liveGrowthPreview.isRateMetric ? 'Rate Shift: ' : 'Growth: '}
                <strong>{liveGrowthPreview.percentageFormatted}</strong>
              </span>
            </div>
          )}

          <div>
            <label htmlFor="grm-source" className="block text-[12px] font-medium text-[#292929] mb-1">
              Data Source / Reference <span className="text-[#8E2A2A]">*</span>
            </label>
            <input
              id="grm-source"
              type="text"
              value={form.dataSource}
              onChange={(e) => updateField('dataSource', e.target.value)}
              placeholder="e.g., GA4 Export, Meta Business Suite, or Client CRM CSV"
              className="h-[40px] w-full rounded-[12px] border border-[#E4E1E0] px-3.5 text-[12px]"
            />
            {errors.dataSource && <p className="mt-1 text-[11px] text-[#8E2A2A]">{errors.dataSource}</p>}
          </div>

          <div>
            <label htmlFor="grm-notes" className="block text-[12px] font-medium text-[#292929] mb-1">
              Additional Notes
            </label>
            <textarea
              id="grm-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Context on campaign adjustments, seasonality, or data verification..."
              className="w-full rounded-[12px] border border-[#E4E1E0] px-3.5 py-2 text-[12px]"
            />
          </div>

          <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-[#E4E1E0] bg-white pt-3 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
            >
              {editingMetric ? 'Save Changes' : 'Save Metric'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
