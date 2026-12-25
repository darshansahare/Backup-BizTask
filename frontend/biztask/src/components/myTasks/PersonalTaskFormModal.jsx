import { useState } from 'react';
import { IconClose } from '../icons/NavIcons';

const getLocalToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const PERSONAL_CATEGORIES = ['General', 'Deep Work', 'Follow-up', 'Learning', 'Admin'];
const PRIORITIES = ['High', 'Medium', 'Low'];

export default function PersonalTaskFormModal({
  isOpen,
  editingTask = null,
  onClose,
  onSave,
  submitting = false,
}) {
  if (!isOpen) return null;

  return (
    <PersonalTaskFormContent
      key={editingTask?.id || 'new-personal-task'}
      editingTask={editingTask}
      onClose={onClose}
      onSave={onSave}
      submitting={submitting}
    />
  );
}

function PersonalTaskFormContent({ editingTask, onClose, onSave, submitting }) {
  const todayStr = getLocalToday();
  const [title, setTitle] = useState(editingTask?.title || '');
  const [description, setDescription] = useState(editingTask?.description || '');
  const [priority, setPriority] = useState(editingTask?.priority || 'Medium');
  const [category, setCategory] = useState(editingTask?.category || 'General');
  const [startDate, setStartDate] = useState(editingTask?.startDate || todayStr);
  const [dueDate, setDueDate] = useState(editingTask?.dueDate || todayStr);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    if (!dueDate) {
      setError('Due date is required.');
      return;
    }
    if ((startDate && startDate < todayStr) || dueDate < todayStr) {
      setError('Task dates cannot be in the past. Choose today or a future date.');
      return;
    }
    if (startDate && dueDate && startDate > dueDate) {
      setError('Due date must be on or after start date.');
      return;
    }
    setError('');
    onSave({
      title: title.trim(),
      description: description.trim(),
      priority,
      category,
      startDate,
      dueDate,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personal-task-modal-title"
    >
      <div className="w-full max-w-lg rounded-[18px] border border-[#E4E1E0] bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E1E0]">
          <div>
            <h3 id="personal-task-modal-title" className="text-[16px] font-semibold text-[#292929]">
              {editingTask ? 'Edit Self-Assigned Task' : 'Add Task'}
            </h3>
            <p className="text-[11px] text-[#666662]">
              Self-assigned task — visible to your Team Lead &amp; organization and can be submitted for review.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-8 w-8 rounded-[6px] grid place-items-center text-[#666662] hover:bg-[#F3F2EF] cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#292929] mb-1">
              Task Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Prepare Q4 sprint notes"
              className="w-full h-[38px] rounded-[10px] border border-[#E4E1E0] px-3 text-[12px] text-[#292929] outline-none focus:border-[#292929]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#292929] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional checklist or notes..."
              className="w-full rounded-[10px] border border-[#E4E1E0] p-3 text-[12px] text-[#292929] outline-none focus:border-[#292929]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#292929] mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-[38px] rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] outline-none focus:border-[#292929]"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#292929] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-[38px] rounded-[10px] border border-[#E4E1E0] bg-white px-3 text-[12px] text-[#292929] outline-none focus:border-[#292929]"
              >
                {PERSONAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#292929] mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                min={todayStr}
                onChange={(e) => {
                  if (e.target.value && e.target.value < getLocalToday()) {
                    setError('Start date cannot be in the past. Choose today or a future date.');
                    return;
                  }
                  setStartDate(e.target.value);
                  setError('');
                }}
                className="w-full h-[38px] rounded-[10px] border border-[#E4E1E0] px-3 text-[12px] text-[#292929] outline-none focus:border-[#292929]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#292929] mb-1">
                Due Date *
              </label>
              <input
                type="date"
                value={dueDate}
                min={startDate && startDate > todayStr ? startDate : todayStr}
                onChange={(e) => {
                  if (e.target.value && e.target.value < getLocalToday()) {
                    setError('Due date cannot be in the past. Choose today or a future date.');
                    return;
                  }
                  setDueDate(e.target.value);
                  setError('');
                }}
                className="w-full h-[38px] rounded-[10px] border border-[#E4E1E0] px-3 text-[12px] text-[#292929] outline-none focus:border-[#292929]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-[11px] font-medium text-[#8E2A2A]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-[36px] rounded-[8px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-[36px] rounded-[8px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
