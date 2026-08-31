import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireAuth } from "@/middleware/auth";

export const sendersRouter = Router();

const senderSchema = z.object({
  fromEmail: z.string().email(),
  smtpUser: z.string().min(1),
  smtpPass: z.string().min(1),
  smtpHost: z.string().default("smtp.ethereal.email"),
  smtpPort: z.coerce.number().default(587),
  maxPerHour: z.coerce.number().int().positive().optional(),
});

sendersRouter.get("/", requireAuth, async (req, res) => {
  const senders = await prisma.sender.findMany({ where: { userId: req.user!.id } });
  res.json(senders);
});

sendersRouter.post("/", requireAuth, async (req, res) => {
  const parsed = senderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const sender = await prisma.sender.create({
    data: { ...parsed.data, userId: req.user!.id },
  });
  res.status(201).json(sender);
});
