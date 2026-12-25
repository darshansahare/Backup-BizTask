import { formatAttendanceDate } from '../../data/attendanceData';
import StatusBadge from '../dashboard/StatusBadge';
import { IconEye } from '../icons/NavIcons';

/**
 * Client Feedback table & mobile cards displaying client review outcomes
 * (Approved, Changes Requested, Rejected) without fabricated rating systems.
 */
export default function ClientFeedbackView({ feedbackItems, onSelectFeedback }) {
  if (feedbackItems.length === 0) {
    return (
      <div className="rounded-[14px] border border-[#E4E1E0] bg-white px-4 py-10 text-center">
        <p className="text-[14px] font-semibold text-[#292929]">No client feedback records</p>
        <p className="mt-1 text-[12px] text-[#666662]">
          Adjust your client, status, or search filter to view feedback history.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block rounded-[14px] border border-[#E4E1E0] bg-white overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E1E0] bg-[#F8F8F6]/70">
              <th className="py-3 px-4 text-[11px] font-medium text-[#6E6E6B]">Client & Project</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Task / Deliverable</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Assigned Team</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Feedback Date</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Outcome</th>
              <th className="py-3 px-3 text-[11px] font-medium text-[#6E6E6B]">Summary</th>
              <th className="py-3 px-4 text-right text-[11px] font-medium text-[#6E6E6B]">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E1E0]/75">
            {feedbackItems.map((fb) => (
              <tr key={fb.id} className="hover:bg-[#F8F8F6]/75 transition-colors">
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => onSelectFeedback(fb)}
                    className="text-left text-[13px] font-semibold text-[#292929] hover:underline cursor-pointer"
                  >
                    {fb.clientName}
                  </button>
                  <p className="text-[11px] text-[#666662]">{fb.projectName}</p>
                </td>
                <td className="py-3 px-3 text-[12px] text-[#292929]">
                  <p className="font-medium">{fb.taskId}</p>
                  <p className="text-[11px] text-[#666662]">{fb.deliverableName}</p>
                </td>
                <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                  {fb.assignedTeam}
                </td>
                <td className="py-3 px-3 text-[12px] text-[#52524E] whitespace-nowrap">
                  {formatAttendanceDate(fb.feedbackDate)}
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <StatusBadge label={fb.outcome} />
                </td>
                <td className="py-3 px-3 text-[12px] text-[#52524E] max-w-[240px]">
                  <span className="line-clamp-2">{fb.summary}</span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSelectFeedback(fb)}
                    className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                  >
                    <IconEye className="w-[13px] h-[13px]" />
                    <span>View Feedback</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {feedbackItems.map((fb) => (
          <article
            key={fb.id}
            className="rounded-[14px] border border-[#E4E1E0] bg-white p-3.5 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#292929]">{fb.clientName}</p>
                <p className="text-[11px] text-[#666662]">{fb.projectName}</p>
              </div>
              <StatusBadge label={fb.outcome} />
            </div>

            <p className="text-[12px] text-[#292929] leading-snug">{fb.summary}</p>

            <div className="flex items-center justify-between gap-2 border-t border-[#E4E1E0]/75 pt-2.5 text-[11px] text-[#52524E]">
              <span>
                {fb.taskId} · {fb.assignedTeam}
              </span>
              <button
                type="button"
                onClick={() => onSelectFeedback(fb)}
                className="h-[32px] rounded-[8px] border border-[#E4E1E0] bg-[#F8F8F6] px-3 text-[11px] font-medium text-[#292929] cursor-pointer"
              >
                View
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
