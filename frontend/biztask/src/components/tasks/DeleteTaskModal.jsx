import { useEffect } from 'react';

/**
 * Confirmation modal before deleting a task.
 */
export default function DeleteTaskModal({ task, onCancel, onConfirm }) {
  useEffect(() => {
    if (!task) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onCancel]);

  if (!task) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm task deletion"
    >
      <div onClick={onCancel} className="fixed inset-0 bg-black/45" />

      <div className="relative z-10 w-full max-w-[420px] rounded-[20px] border border-[#E4E1E0] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#292929]">Delete Task?</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[#52524E]">
          Are you sure you want to delete{' '}
          <strong className="text-[#292929]">{task.id}</strong> ({task.title})? This action cannot be undone.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(task.id)}
            className="h-[36px] rounded-[8px] bg-[#8E2A2A] px-4 text-[12px] font-medium text-white hover:bg-[#742020] cursor-pointer"
          >
            Delete Task
          </button>
        </div>
      </div>
    </div>
  );
}
