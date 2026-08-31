// import type { EmailJob } from "@/lib/types";
// import { StatusBadge } from "@/components/ui/StatusBadge";

// interface EmailTableProps {
//   jobs: EmailJob[];
//   dateColumn: "scheduledFor" | "sentAt";
//   dateLabel: string;
// }

// export function EmailTable({ jobs, dateColumn, dateLabel }: EmailTableProps) {
//   return (
//     <div className="overflow-hidden rounded-xl border border-gray-200">
//       <table className="w-full text-left text-sm">
//         <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
//           <tr>
//             <th className="px-4 py-3 font-medium">Email</th>
//             <th className="px-4 py-3 font-medium">Subject</th>
//             <th className="px-4 py-3 font-medium">{dateLabel}</th>
//             <th className="px-4 py-3 font-medium">Status</th>
//           </tr>
//         </thead>
//         <tbody className="divide-y divide-gray-100">
//           {jobs.map((job) => {
//             const dateValue = job[dateColumn];
//             return (
//               <tr key={job.id} className="hover:bg-gray-50">
//                 <td className="px-4 py-3 font-medium text-gray-900">{job.toEmail}</td>
//                 <td className="max-w-xs truncate px-4 py-3 text-gray-600">{job.subject}</td>
//                 <td className="px-4 py-3 text-gray-500">
//                   {dateValue ? new Date(dateValue).toLocaleString() : "—"}
//                 </td>
//                 <td className="px-4 py-3">
//                   <StatusBadge status={job.status} />
//                 </td>
//               </tr>
//             );
//           })}
//         </tbody>
//       </table>
//     </div>
//   );
// }


"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { EmailJob } from "@/lib/types";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface EmailTableProps {
  jobs: EmailJob[];
  dateColumn: "scheduledFor" | "sentAt";
  dateLabel: string;
  onDelete?: (jobId: string) => Promise<void>; // omit to hide the delete column entirely (e.g. Sent tab)
}

export function EmailTable({ jobs, dateColumn, dateLabel, onDelete }: EmailTableProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleDelete(job: EmailJob) {
    if (!onDelete) return;
    const confirmed = window.confirm(`Cancel the scheduled email to ${job.toEmail}?`);
    if (!confirmed) return;
    setDeletingId(job.id);
    try {
      await onDelete(job.id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-3 font-medium">Email</th>
            <th className="px-4 py-3 font-medium">Subject</th>
            <th className="px-4 py-3 font-medium">{dateLabel}</th>
            <th className="px-4 py-3 font-medium">Status</th>
            {onDelete && <th className="px-4 py-3 font-medium" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {jobs.map((job) => {
            const dateValue = job[dateColumn];
            return (
              <tr key={job.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{job.toEmail}</td>
                <td className="max-w-xs truncate px-4 py-3 text-gray-600">{job.subject}</td>
                <td className="px-4 py-3 text-gray-500">
                  {dateValue ? new Date(dateValue).toLocaleString() : "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={job.status} />
                </td>
                {onDelete && (
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(job)}
                      disabled={deletingId === job.id}
                      title="Cancel this scheduled email"
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
