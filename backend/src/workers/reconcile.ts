import { prisma } from "@/db/prisma";
import { emailQueue, enqueueEmailJob } from "@/queue/emailQueue";

/**
 * Run once on process boot (both API server and worker call this, guarded so
 * it's cheap/no-op the second time). Because we use the EmailJob's own id as
 * the deterministic BullMQ jobId, re-adding an already-scheduled job is a
 * safe no-op - BullMQ dedupes by jobId. This guards against the case where
 * Redis data was lost/flushed but Postgres (the source of truth) wasn't:
 * without this, those emails would silently never be scheduled.
 */
export async function reconcilePendingJobs() {
  const pending = await prisma.emailJob.findMany({
    where: { status: { in: ["PENDING", "QUEUED", "RATE_LIMITED"] } },
  });

  let reAdded = 0;
  for (const job of pending) {
    const existing = await emailQueue.getJob(job.id);
    if (existing) continue; // already scheduled in Redis, nothing to do

    await enqueueEmailJob(
      {
        emailJobId: job.id,
        senderId: job.senderId,
        toEmail: job.toEmail,
        subject: job.subject,
        body: job.body,
        sequence: job.sequence,
      },
      job.scheduledFor
    );
    reAdded++;
  }

  if (reAdded > 0) {
    console.log(`Reconciliation: re-added ${reAdded} job(s) missing from BullMQ.`);
  } else {
    console.log("Reconciliation: all pending jobs already present in BullMQ.");
  }
}
