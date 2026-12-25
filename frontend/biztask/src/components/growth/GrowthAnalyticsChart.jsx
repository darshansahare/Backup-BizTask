import { useEffect, useMemo, useRef, useState } from 'react';
import { buildBusinessTrendSeries } from '../../data/growthAnalyticsData';

const CHART_METRICS = [
  {
    id: 'payments',
    label: 'Payment Collection',
    title: 'Invoiced vs Collected Trends (₹ Thousands)',
    primaryLabel: 'Invoiced (₹K)',
    secondaryLabel: 'Collected (₹K)',
    primaryColor: '#CBD9E6',
    secondaryColor: '#292929',
  },
  {
    id: 'clients',
    label: 'Client Acquisition',
    title: 'Active Clients vs New Acquisitions',
    primaryLabel: 'Cumulative Active',
    secondaryLabel: 'New Onboarded',
    primaryColor: '#E5D9E9',
    secondaryColor: '#292929',
  },
  {
    id: 'leads',
    label: 'Lead Conversions',
    title: 'Total Pipeline Leads vs Converted',
    primaryLabel: 'Pipeline Leads',
    secondaryLabel: 'Converted Leads',
    primaryColor: '#E7DDC5',
    secondaryColor: '#F5D66F',
  },
  {
    id: 'tasks-projects',
    label: 'Task & Project Completion',
    title: 'Tasks Created vs Completed',
    primaryLabel: 'Tasks Created',
    secondaryLabel: 'Tasks Completed',
    primaryColor: '#CBD9E6',
    secondaryColor: '#5FA878',
  },
];

/**
 * Single primary native HTML Canvas chart for Business Growth Analytics.
 * Avoids overcrowding by rendering one selectable visualization at a time
 * with hover tooltips and an accessible summary row.
 */
