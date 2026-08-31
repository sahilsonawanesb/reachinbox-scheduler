// import { Router } from "express";
// import multer from "multer";
// import { z } from "zod";
// import { parse } from "csv-parse/sync";
// import { prisma } from "@/db/prisma";
// import { enqueueEmailJob } from "@/queue/emailQueue";
// import { requireAuth } from "@/middleware/auth";

// const upload = multer({ storage: multer.memoryStorage() });
// export const campaignsRouter = Router();

// const scheduleSchema = z.object({
//   subject: z.string().min(1),
//   body: z.string().min(1),
//   senderId: z.string().uuid(),
//   startTime: z.string().datetime(),
//   delayMs: z.coerce.number().int().min(0),
//   hourlyLimit: z.coerce.number().int().positive().optional(),
//   recipients: z.array(z.string().email()).min(1),
// });

// function extractEmailsFromCsv(buffer: Buffer): string[] {
//   const text = buffer.toString("utf-8");
//   const emailRegex = /[^\s,;]+@[^\s,;]+\.[^\s,;]+/g;
//   // Works whether the file is a clean single-column CSV or freeform text/CSV
//   // with extra columns - we just harvest anything email-shaped.
//   const matches = text.match(emailRegex) ?? [];
//   return [...new Set(matches.map((m) => m.trim().toLowerCase()))];
// }

// // POST /campaigns/parse-leads - upload CSV/text, return detected email count
// campaignsRouter.post("/parse-leads", requireAuth, upload.single("file"), (req, res) => {
//   if (!req.file) return res.status(400).json({ error: "No file uploaded" });
//   const emails = extractEmailsFromCsv(req.file.buffer);
//   res.json({ count: emails.length, emails });
// });

// // POST /campaigns - schedule a new batch of emails
// campaignsRouter.post("/", requireAuth, async (req, res) => {
//   const parsed = scheduleSchema.safeParse(req.body);
//   if (!parsed.success) {
//     return res.status(400).json({ error: parsed.error.flatten() });
//   }
//   const { subject, body, senderId, startTime, delayMs, hourlyLimit, recipients } = parsed.data;
//   const userId = req.user!.id;

//   const sender = await prisma.sender.findFirst({ where: { id: senderId, userId } });
//   if (!sender) return res.status(404).json({ error: "Sender not found" });

//   const campaign = await prisma.campaign.create({
//     data: {
//       userId,
//       subject,
//       body,
//       startTime: new Date(startTime),
//       delayMs,
//       hourlyLimit: hourlyLimit ?? null,
//     },
//   });

//   // Apply per-sender hourly override for this campaign, if provided
//   if (hourlyLimit) {
//     await prisma.sender.update({ where: { id: senderId }, data: { maxPerHour: hourlyLimit } });
//   }

//   const start = new Date(startTime);
//   const created = [];
//   for (let i = 0; i < recipients.length; i++) {
//     const scheduledFor = new Date(start.getTime() + i * delayMs);
//     const row = await prisma.emailJob.create({
//       data: {
//         campaignId: campaign.id,
//         senderId,
//         toEmail: recipients[i],
//         subject,
//         body,
//         scheduledFor,
//         sequence: i,
//       },
//     });
//     await enqueueEmailJob(
//       {
//         emailJobId: row.id,
//         senderId,
//         toEmail: row.toEmail,
//         subject,
//         body,
//         sequence: i,
//       },
//       scheduledFor
//     );
//     created.push(row);
//   }

//   res.status(201).json({ campaign, scheduledCount: created.length });
// });

// // GET /campaigns/scheduled - all emails not yet sent
// campaignsRouter.get("/scheduled", requireAuth, async (req, res) => {
//   const jobs = await prisma.emailJob.findMany({
//     where: {
//       campaign: { userId: req.user!.id },
//       status: { in: ["PENDING", "QUEUED", "RATE_LIMITED"] },
//     },
//     orderBy: { scheduledFor: "asc" },
//     include: { sender: true },
//   });
//   res.json(jobs);
// });

// // GET /campaigns/sent - all sent/failed emails
// campaignsRouter.get("/sent", requireAuth, async (req, res) => {
//   const jobs = await prisma.emailJob.findMany({
//     where: {
//       campaign: { userId: req.user!.id },
//       status: { in: ["SENT", "FAILED"] },
//     },
//     orderBy: { sentAt: "desc" },
//     include: { sender: true },
//   });
//   res.json(jobs);
// });


import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { parse } from "csv-parse/sync";
import { prisma } from "@/db/prisma";
import { enqueueEmailJob, emailQueue } from "@/queue/emailQueue";
import { requireAuth } from "@/middleware/auth";

