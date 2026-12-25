import { useEffect, useMemo, useRef, useState } from 'react';
import DashboardPanel from './DashboardPanel';

/**
 * Reusable native HTML Canvas grouped bar chart (zero third-party chart libraries).
 * Displays Assigned vs Completed tasks with Weekly/Monthly toggle, legend, and hover tooltip.
 */
export default function TaskPerformanceChart({
  seriesMap,
  period,
  onPeriodChange,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(560);
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const data = useMemo(() => seriesMap[period] || [], [seriesMap, period]);

  const totals = useMemo(() => {
    const assigned = data.reduce((sum, d) => sum + d.assigned, 0);
    const completed = data.reduce((sum, d) => sum + d.completed, 0);
    const rate = assigned > 0 ? Math.round((completed / assigned) * 100) : 0;
    return { assigned, completed, rate };
  }, [data]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const updateSize = () => {
      const nextWidth = Math.max(240, Math.floor(el.clientWidth));
      setContainerWidth(nextWidth);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;

    const height = 224;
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

    const padLeft = 36;
    const padRight = 12;
    const padTop = 14;
    const padBottom = 28;
    const plotWidth = Math.max(120, width - padLeft - padRight);
    const plotHeight = height - padTop - padBottom;

    const rawMax = Math.max(...data.flatMap((d) => [d.assigned, d.completed]), 10);
    const step = rawMax <= 30 ? 5 : rawMax <= 100 ? 20 : 40;
    const maxVal = Math.ceil(rawMax / step) * step;
    const gridSteps = 4;

    ctx.font = '500 11px Manrope, Inter, Arial, sans-serif';
    ctx.textBaseline = 'middle';

    // Horizontal grid lines & Y ticks
    for (let i = 0; i <= gridSteps; i += 1) {
      const ratio = i / gridSteps;
      const y = padTop + plotHeight - ratio * plotHeight;
      const val = Math.round(ratio * maxVal);

      ctx.strokeStyle = i === 0 ? '#D4D1CE' : '#ECEAE7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      ctx.fillStyle = '#7A7A76';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), padLeft - 8, y);
    }

    const groupWidth = plotWidth / data.length;
    const barGap = Math.max(3, Math.min(6, groupWidth * 0.08));
    const barWidth = Math.max(8, Math.min(22, (groupWidth - barGap * 3) / 2));

    const drawRoundedTopRect = (x, y, w, h, r) => {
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

    data.forEach((item, index) => {
      const centerX = padLeft + groupWidth * index + groupWidth / 2;

      // Subtle hover column backdrop
      if (hoveredIndex === index) {
        ctx.fillStyle = 'rgba(228, 225, 224, 0.45)';
        ctx.beginPath();
        ctx.roundRect(
          padLeft + groupWidth * index + 4,
          padTop,
          groupWidth - 8,
          plotHeight,
          10,
        );
        ctx.fill();
      }

      const assignedH = (item.assigned / maxVal) * plotHeight;
      const completedH = (item.completed / maxVal) * plotHeight;

      const assignedX = centerX - barWidth - barGap / 2;
      const completedX = centerX + barGap / 2;

      // Assigned bar (#292929)
      ctx.fillStyle = hoveredIndex === index ? '#111111' : '#292929';
      drawRoundedTopRect(
        assignedX,
        padTop + plotHeight - assignedH,
        barWidth,
        assignedH,
        6,
      );

      // Completed bar (#F5D66F)
      ctx.fillStyle = hoveredIndex === index ? '#ECC548' : '#F5D66F';
      drawRoundedTopRect(
        completedX,
        padTop + plotHeight - completedH,
        barWidth,
        completedH,
        6,
      );

      // X-axis label
      ctx.fillStyle = hoveredIndex === index ? '#292929' : '#666662';
      ctx.font =
        hoveredIndex === index
          ? '600 11px Manrope, Inter, Arial, sans-serif'
          : '500 11px Manrope, Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, centerX, height - 11);
    });
  }, [containerWidth, data, hoveredIndex]);

  const handleMouseMove = (event) => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const padLeft = 36;
    const padRight = 12;
    const plotWidth = Math.max(120, rect.width - padLeft - padRight);
    if (x < padLeft || x > rect.width - padRight) {
      setHoveredIndex(null);
      return;
    }
    const index = Math.floor(((x - padLeft) / plotWidth) * data.length);
    setHoveredIndex(index >= 0 && index < data.length ? index : null);
  };

  const hoveredItem = hoveredIndex !== null ? data[hoveredIndex] : null;

  return (
    <DashboardPanel
      title="Task Performance"
      subtitle={`${totals.completed} of ${totals.assigned} tasks completed (${totals.rate}%)`}
      action={
        <div
          role="group"
          aria-label="Task performance period"
          className="inline-flex items-center rounded-[24px] border border-[#E4E1E0] bg-[#F8F8F6] p-1"
        >
          {[
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onPeriodChange(tab.id)}
                aria-pressed={active}
                className={[
                  'h-[28px] rounded-[8px] px-3 text-[12px] font-medium transition-colors duration-150 cursor-pointer',
                  active
                    ? 'bg-[#292929] text-white'
                    : 'text-[#52524E] hover:text-[#292929]',
                ].join(' ')}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      }
    >
      {/* Legend & Quick Metrics */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#292929]" />
            <span className="text-[12px] font-medium text-[#52524E]">
              Assigned ({totals.assigned})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F5D66F] ring-1 ring-[#292929]/20" />
            <span className="text-[12px] font-medium text-[#52524E]">
              Completed ({totals.completed})
            </span>
          </div>
        </div>

        {hoveredItem && (
          <div className="rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-3 py-0.5 text-[11px] font-medium text-[#292929]">
            {hoveredItem.label}: {hoveredItem.assigned} assigned · {hoveredItem.completed} completed
          </div>
        )}
      </div>

      {/* Native Canvas Chart */}
      <div ref={containerRef} className="relative w-full">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIndex(null)}
          aria-label={`Task performance ${period} bar chart`}
          className="block w-full cursor-crosshair"
        />
      </div>
    </DashboardPanel>
  );
}