export default function GrowthAnalyticsChart({
  invoices,
  clients,
  leads,
  tasks,
  rangeId,
}) {
  const [selectedMetric, setSelectedMetric] = useState('payments');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [containerWidth, setContainerWidth] = useState(580);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const metricSpec =
    CHART_METRICS.find((m) => m.id === selectedMetric) || CHART_METRICS[0];

  const effectiveRange = rangeId === 'custom' ? 'quarter' : rangeId;

  const series = useMemo(
    () =>
      buildBusinessTrendSeries({
        invoices,
        clients,
        leads,
        tasks,
        metricId: selectedMetric,
        rangeId: effectiveRange,
      }),
    [invoices, clients, leads, tasks, selectedMetric, effectiveRange],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const update = () => setContainerWidth(Math.max(240, Math.floor(el.clientWidth)));
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || series.length === 0) return;

    const height = 220;
    const width = containerWidth;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padLeft = 42;
    const padRight = 14;
    const padTop = 14;
    const padBottom = 28;
    const plotWidth = Math.max(120, width - padLeft - padRight);
    const plotHeight = height - padTop - padBottom;

    const rawMax = Math.max(...series.flatMap((d) => [d.primary, d.secondary]), 4);
    const step = rawMax <= 10 ? 2 : rawMax <= 40 ? 10 : rawMax <= 200 ? 40 : 100;
    const maxVal = Math.ceil((rawMax * 1.1) / step) * step;
    const gridSteps = 4;

    ctx.font = '500 11px Manrope, Inter, Arial, sans-serif';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= gridSteps; i += 1) {
      const ratio = i / gridSteps;
      const y = padTop + plotHeight - ratio * plotHeight;
      const tickVal = Math.round(ratio * maxVal);

      ctx.strokeStyle = i === 0 ? '#D4D1CE' : '#ECEAE7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      ctx.fillStyle = '#7A7A76';
      ctx.textAlign = 'right';
      ctx.fillText(String(tickVal), padLeft - 8, y);
    }

    const groupWidth = plotWidth / series.length;
    const barGap = Math.max(4, Math.min(8, groupWidth * 0.08));
    const barWidth = Math.max(12, Math.min(28, (groupWidth - barGap * 3) / 2));

    const drawBarTop = (x, y, w, h, r) => {
      if (h <= 0) return;
      const radius = Math.min(r, w / 2, h);
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
    };

    series.forEach((item, idx) => {
      const centerX = padLeft + groupWidth * idx + groupWidth / 2;

      if (hoveredIdx === idx) {
        ctx.fillStyle = 'rgba(228, 225, 224, 0.45)';
        ctx.beginPath();
        ctx.roundRect(
          padLeft + groupWidth * idx + 4,
          padTop,
          Math.max(10, groupWidth - 8),
          plotHeight,
          10,
        );
        ctx.fill();
      }

      const h1 = (item.primary / maxVal) * plotHeight;
      const h2 = (item.secondary / maxVal) * plotHeight;

      ctx.fillStyle = metricSpec.primaryColor;
      drawBarTop(
        centerX - barWidth - barGap / 2,
        padTop + plotHeight - h1,
        barWidth,
        h1,
        6,
      );

      ctx.fillStyle = metricSpec.secondaryColor;
      drawBarTop(
        centerX + barGap / 2,
        padTop + plotHeight - h2,
        barWidth,
        h2,
        6,
      );

      ctx.fillStyle = hoveredIdx === idx ? '#292929' : '#666662';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, centerX, height - 11);
    });
  }, [series, containerWidth, hoveredIdx, metricSpec]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || series.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const padLeft = 42;
    const padRight = 14;
    const plotWidth = Math.max(120, rect.width - padLeft - padRight);
    const idx = Math.floor(((relX - padLeft) / plotWidth) * series.length);
    if (idx >= 0 && idx < series.length) {
      setHoveredIdx(idx);
    } else {
      setHoveredIdx(null);
    }
  };

  const hoveredItem = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <section
      aria-label="Primary analytics visualization"
      className="rounded-[14px] border border-[#E4E1E0] bg-white p-4 space-y-3.5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-[#E4E1E0] pb-3">
        <div>
          <h3 className="text-[15px] font-semibold text-[#292929]">{metricSpec.title}</h3>
          <p className="text-[11px] text-[#666662]">
            Derived from shared invoices, client onboarding dates, sales pipeline, and task logs.
          </p>
        </div>

        {/* Single Chart Selector Pills */}
        <div
          role="group"
          aria-label="Select analytics trend metric"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CHART_METRICS.map((m) => {
            const active = m.id === selectedMetric;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMetric(m.id)}
                aria-pressed={active}
                className={[
                  'h-[30px] rounded-[8px] border px-3 text-[11px] font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-[#292929] bg-[#292929] text-white'
                    : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#52524E] hover:border-[#292929] hover:text-[#292929]',
                ].join(' ')}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend & Hover Tooltip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-4 text-[#52524E]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              style={{ backgroundColor: metricSpec.primaryColor }}
              className="h-2.5 w-2.5 rounded-full border border-[#C9C5C0]"
            />
            {metricSpec.primaryLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              style={{ backgroundColor: metricSpec.secondaryColor }}
              className="h-2.5 w-2.5 rounded-full"
            />
            {metricSpec.secondaryLabel}
          </span>
        </div>

        {hoveredItem && (
          <div className="rounded-full border border-[#E4E1E0] bg-[#F8F8F6] px-3 py-0.5 font-medium text-[#292929]">
            {hoveredItem.label}: {metricSpec.primaryLabel} <strong>{hoveredItem.primary}</strong> ·{' '}
            {metricSpec.secondaryLabel} <strong>{hoveredItem.secondary}</strong>
          </div>
        )}
      </div>

      {/* Responsive Native Canvas */}
      <div ref={containerRef} className="w-full min-w-0">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIdx(null)}
          role="img"
          aria-label={`${metricSpec.title} bar chart`}
          className="block w-full"
        />
      </div>

      {/* Accessible Data Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[#E4E1E0] pt-3 text-[11px]">
        {series.map((pt) => (
          <div
            key={pt.label}
            className="rounded-[10px] border border-[#E4E1E0] bg-[#F8F8F6]/70 px-3 py-2"
          >
            <span className="block font-semibold text-[#292929]">{pt.label}</span>
            <span className="mt-0.5 block text-[#52524E]">
              {metricSpec.primaryLabel}: <strong className="text-[#292929]">{pt.primary}</strong>
            </span>
            <span className="block text-[#52524E]">
              {metricSpec.secondaryLabel}: <strong className="text-[#292929]">{pt.secondary}</strong>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