const upload = multer({ storage: multer.memoryStorage() });
export const campaignsRouter = Router();

const scheduleSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  senderId: z.string().uuid(),
  startTime: z.string().datetime(),
  delayMs: z.coerce.number().int().min(0),
  hourlyLimit: z.coerce.number().int().positive().optional(),
  recipients: z.array(z.string().email()).min(1),
});

function extractEmailsFromCsv(buffer: Buffer): string[] {
  const text = buffer.toString("utf-8");
  const emailRegex = /[^\s,;]+@[^\s,;]+\.[^\s,;]+/g;
  // Works whether the file is a clean single-column CSV or freeform text/CSV
  // with extra columns - we just harvest anything email-shaped.
  const matches = text.match(emailRegex) ?? [];
  return [...new Set(matches.map((m) => m.trim().toLowerCase()))];
}

// POST /campaigns/parse-leads - upload CSV/text, return detected email count
campaignsRouter.post("/parse-leads", requireAuth, upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const emails = extractEmailsFromCsv(req.file.buffer);
  res.json({ count: emails.length, emails });
});

// POST /campaigns - schedule a new batch of emails
campaignsRouter.post("/", requireAuth, async (req, res) => {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { subject, body, senderId, startTime, delayMs, hourlyLimit, recipients } = parsed.data;
  const userId = req.user!.id;

  const sender = await prisma.sender.findFirst({ where: { id: senderId, userId } });
  if (!sender) return res.status(404).json({ error: "Sender not found" });

  const campaign = await prisma.campaign.create({
    data: {
      userId,
      subject,
      body,
      startTime: new Date(startTime),
      delayMs,
      hourlyLimit: hourlyLimit ?? null,
    },
  });

  // Apply per-sender hourly override for this campaign, if provided
  if (hourlyLimit) {
    await prisma.sender.update({ where: { id: senderId }, data: { maxPerHour: hourlyLimit } });
  }

  const start = new Date(startTime);
  const created = [];
  for (let i = 0; i < recipients.length; i++) {
    const scheduledFor = new Date(start.getTime() + i * delayMs);
    const row = await prisma.emailJob.create({
      data: {
        campaignId: campaign.id,
        senderId,
        toEmail: recipients[i],
        subject,
        body,
        scheduledFor,
        sequence: i,
      },
    });
    await enqueueEmailJob(
      {
        emailJobId: row.id,
        senderId,
        toEmail: row.toEmail,
        subject,
        body,
        sequence: i,
      },
      scheduledFor
    );
    created.push(row);
  }

  res.status(201).json({ campaign, scheduledCount: created.length });
});

// GET /campaigns/scheduled - all emails not yet sent
campaignsRouter.get("/scheduled", requireAuth, async (req, res) => {
  const jobs = await prisma.emailJob.findMany({
    where: {
      campaign: { userId: req.user!.id },
      status: { in: ["PENDING", "QUEUED", "RATE_LIMITED"] },
    },
    orderBy: { scheduledFor: "asc" },
    include: { sender: true },
  });
  res.json(jobs);
});

// GET /campaigns/sent - all sent/failed emails
campaignsRouter.get("/sent", requireAuth, async (req, res) => {
  const jobs = await prisma.emailJob.findMany({
    where: {
      campaign: { userId: req.user!.id },
      status: { in: ["SENT", "FAILED"] },
    },
    orderBy: { sentAt: "desc" },
    include: { sender: true },
  });
  res.json(jobs);
});

// DELETE /campaigns/emails/:id - cancel a not-yet-sent email.
// Only PENDING/QUEUED/RATE_LIMITED rows can be deleted; SENT/FAILED rows are
// kept as an audit trail and this route refuses to touch them.
campaignsRouter.delete("/emails/:id", requireAuth, async (req, res) => {
  const { id } = req.params;

  const job = await prisma.emailJob.findFirst({
    where: { id, campaign: { userId: req.user!.id } },
  });
  if (!job) return res.status(404).json({ error: "Email not found" });

  if (job.status === "SENT" || job.status === "FAILED") {
    return res.status(400).json({ error: "Cannot delete an email that has already been sent" });
  }

  // Remove the BullMQ delayed job first (no-op if it already started processing
  // or doesn't exist), then delete the DB row. Order matters: if job removal
  // fails we don't want an orphaned DB row with no way to cancel it, so we
  // still proceed to delete the row either way and just log a removal failure.
  try {
    const bullJob = await emailQueue.getJob(id);
    if (bullJob) await bullJob.remove();
  } catch (err) {
    console.warn(`Could not remove BullMQ job ${id} (may have already started/finished):`, err);
  }

  await prisma.emailJob.delete({ where: { id } });
  res.json({ ok: true });
});
