import { Queue } from "bullmq";
import { redisConnection } from "@/queue/connection";
import { env } from "@/config/env";

export const EMAIL_QUEUE_NAME = "email-send-queue";

// Note: the min-delay-between-sends limiter (`limiter: { max, duration }`) is
// configured on the Worker (see workers/emailWorker.ts), not the Queue - BullMQ
// enforces rate limiting at the consumer side. Per-sender hourly caps are a
// separate layer enforced inside the worker via Redis counters
// (see services/rateLimiter.ts).
export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: { age: 3600 * 24 }, // keep 24h of history for dashboard/debug
    removeOnFail: false, // keep failures visible for the bull-board dashboard
    attempts: 5,
    backoff: { type: "exponential", delay: 5000 },
  },
});

export interface EmailJobPayload {
  emailJobId: string; // == EmailJob.id in Postgres, also used as the deterministic BullMQ jobId
  senderId: string;
  toEmail: string;
  subject: string;
  body: string;
  sequence: number;
}

/**
 * Adds (or re-adds, for rate-limit rescheduling) a delayed job.
 * Using `emailJobId` as the BullMQ jobId is what gives us idempotency:
 * BullMQ will silently no-op if a job with this id already exists,
 * so double-submission from the API (e.g. retried request) can't duplicate work.
 */
export async function enqueueEmailJob(payload: EmailJobPayload, sendAt: Date) {
  const delay = Math.max(0, sendAt.getTime() - Date.now());
  return emailQueue.add("send-email", payload, {
    jobId: payload.emailJobId,
    delay,
  });
}
