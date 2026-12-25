import { useEffect } from 'react';
import { formatFullDate, formatTime12h } from '../../data/contentCalendarData';

/**
 * Confirmation modal before deleting a scheduled content record.
 */
export default function ContentDeleteModal({ item, onClose, onConfirmDelete }) {
  useEffect(() => {
    if (!item) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Delete content ${item.title}`}
    >
      <div
        className="fixed inset-0 bg-[#292929]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[420px] rounded-[16px] border border-[#E4E1E0] bg-white p-5">
        <h3 className="text-[16px] font-semibold text-[#292929]">Delete Content Record</h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-[#52524E]">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-[#292929]">{item.title}</span> ({item.platform},{' '}
          {formatFullDate(item.publishDate)} at {formatTime12h(item.publishTime)})? This action
          removes it from the shared calendar.
        </p>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Keep Content
          </button>
          <button
            type="button"
            onClick={() => onConfirmDelete(item)}
            className="h-[36px] rounded-[8px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742121] cursor-pointer"
          >
            Confirm Delete
          </button>
        </div>
      </div>
    </div>
  );
}
