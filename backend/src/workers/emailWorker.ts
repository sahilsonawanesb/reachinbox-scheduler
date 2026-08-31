// import { Worker, Job } from "bullmq";
// import { redisConnection } from "@/queue/connection";
// import { EMAIL_QUEUE_NAME, EmailJobPayload, enqueueEmailJob } from "@/queue/emailQueue";
// import { prisma } from "@/db/prisma";
// import { env } from "@/config/env";
// import { tryConsumeRateLimit, startOfNextHour } from "@/services/rateLimiter";
// import { sendEmail } from "@/services/emailService";
// import { notifyRateLimitHit } from "@/services/slackService";
// import { indexEmailJob } from "@/services/searchService";

// async function processEmailJob(job: Job<EmailJobPayload>) {
//   const { emailJobId, senderId, toEmail, subject, body } = job.data;

//   // --- Idempotency guard #1: check DB state before doing any work ---
//   // If a previous attempt already marked this SENT (e.g. crash happened after
//   // send but before the BullMQ ack), don't send again.
//   const record = await prisma.emailJob.findUnique({
//     where: { id: emailJobId },
//     include: { sender: true, campaign: true },
//   });
//   if (!record) {
//     console.warn(`EmailJob ${emailJobId} no longer exists in DB, skipping.`);
//     return;
//   }
//   if (record.status === "SENT") {
//     console.log(`EmailJob ${emailJobId} already SENT, skipping duplicate.`);
//     return;
//   }

//   // --- Rate limit check (Redis-backed, atomic, safe across worker instances) ---
//   const senderMax = record.sender.maxPerHour ?? env.MAX_EMAILS_PER_HOUR_PER_SENDER;
//   const rl = await tryConsumeRateLimit(senderId, senderMax);

//   if (!rl.allowed) {
//     // Do NOT fail/drop the job. Reschedule into the next hour window,
//     // preserving order via `sequence` (jobs with lower sequence get delay
//     // offsets so they still fire before later ones within that window).
//     const nextWindowStart = startOfNextHour(new Date());
//     const orderOffsetMs = (record.sequence % 1000) * env.MIN_DELAY_MS_BETWEEN_SENDS;
//     const rescheduledFor = new Date(nextWindowStart.getTime() + orderOffsetMs);

//     await prisma.emailJob.update({
//       where: { id: emailJobId },
//       data: { status: "RATE_LIMITED", scheduledFor: rescheduledFor },
//     });

//     await enqueueEmailJob(job.data, rescheduledFor);
//     await notifyRateLimitHit(record.campaign.userId, record.sender.fromEmail, rl.senderCount, senderMax);

//     console.log(
//       `Rate limit hit for sender ${senderId} (${rl.senderCount}/${senderMax}). ` +
//         `Rescheduled EmailJob ${emailJobId} to ${rescheduledFor.toISOString()}`
//     );
//     return; // important: this BullMQ job completes "successfully" - the real
//             // work now lives in the freshly-enqueued job, so we don't want
//             // BullMQ retry/backoff logic treating this as a failure.
//   }

//   // --- Mark QUEUED -> actually sending ---
//   try {
//     const result = await sendEmail(
//       {
//         id: record.sender.id,
//         smtpHost: record.sender.smtpHost,
//         smtpPort: record.sender.smtpPort,
//         smtpUser: record.sender.smtpUser,
//         smtpPass: record.sender.smtpPass,
//         fromEmail: record.sender.fromEmail,
//       },
//       toEmail,
//       subject,
//       body
//     );

//     await prisma.emailJob.update({
//       where: { id: emailJobId },
//       data: {
//         status: "SENT",
//         sentAt: new Date(),
//         messageId: result.messageId,
//         attempts: { increment: 1 },
//       },
//     });

//     await indexEmailJob({ ...record, status: "SENT", sentAt: new Date() });
//     console.log(`Sent ${emailJobId} to ${toEmail}. Preview: ${result.previewUrl}`);
//   } catch (err: any) {
//     await prisma.emailJob.update({
//       where: { id: emailJobId },
//       data: { status: "FAILED", lastError: String(err?.message ?? err), attempts: { increment: 1 } },
//     });
//     await indexEmailJob({ ...record, status: "FAILED" });
//     throw err; // let BullMQ's attempts/backoff handle retry
//   }
// }

// export const emailWorker = new Worker<EmailJobPayload>(EMAIL_QUEUE_NAME, processEmailJob, {
//   connection: redisConnection,
//   concurrency: env.WORKER_CONCURRENCY,
//   // Enforces the minimum delay between sends globally across this worker's
//   // concurrency slots: at most 1 job START per MIN_DELAY_MS_BETWEEN_SENDS.
//   limiter: {
//     max: 1,
//     duration: env.MIN_DELAY_MS_BETWEEN_SENDS,
//   },
// });

// emailWorker.on("failed", (job, err) => {
//   console.error(`Job ${job?.id} failed:`, err.message);
// });

