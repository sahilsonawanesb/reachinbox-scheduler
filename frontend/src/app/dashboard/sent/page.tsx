"use client";

import { useEmailJobs } from "@/lib/useEmailJobs";
import { EmailTable } from "@/components/EmailTable";
import { EmptyState, TableSkeleton, ErrorState } from "@/components/ui/States";

export default function SentEmailsPage() {
  const { jobs, loading, error } = useEmailJobs("/campaigns/sent");

  if (loading) return <TableSkeleton />;
  if (error) return <ErrorState message={error} />;
  if (jobs.length === 0) {
    return <EmptyState title="No sent emails yet" description="Once scheduled emails go out, they'll show up here." />;
  }

  return <EmailTable jobs={jobs} dateColumn="sentAt" dateLabel="Sent time" />;
}
