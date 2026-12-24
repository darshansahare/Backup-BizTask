import { useMemo, useState } from 'react';
import StatusBadge from '../dashboard/StatusBadge';
import { IconCheckCircle, IconClose, IconEye } from '../icons/NavIcons';
import {
  approveClientWorkRequest,
  rejectClientWorkRequest,
} from '../../services/clientWorkRequestService';
import { formatDisplayDate, formatTimestampInOrg } from '../../utils/dateTime';
import {
  isPendingWorkRequest,
  normalizeWorkRequestStatus,
  WORK_REQUEST_PENDING_STATUS,
} from '../../utils/workRequestUtils';

export default function ClientWorkRequestsAdminView({
  workRequests = [],
  searchQuery = '',
  apiToken = '',
  onWorkRequestsChange,
  onFeedback,
}) {
  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'Pending' | 'Approved' | 'Rejected'
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [modalState, setModalState] = useState(null); // { type: 'approve' | 'reject', request }
  const [reviewNote, setReviewNote] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const normalizedList = useMemo(
    () => workRequests.map((r) => ({ ...r, status: normalizeWorkRequestStatus(r.status) })),
    [workRequests],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedList.filter((req) => {
      if (statusTab !== 'all' && req.status !== statusTab) return false;
      if (q) {
        const hay = `${req.id} ${req.clientName} ${req.title} ${req.projectName} ${req.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [normalizedList, statusTab, searchQuery]);

  const counts = useMemo(
    () => ({
      all: normalizedList.length,
      pending: normalizedList.filter((r) => isPendingWorkRequest(r)).length,
      Approved: normalizedList.filter((r) => r.status === 'Approved').length,
      Rejected: normalizedList.filter((r) => r.status === 'Rejected').length,
    }),
    [normalizedList],
  );

  const openModal = (type, request) => {
    setReviewNote('');
    setModalError('');
    setModalState({ type, request });
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!modalState?.request || !apiToken) return;
    if (modalState.type === 'reject' && !reviewNote.trim()) {
      setModalError('A rejection reason is required.');
      return;
    }

    setSubmitting(true);
    setModalError('');
    try {
      const updated =
        modalState.type === 'approve'
          ? await approveClientWorkRequest(apiToken, modalState.request.id, reviewNote.trim())
          : await rejectClientWorkRequest(apiToken, modalState.request.id, reviewNote.trim());

      onWorkRequestsChange?.((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      if (selectedRequest?.id === updated.id) {
        setSelectedRequest(updated);
      }
      onFeedback?.({
        tone: modalState.type === 'approve' ? 'success' : 'warning',
        message: `Work request "${updated.title}" marked ${updated.status}.`,
      });
      setModalState(null);
    } catch (err) {
      setModalError(err.message || 'Failed to update work request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: WORK_REQUEST_PENDING_STATUS, label: `Pending Approval (${counts.pending})` },
          { id: 'Approved', label: `Approved (${counts.Approved})` },
          { id: 'Rejected', label: `Rejected (${counts.Rejected})` },
        ].map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setStatusTab(pill.id)}
            className={[
              'h-[32px] rounded-[24px] px-3.5 text-[12px] font-medium cursor-pointer transition-colors',
              statusTab === pill.id
                ? 'bg-[#292929] text-[#F5D66F]'
                : 'border border-[#E4E1E0] bg-white text-[#52524E] hover:text-[#292929]',
            ].join(' ')}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Requests table */}
      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-[#E4E1E0] bg-white px-6 py-12 text-center">
          <p className="text-[14px] font-semibold text-[#292929]">No client work requests found</p>
          <p className="mt-1 text-[12px] text-[#666662]">
            Submitted client work requests from the Client Portal will appear here for review.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[20px] border border-[#E4E1E0] bg-white">
          <table className="w-full min-w-[760px] text-left text-[12px]">
            <thead className="border-b border-[#E4E1E0] bg-[#F8F8F6] text-[11px] font-semibold uppercase tracking-wide text-[#666662]">
              <tr>
                <th className="px-4 py-3">Request</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Priority & Deadline</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E1E0]/70">
              {filtered.map((req) => (
                <tr key={req.id} className="hover:bg-[#F8F8F6]/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#292929]">{req.title}</p>
                    <p className="text-[11px] text-[#666662]">
                      {req.id} · {req.projectName || 'General Retainer'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#292929]">{req.clientName || req.clientId}</p>
                    {req.clientEmail && (
                      <p className="text-[11px] text-[#666662]">{req.clientEmail}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge label={req.priority || 'Medium'} />
                      <span className="text-[#52524E]">
                        {formatDisplayDate(req.requestedDeadline)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#52524E]">
                    {req.submittedDate
                      ? formatDisplayDate(req.submittedDate)
                      : formatTimestampInOrg(req.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={req.status}
                      variant={isPendingWorkRequest(req) ? 'Pending Internal Review' : req.status}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedRequest(req)}
                        className="inline-flex h-[30px] items-center gap-1 rounded-[20px] border border-[#E4E1E0] bg-white px-2.5 text-[11px] font-medium text-[#292929] hover:bg-[#F8F8F6] cursor-pointer"
                      >
                        <IconEye className="w-[13px] h-[13px]" />
                        <span>View</span>
                      </button>
                      {isPendingWorkRequest(req) && (
                        <>
                          <button
                            type="button"
                            onClick={() => openModal('approve', req)}
                            className="inline-flex h-[30px] items-center gap-1 rounded-[20px] bg-[#1F4A2E] px-2.5 text-[11px] font-medium text-white hover:bg-[#173822] cursor-pointer"
                          >
                            <IconCheckCircle className="w-[13px] h-[13px]" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openModal('reject', req)}
                            className="inline-flex h-[30px] items-center gap-1 rounded-[20px] border border-[#E9C1C1] bg-[#FBE4E4]/70 px-2.5 text-[11px] font-medium text-[#8E2A2A] hover:bg-[#FBE4E4] cursor-pointer"
                          >
                            <IconClose className="w-[13px] h-[13px]" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Details modal */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Work request details"
        >
          <div
            onClick={() => setSelectedRequest(null)}
            className="fixed inset-0 bg-[#292929]/35"
          />
          <div className="relative z-10 w-full max-w-[540px] rounded-[20px] border border-[#E4E1E0] bg-white p-5 space-y-4 shadow-lg">
            <div className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] pb-3">
              <div>
                <p className="text-[11px] font-semibold text-[#666662]">{selectedRequest.id}</p>
                <h3 className="text-[16px] font-semibold text-[#292929]">
                  {selectedRequest.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] cursor-pointer"
              >
                <IconClose className="w-[14px] h-[14px]" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div>
                <span className="text-[#666662] block">Client</span>
                <strong className="text-[#292929]">{selectedRequest.clientName}</strong>
              </div>
              <div>
                <span className="text-[#666662] block">Status</span>
                <StatusBadge
                  label={selectedRequest.status}
                  variant={
                    selectedRequest.status === 'Pending'
                      ? 'Pending Internal Review'
                      : selectedRequest.status
                  }
                />
              </div>
              <div>
                <span className="text-[#666662] block">Project</span>
                <span className="text-[#292929]">
                  {selectedRequest.projectName || 'General Retainer'}
                </span>
              </div>
              <div>
                <span className="text-[#666662] block">Requested Deadline</span>
                <span className="text-[#292929]">
                  {formatDisplayDate(selectedRequest.requestedDeadline)}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E1E0] bg-[#F8F8F6] p-3 text-[12px] text-[#292929]">
              <p className="text-[11px] font-semibold text-[#666662] mb-1">Description</p>
              <p className="whitespace-pre-wrap">{selectedRequest.description}</p>
            </div>

            {selectedRequest.reviewNote && (
              <div className="rounded-[12px] border border-[#E4E1E0] bg-white p-3 text-[12px]">
                <p className="text-[11px] font-semibold text-[#666662] mb-1">
                  Review Feedback {selectedRequest.reviewedByName ? `(${selectedRequest.reviewedByName})` : ''}
                </p>
                <p className="text-[#292929]">{selectedRequest.reviewNote}</p>
              </div>
            )}

            {isPendingWorkRequest(selectedRequest) && (
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E1E0]">
                <button
                  type="button"
                  onClick={() => openModal('reject', selectedRequest)}
                  className="h-[36px] rounded-[24px] border border-[#E9C1C1] bg-[#FBE4E4]/70 px-4 text-[12px] font-medium text-[#8E2A2A] cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => openModal('approve', selectedRequest)}
                  className="h-[36px] rounded-[24px] bg-[#1F4A2E] px-4 text-[12px] font-medium text-white cursor-pointer"
                >
                  Approve
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Approve / Reject confirmation dialog */}
      {modalState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={modalState.type === 'approve' ? 'Approve work request' : 'Reject work request'}
        >
          <div onClick={() => !submitting && setModalState(null)} className="fixed inset-0 bg-[#292929]/40" />
          <form
            onSubmit={handleConfirm}
            className="relative z-10 w-full max-w-[440px] rounded-[20px] border border-[#E4E1E0] bg-white p-5 space-y-4 shadow-lg"
          >
            <h3 className="text-[16px] font-semibold text-[#292929]">
              {modalState.type === 'approve' ? 'Approve Work Request' : 'Reject Work Request'}
            </h3>
            <p className="text-[12px] text-[#52524E]">
              {modalState.type === 'approve'
                ? `Confirm approval of "${modalState.request.title}" from ${modalState.request.clientName}.`
                : `Provide a clear reason for rejecting "${modalState.request.title}" from ${modalState.request.clientName}.`}
            </p>

            <div>
              <label htmlFor="wr-review-note" className="block text-[12px] font-medium text-[#292929] mb-1">
                {modalState.type === 'approve' ? 'Approval Note (Optional)' : 'Rejection Reason *'}
              </label>
              <textarea
                id="wr-review-note"
                rows={3}
                value={reviewNote}
                onChange={(e) => {
                  setReviewNote(e.target.value);
                  setModalError('');
                }}
                placeholder={
                  modalState.type === 'approve'
                    ? 'Optional guidance or timeline note for the client...'
                    : 'Explain why this request cannot be approved...'
                }
                className="w-full rounded-[12px] border border-[#E4E1E0] px-3 py-2 text-[12px] text-[#292929] focus:border-[#292929] focus:outline-none"
              />
              {modalError && <p className="mt-1 text-[11px] text-[#8E2A2A]">{modalError}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalState(null)}
                className="h-[36px] rounded-[24px] border border-[#E4E1E0] px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={[
                  'h-[36px] rounded-[24px] px-4 text-[12px] font-medium text-white cursor-pointer disabled:opacity-60',
                  modalState.type === 'approve' ? 'bg-[#1F4A2E]' : 'bg-[#8E2A2A]',
                ].join(' ')}
              >
                {submitting
                  ? 'Saving...'
                  : modalState.type === 'approve'
                    ? 'Confirm Approve'
                    : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
