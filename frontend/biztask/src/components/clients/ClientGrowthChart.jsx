import { useEffect, useRef, useState } from 'react';
import { IconClose } from '../icons/NavIcons';

/**
 * Compact native HTML Canvas before-and-after comparison chart for the Client Growth tab.
 */
export default function ClientGrowthChart({
  title,
  rangeLabel,
  series,
  onClose,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(480);
  const [hoveredIndex, setHoveredIndex] = useState(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const update = () => setContainerWidth(Math.max(220, Math.floor(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !series?.length) return;

    const height = 160;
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

    const rawMax = Math.max(...series.flatMap((d) => [d.before, d.after]), 10);
    const maxVal = Math.ceil(rawMax * 1.15);
    const padLeft = maxVal >= 10000 ? 50 : maxVal >= 1000 ? 40 : 32;
    const padRight = 10;
    const padTop = 10;
    const padBottom = 24;
    const plotWidth = Math.max(100, width - padLeft - padRight);
    const plotHeight = height - padTop - padBottom;
    const gridSteps = 4;

    ctx.font = '500 10px Manrope, Inter, Arial, sans-serif';
    ctx.textBaseline = 'middle';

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
      ctx.fillText(String(val), padLeft - 6, y);
    }

    const groupWidth = plotWidth / series.length;
    const barGap = Math.max(3, Math.min(6, groupWidth * 0.08));
    const barWidth = Math.max(8, Math.min(20, (groupWidth - barGap * 3) / 2));

    const drawRoundedTop = (x, y, w, h, r) => {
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

    series.forEach((item, index) => {
      const centerX = padLeft + groupWidth * index + groupWidth / 2;
      if (hoveredIndex === index) {
        ctx.fillStyle = 'rgba(228, 225, 224, 0.45)';
        ctx.beginPath();
        ctx.roundRect(
          padLeft + groupWidth * index + 4,
          padTop,
          Math.max(10, groupWidth - 8),
          plotHeight,
          8,
        );
        ctx.fill();
      }

      const beforeH = (item.before / maxVal) * plotHeight;
      const afterH = (item.after / maxVal) * plotHeight;

      ctx.fillStyle = '#CBD9E6';
      drawRoundedTop(
        centerX - barWidth - barGap / 2,
        padTop + plotHeight - beforeH,
        barWidth,
        beforeH,
        5,
      );

      ctx.fillStyle = '#292929';
      drawRoundedTop(
        centerX + barGap / 2,
        padTop + plotHeight - afterH,
        barWidth,
        afterH,
        5,
      );

      ctx.fillStyle = hoveredIndex === index ? '#292929' : '#666662';
      ctx.textAlign = 'center';
      ctx.fillText(item.label, centerX, height - 9);
    });
  }, [containerWidth, series, hoveredIndex]);

  const handleMouseMove = (event) => {
    const canvas = canvasRef.current;
    if (!canvas || !series?.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const rawMax = Math.max(...series.flatMap((d) => [d.before, d.after]), 10);
    const maxVal = Math.ceil(rawMax * 1.15);
    const padLeft = maxVal >= 10000 ? 50 : maxVal >= 1000 ? 40 : 32;
    const padRight = 10;
    const plotWidth = Math.max(100, rect.width - padLeft - padRight);
    if (x < padLeft || x > rect.width - padRight) {
      setHoveredIndex(null);
      return;
    }
    const idx = Math.floor(((x - padLeft) / plotWidth) * series.length);
    setHoveredIndex(idx >= 0 && idx < series.length ? idx : null);
  };

  const hoveredItem = hoveredIndex !== null ? series[hoveredIndex] : null;

  return (
    <div className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5">
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E4E1E0]">
        <div>
          <h4 className="text-[13px] font-semibold text-[#292929]">{title}</h4>
          <p className="text-[11px] text-[#666662]">{rangeLabel}</p>
        </div>
        {typeof onClose === 'function' && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close growth graph"
            className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            <IconClose className="w-[14px] h-[14px]" />
          </button>
        )}
      </div>

      <div className="mt-2.5 mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#52524E]">
            <span className="h-2 w-2 rounded-full bg-[#CBD9E6] ring-1 ring-[#292929]/20" />
            Before
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#52524E]">
            <span className="h-2 w-2 rounded-full bg-[#292929]" />
            After
          </span>
        </div>

        {hoveredItem && (
          <span className="rounded-full bg-[#F8F8F6] border border-[#E4E1E0] px-2.5 py-0.5 text-[10px] font-medium text-[#292929]">
            {hoveredItem.label}: {hoveredItem.before} &rarr; {hoveredItem.after}
          </span>
        )}
      </div>

      <div ref={containerRef} className="w-full">
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIndex(null)}
          aria-label={`${title} comparison chart`}
          className="block w-full cursor-crosshair"
        />
      </div>
    </div>
  );
}
