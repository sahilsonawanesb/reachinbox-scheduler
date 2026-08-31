"use client";

import toast from "react-hot-toast";
import { useEmailJobs } from "@/lib/useEmailJobs";
import { EmailTable } from "@/components/EmailTable";
import { EmptyState, TableSkeleton, ErrorState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { useRefresh } from "@/lib/refreshContext";

export default function ScheduledEmailsPage() {
  const { jobs, loading, error } = useEmailJobs("/campaigns/scheduled");
  const { bump } = useRefresh();

  async function handleDelete(jobId: string) {
    try {
      await api.del(`/campaigns/emails/${jobId}`);
      toast.success("Scheduled email cancelled");
      bump(); // refetch the table
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to cancel email");
    }
  }

  if (loading) return <TableSkeleton />;
  if (error) return <ErrorState message={error} />;
  if (jobs.length === 0) {
    return (
      <EmptyState
        title="No scheduled emails yet"
        description="Click “Compose New Email” to schedule your first send."
      />
    );
  }

  return (
    <EmailTable jobs={jobs} dateColumn="scheduledFor" dateLabel="Scheduled time" onDelete={handleDelete} />
  );
}
