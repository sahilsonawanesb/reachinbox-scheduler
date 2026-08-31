import axios from "axios";
import { prisma } from "@/db/prisma";

/**
 * Sends a rate-limit-hit notification to the tenant's Slack, if connected.
 * If the user never went through the Slack OAuth flow, this is a silent no-op
 * (per spec: "no crash"). If they connect Slack later, this starts working on
 * the very next call - no redeploy needed, since we look up the webhook fresh
 * from the DB every time rather than caching it at process start.
 */
export async function notifyRateLimitHit(
  userId: string,
  senderEmail: string,
  senderCount: number,
  maxPerHour: number
) {
  const integration = await prisma.slackIntegration.findUnique({ where: { userId } });
  if (!integration) return; // not connected - do nothing

  try {
    await axios.post(integration.webhookUrl, {
      text:
        `:warning: *Rate limit hit* for sender \`${senderEmail}\`\n` +
        `${senderCount}/${maxPerHour} emails sent this hour window. ` +
        `Remaining jobs are being rescheduled into the next hour.`,
    });
  } catch (err) {
    // Don't let a Slack failure break the send pipeline
    console.error("Failed to post Slack notification:", err);
  }
}
