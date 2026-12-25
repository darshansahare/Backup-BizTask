import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { IconCheckCircle, IconClose } from '../icons/NavIcons';

const TONE_STYLES = {
  success: {
    container: 'border-[#BBF7D0] border-l-[#16A34A] bg-[#F0FDF4] text-[#14532D]',
    iconWrap: 'text-[#16A34A]',
    bar: 'bg-[#16A34A]',
    label: 'Success',
  },
  error: {
    container: 'border-[#FECACA] border-l-[#DC2626] bg-[#FEF2F2] text-[#7F1D1D]',
    iconWrap: 'text-[#DC2626]',
    bar: 'bg-[#DC2626]',
    label: 'Error',
  },
  warning: {
    container: 'border-[#FDE68A] border-l-[#D97706] bg-[#FFFBEB] text-[#78350F]',
    iconWrap: 'text-[#D97706]',
    bar: 'bg-[#D97706]',
    label: 'Notice',
  },
  info: {
    container: 'border-[#BFDBFE] border-l-[#2563EB] bg-[#EFF6FF] text-[#1E3A8A]',
    iconWrap: 'text-[#2563EB]',
    bar: 'bg-[#2563EB]',
    label: 'Info',
  },
};

/**
 * Reusable top-right toast notification box with semantic colors, smooth entrance/exit,
 * and automatic 3-second dismissal.
 */
export default function ToastNotification({
  feedback,
  onDismiss,
  autoDismissMs = 3000,
}) {
  const type = feedback?.type || 'success';
  const message = typeof feedback === 'string' ? feedback : feedback?.message;

  useEffect(() => {
    if (!message || !onDismiss || !autoDismissMs) return undefined;
    const timer = window.setTimeout(() => onDismiss(), autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [message, type, onDismiss, autoDismissMs]);

  const tone = TONE_STYLES[type] || TONE_STYLES.success;

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      className="fixed top-5 right-5 z-[80] w-[calc(100vw-2.5rem)] max-w-[440px] pointer-events-none"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key={`${type}:${message}`}
            initial={{ opacity: 0, x: 28, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 28, scale: 0.97 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className={[
              'pointer-events-auto relative overflow-hidden flex items-start gap-3.5 rounded-[14px] border border-l-[5px] px-5 py-4 shadow-[0_14px_36px_rgba(0,0,0,0.16)]',
              tone.container,
            ].join(' ')}
          >
            <span className={['mt-0.5 shrink-0', tone.iconWrap].join(' ')}>
              {type === 'error' ? (
                <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              ) : (
                <IconCheckCircle className="h-[22px] w-[22px]" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold uppercase tracking-wider opacity-85">
                {tone.label}
              </p>
              <p className="mt-1 text-[14px] font-medium leading-snug break-words">
                {message}
              </p>
            </div>

            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss notification"
                className="shrink-0 rounded-[6px] p-1 opacity-70 hover:opacity-100 hover:bg-black/5 transition-opacity cursor-pointer"
              >
                <IconClose className="h-[16px] w-[16px]" />
              </button>
            )}

            {autoDismissMs > 0 && (
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: autoDismissMs / 1000, ease: 'linear' }}
                className={['absolute bottom-0 left-0 right-0 h-[3px] origin-left opacity-70', tone.bar].join(' ')}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
