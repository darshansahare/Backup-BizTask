import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { FOOTER_COLUMNS } from '../../data/biztaskData';

export default function Footer({ onNavigate }) {
  const footerRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ['start end', 'end end'],
  });

  const watermarkY = useTransform(scrollYProgress, [0, 1], [48, 0]);
  const watermarkOpacity = useTransform(scrollYProgress, [0, 0.65, 1], [0.25, 0.75, 1]);

  return (
    <footer ref={footerRef} className="overflow-hidden border-t border-line bg-white pt-12">
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <div className="inline-flex items-center rounded-[10px] bg-black px-3.5 py-2">
              <img src="/assets/biztask-logo.png" alt="BizTask" className="h-9 w-auto object-contain" />
            </div>
            <p className="mt-3.5 max-w-[340px] text-[14.5px] text-muted">
              Bringing people, projects and progress together. One connected workspace to help teams
              collaborate, stay organized and deliver better work.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-7 sm:grid-cols-4">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading}>
                <h5 className="mb-3.5 font-body text-[12px] font-semibold tracking-[0.12em] text-ink uppercase">
                  {col.heading}
                </h5>
                <ul className="grid list-none gap-2.5 text-[14.5px] text-muted">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        onClick={(e) => onNavigate(e, link.href)}
                        className="transition-colors hover:text-ink hover:underline hover:underline-offset-4"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-9 flex flex-wrap justify-between gap-3 border-t border-line py-[18px] text-[13px] text-muted">
          <span>© 2026 BizTask. All rights reserved.</span>
          <nav className="flex gap-6">
            <a href="#faq" onClick={(e) => onNavigate(e, '#faq')} className="hover:text-ink">
              Privacy Policy
            </a>
            <a href="#faq" onClick={(e) => onNavigate(e, '#faq')} className="hover:text-ink">
              Terms of Service
            </a>
            <a href="#faq" onClick={(e) => onNavigate(e, '#faq')} className="hover:text-ink">
              Cookie Settings
            </a>
          </nav>
        </div>

        <motion.div
          className="mt-[18px] select-none overflow-hidden whitespace-nowrap bg-gradient-to-b from-ink/[0.28] via-ink/[0.14] to-transparent bg-clip-text pt-[0.06em] text-center font-display text-[clamp(60px,19vw,250px)] font-medium leading-[0.86] tracking-[-0.03em] text-transparent"
          aria-hidden="true"
          style={{ y: watermarkY, opacity: watermarkOpacity }}
        >
          BIZTASK
        </motion.div>
      </div>
    </footer>
  );
}
