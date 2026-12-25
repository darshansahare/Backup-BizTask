import { useState } from 'react';
import { motion, useScroll, useMotionValueEvent } from 'framer-motion';
import { NAV_LINKS } from '../../data/biztaskData';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';

export default function Navbar({ onNavigate, onLoginClick }) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolled(latest > 20);
  });

  return (
    <header className="relative z-40 bg-[#F4F2ED]">
      <div className="mx-auto flex h-[70px] max-w-[1200px] items-center justify-between px-6 md:h-[84px]">
        <a
          href="#top"
          className="flex flex-none items-center"
          onClick={(e) => onNavigate(e, '#top')}
          aria-label="BizTask home"
        >
          <span className="inline-flex items-center rounded-[10px] bg-black px-3 py-1.5">
            <img
              src="/assets/biztask-logo.png"
              alt="BizTask"
              className="block h-[28px] w-auto object-contain md:h-[32px]"
            />
          </span>
        </a>

        <motion.a
          className="inline-flex h-[38px] flex-none items-center gap-2 rounded-[12px] bg-ink px-4 text-[13px] font-semibold text-white transition-colors hover:bg-black hover:shadow-[0_8px_24px_rgba(41,41,41,0.18)] md:h-[42px] md:px-5 md:text-[14px]"
          href="/login"
          onClick={(e) => {
            if (onLoginClick) {
              e.preventDefault();
              onLoginClick();
            }
          }}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          Login to BizTask{' '}
          <span aria-hidden="true">
            <FontAwesomeIcon icon={faArrowRight} />
          </span>
        </motion.a>
      </div>

      <motion.nav
        className={`fixed top-[18px] left-1/2 z-50 hidden rounded-full border p-[5px] backdrop-blur-md transition-all duration-300 md:block ${scrolled
          ? 'border-[#E4E1E0]/90 bg-[#F8F8F6]/80 shadow-[0_8px_26px_rgba(41,41,41,0.06)]'
          : 'border-[#E4E1E0]/75 bg-[#F8F8F6]/60 shadow-[0_4px_20px_rgba(41,41,41,0.04)]'
          }`}
        aria-label="Primary navigation"
        initial={{ y: -20, x: '-50%', opacity: 0 }}
        animate={{ y: 0, x: '-50%', opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <ul className="flex list-none items-center justify-center gap-0.5 text-[14px] font-medium text-muted">
          {NAV_LINKS.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                onClick={(e) => onNavigate(e, link.href)}
                className="inline-flex items-center whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/75 hover:text-ink"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </motion.nav>
    </header>
  );
}
