import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  DASHBOARD_VIEWS,
  INITIAL_ACTIVITY,
  INITIAL_PROJECTS,
  TASK_BARS,
} from '../../data/biztaskData';

const SIDE_GROUPS = [
  { heading: 'OVERVIEW', items: ['Dashboard'] },
  { heading: 'WORKSPACE', items: ['Projects', 'Tasks', 'Team Members', 'Clients'] },
  {
    heading: 'MANAGEMENT',
    items: ['Reviews & Deliverables', 'Meetings & Notes', 'Reports & Analytics'],
  },
  { heading: 'SETTINGS', items: ['Settings'] },
];

export default function DashboardPreview() {
  const dashRef = useRef(null);
  const dashboardView = DASHBOARD_VIEWS.Dashboard;

  const { scrollYProgress } = useScroll({
    target: dashRef,
    offset: ['start end', 'center center'],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [6, 0]);
  const dashScale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);
  const dashY = useTransform(scrollYProgress, [0, 1], [28, 0]);

  return (
    <div className="relative bg-[#EFEDE7] pt-8">
      <motion.div
        ref={dashRef}
        id="dashboard-preview"
        className="pointer-events-none relative mx-auto h-[460px] max-w-[1100px] select-none overflow-hidden px-6 md:h-[620px]"
        style={{ perspective: 1400 }}
        aria-hidden="true"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Soft pastel backdrop behind dashboard frame */}
        <div className="pointer-events-none absolute inset-x-10 top-0 h-[340px] rounded-full bg-[radial-gradient(ellipse_at_top,rgba(203,217,230,0.45)_0%,rgba(229,217,233,0.32)_45%,rgba(248,248,246,0)_78%)] blur-2xl" />

        <motion.div
          className="relative z-[1] overflow-hidden rounded-[16px] border border-[#CFCAC4] bg-white text-left text-[13px] ring-1 ring-ink/5 shadow-[0_32px_90px_rgba(41,41,41,0.16),0_8px_24px_rgba(41,41,41,0.06)]"
          style={{
            rotateX,
            scale: dashScale,
            y: dashY,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Window Bar */}
          <div className="flex items-center justify-between border-b border-[#DCD7D1] bg-[#F1EFEA] px-4 py-3">
            <div className="flex items-center gap-1.5">
              <i className="block h-2.5 w-2.5 rounded-full bg-[#E86E56]/75" />
              <i className="block h-2.5 w-2.5 rounded-full bg-[#F5D66F]" />
              <i className="block h-2.5 w-2.5 rounded-full bg-[#566E4B]/70" />
            </div>
            <span className="rounded-md border border-[#E0DCD6] bg-white/80 px-3 py-0.5 text-[11px] font-medium text-muted">
              app.biztask.io/workspace
            </span>
            <span className="w-10" />
          </div>

          {/* Top Navigation */}
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="inline-flex items-center rounded-[6px] bg-black px-2 py-1">
              <img src="/assets/biztask-logo.png" alt="BizTask" className="h-[18px] w-auto object-contain" />
            </span>
            <nav className="hidden gap-5 font-medium text-muted md:flex">
              <span className="text-ink">Dashboard</span>
              <span>Projects</span>
              <span>Tasks</span>
              <span>Team</span>
              <span>Clients</span>
              <span>Reports</span>
            </nav>
            <div className="flex items-center gap-4">
              <span className="inline-flex text-muted">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4" />
                </svg>
              </span>
              <div className="flex items-center gap-2.5 font-semibold text-ink">
                <div className="grid h-7 w-7 place-items-center rounded-full bg-lav text-[11px] font-bold">
                  AR
                </div>
                Alex Rivera
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="grid min-h-[490px] grid-cols-1 md:grid-cols-[200px_1fr]">
            <aside className="hidden border-r border-line bg-[#FCFCFB] px-3 py-5 md:block">
              {SIDE_GROUPS.map((group) => (
                <div key={group.heading}>
                  <h6 className="mx-2.5 mt-3.5 mb-1.5 font-body text-[10px] font-semibold tracking-[0.12em] text-[#9A9A96]">
                    {group.heading}
                  </h6>
                  {group.items.map((item) => (
                    <div
                      key={item}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium ${
                        item === 'Dashboard'
                          ? 'bg-white font-semibold text-ink shadow-[inset_3px_0_0_#F5D66F,0_1px_2px_rgba(0,0,0,0.04)]'
                          : 'text-muted'
                      }`}
                    >
                      <i className="h-3.5 w-3.5 flex-none rounded-[4px] border-[1.5px] border-current opacity-60" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              ))}
            </aside>

            <div className="relative z-[2] bg-[#F8F8F6] p-6">
              <div className="mb-5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <div className="mb-1.5 text-[12px] text-muted">Friday, 18 December 2026</div>
                  <h3 className="font-display text-[24px] font-bold text-ink">
                    {dashboardView.greeting}
                  </h3>
                  <p className="mt-1 text-muted">{dashboardView.subtitle}</p>
                </div>
                <span className="rounded-[10px] bg-ink px-3.5 py-2 text-[12px] font-semibold text-white">
                  + New Task
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {dashboardView.kpis.map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-line bg-white p-3.5">
                    <span className="text-[12px] text-muted">{kpi.label}</span>
                    <b className="my-1 block font-display text-[24px] font-bold text-ink">
                      {kpi.value}
                    </b>
                    <em className="text-[11px] font-semibold not-italic" style={{ color: kpi.color }}>
                      {kpi.delta}
                    </em>
                  </div>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1.6fr_1fr]">
                <div className="rounded-xl border border-line bg-white p-4">
                  <h4 className="mb-3 font-display text-[14px] font-bold text-ink">
                    Project Overview
                  </h4>
                  {INITIAL_PROJECTS.map((proj, idx) => (
                    <div
                      key={proj.name}
                      className={`grid grid-cols-2 items-center gap-2.5 py-2.5 text-[12px] md:grid-cols-[1.4fr_1fr_1.2fr_0.8fr] ${
                        idx !== 0 ? 'border-t border-line' : ''
                      }`}
                    >
                      <b className="font-semibold text-ink">{proj.name}</b>
                      <span className="text-muted">{proj.team}</span>
                      <div className="h-1.5 overflow-hidden rounded-md bg-line">
                        <i
                          className="block h-full rounded-md"
                          style={{ width: `${proj.progress}%`, background: proj.color }}
                        />
                      </div>
                      <span
                        className="justify-self-start rounded-full px-2 py-0.5 text-[11px] font-semibold text-ink"
                        style={{ background: proj.color }}
                      >
                        {proj.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-line bg-white p-4">
                  <h4 className="mb-3 font-display text-[14px] font-bold text-ink">
                    Task Distribution
                  </h4>
                  <div className="flex h-[124px] items-end gap-3.5 pt-4 pb-5">
                    {TASK_BARS.map((bar) => (
                      <div
                        key={bar.label}
                        className="relative flex h-full flex-1 flex-col items-center justify-end"
                      >
                        <div
                          className="w-full rounded-t-md rounded-b-[2px]"
                          style={{ height: `${bar.height}%`, background: bar.color }}
                        />
                        <small className="absolute right-0 -bottom-5 left-0 whitespace-nowrap text-center text-[10px] text-muted">
                          {bar.label}
                        </small>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-span-full rounded-xl border border-line bg-white p-4">
                  <h4 className="mb-3 font-display text-[14px] font-bold text-ink">
                    Recent Activity
                  </h4>
                  {INITIAL_ACTIVITY.map((ev, idx) => (
                    <div
                      key={`${ev.actor}-${ev.action}`}
                      className={`flex gap-3 py-2 text-[12px] text-muted ${
                        idx !== 0 ? 'border-t border-line' : ''
                      }`}
                    >
                      <span
                        className="mt-1.5 h-2 w-2 flex-none rounded-full"
                        style={{ background: ev.color }}
                      />
                      <span>
                        <b className="font-semibold text-ink">{ev.actor}</b> {ev.action}
                      </span>
                      <time className="ml-auto whitespace-nowrap">{ev.time}</time>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Bottom Fade */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-[180px] bg-gradient-to-b from-white/0 via-white/85 to-white" />
      </motion.div>
    </div>
  );
}