// console.log(
//   `Email worker started. concurrency=${env.WORKER_CONCURRENCY}, ` +
//     `minDelayMs=${env.MIN_DELAY_MS_BETWEEN_SENDS}, ` +
//     `perSenderHourlyCap default=${env.MAX_EMAILS_PER_HOUR_PER_SENDER}`
// );


  import { Worker, Job, DelayedError } from "bullmq";
  import { redisConnection } from "@/queue/connection";
  import { EMAIL_QUEUE_NAME, EmailJobPayload } from "@/queue/emailQueue";
  import { prisma } from "@/db/prisma";
  import { env } from "@/config/env";
  import { tryConsumeRateLimit, startOfNextHour } from "@/services/rateLimiter";
  import { sendEmail } from "@/services/emailService";
  import { notifyRateLimitHit } from "@/services/slackService";
  import { indexEmailJob } from "@/services/searchService";

  async function processEmailJob(job: Job<EmailJobPayload>, token?: string) {
    const { emailJobId, senderId, toEmail, subject, body } = job.data;

    // --- Idempotency guard: check DB state before doing any work ---
    // BullMQ's own per-job Redis lock already prevents two worker processes
    // from concurrently processing the same job under normal operation - that's
    // the standard mechanism for this, so we lean on it rather than reinventing
    // a DB-level claim (which has its own sharp edge: a crashed worker's
    // in-flight row would need careful un-claiming logic to remain reclaimable
    // by BullMQ's stalled-job recovery). This check instead guards the
    // "already fully completed" case - e.g. a crash between "email actually
    // sent" and "DB row updated to SENT" that led to a stalled-job retry.
    const record = await prisma.emailJob.findUnique({
      where: { id: emailJobId },
      include: { sender: true, campaign: true },
    });
    if (!record) {
      console.warn(`EmailJob ${emailJobId} no longer exists in DB, skipping.`);
      return;
    }
    if (record.status === "SENT") {
      console.log(`EmailJob ${emailJobId} already SENT, skipping duplicate.`);
      return;
    }

    // --- Rate limit check (Redis-backed, atomic, safe across worker instances) ---
    const senderMax = record.sender.maxPerHour ?? env.MAX_EMAILS_PER_HOUR_PER_SENDER;
    const rl = await tryConsumeRateLimit(senderId, senderMax);

    if (!rl.allowed) {
      // Do NOT fail/drop the job, and do NOT try to add a brand-new BullMQ job
      // under the same id (that silently no-ops since this job is currently
      // active). Instead, move THIS job back to delayed - the officially
      // supported BullMQ pattern for a processor to reschedule itself.
      const nextWindowStart = startOfNextHour(new Date());
      const orderOffsetMs = (record.sequence % 1000) * env.MIN_DELAY_MS_BETWEEN_SENDS;
      const rescheduledFor = new Date(nextWindowStart.getTime() + orderOffsetMs);

      // Release our claim back to RATE_LIMITED (not QUEUED) so reconciliation
      // and the dashboard both reflect the real state, and so this row is
      // eligible to be claimed again when the delayed job re-fires.
      await prisma.emailJob.update({
        where: { id: emailJobId },
        data: { status: "RATE_LIMITED", scheduledFor: rescheduledFor },
      });

      await notifyRateLimitHit(record.campaign.userId, record.sender.fromEmail, rl.senderCount, senderMax);

      console.log(
        `Rate limit hit for sender ${senderId} (${rl.senderCount}/${senderMax}). ` +
          `Re-delaying EmailJob ${emailJobId} to ${rescheduledFor.toISOString()}`
      );

      await job.moveToDelayed(rescheduledFor.getTime(), token);
      // Per BullMQ's contract: after calling moveToDelayed, the processor MUST
      // throw a DelayedError so the worker knows not to mark this completed/failed.
      throw new DelayedError();
    }

    // --- Actually send ---
    try {
      const result = await sendEmail(
        {
          id: record.sender.id,
          smtpHost: record.sender.smtpHost,
          smtpPort: record.sender.smtpPort,
          smtpUser: record.sender.smtpUser,
          smtpPass: record.sender.smtpPass,
          fromEmail: record.sender.fromEmail,
        },
        toEmail,
        subject,
        body
      );

      await prisma.emailJob.update({
        where: { id: emailJobId },
        data: {
          status: "SENT",
          sentAt: new Date(),
          messageId: result.messageId,
          attempts: { increment: 1 },
        },
      });

      await indexEmailJob({ ...record, status: "SENT", sentAt: new Date() });
      console.log(`Sent ${emailJobId} to ${toEmail}. Preview: ${result.previewUrl}`);
    } catch (err: any) {
      await prisma.emailJob.update({
        where: { id: emailJobId },
        data: { status: "FAILED", lastError: String(err?.message ?? err), attempts: { increment: 1 } },
      });
      await indexEmailJob({ ...record, status: "FAILED" });
      throw err; // let BullMQ's attempts/backoff handle retry
    }
  }

  export const emailWorker = new Worker<EmailJobPayload>(EMAIL_QUEUE_NAME, processEmailJob, {
    connection: redisConnection,
    concurrency: env.WORKER_CONCURRENCY,
    // Enforces the minimum delay between sends globally across this worker's
    // concurrency slots: at most 1 job START per MIN_DELAY_MS_BETWEEN_SENDS.
    limiter: {
      max: 1,
      duration: env.MIN_DELAY_MS_BETWEEN_SENDS,
    },
  });

  emailWorker.on("failed", (job, err) => {
    // DelayedError is expected/normal for rate-limited reschedules, not a real failure.
    if (err instanceof DelayedError) return;
    console.error(`Job ${job?.id} failed:`, err.message);
  });

  console.log(
    `Email worker started. concurrency=${env.WORKER_CONCURRENCY}, ` +
      `minDelayMs=${env.MIN_DELAY_MS_BETWEEN_SENDS}, ` +
      `perSenderHourlyCap default=${env.MAX_EMAILS_PER_HOUR_PER_SENDER}`
  );


