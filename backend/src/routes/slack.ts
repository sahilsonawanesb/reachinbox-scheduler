import { Router } from "express";
import axios from "axios";
import { env } from "@/config/env";
import { prisma } from "@/db/prisma";
import { requireAuth } from "@/middleware/auth";

export const slackRouter = Router();

// GET /slack/connect - kick off real OAuth authorize flow
slackRouter.get("/connect", requireAuth, (req, res) => {
  const state = req.user!.id; // pass userId through state to link callback -> tenant
  const params = new URLSearchParams({
    client_id: env.SLACK_CLIENT_ID,
    scope: "incoming-webhook",
    redirect_uri: env.SLACK_REDIRECT_URI,
    state,
  });
  res.redirect(`https://slack.com/oauth/v2/authorize?${params.toString()}`);
});

// GET /slack/callback - exchange code for a webhook, store per-user
slackRouter.get("/callback", async (req, res) => {
  const { code, state } = req.query as { code: string; state: string };
  try {
    const { data } = await axios.post(
      "https://slack.com/api/oauth.v2.access",
      new URLSearchParams({
        client_id: env.SLACK_CLIENT_ID,
        client_secret: env.SLACK_CLIENT_SECRET,
        code,
        redirect_uri: env.SLACK_REDIRECT_URI,
      })
    );

    if (!data.ok) throw new Error(data.error);

    await prisma.slackIntegration.upsert({
      where: { userId: state },
      update: {
        teamName: data.team.name,
        webhookUrl: data.incoming_webhook.url,
        accessToken: data.access_token,
      },
      create: {
        userId: state,
        teamName: data.team.name,
        webhookUrl: data.incoming_webhook.url,
        accessToken: data.access_token,
      },
    });

    res.redirect(`${env.FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err) {
    console.error("Slack OAuth failed:", err);
    res.redirect(`${env.FRONTEND_URL}/dashboard?slack=error`);
  }
});

slackRouter.get("/status", requireAuth, async (req, res) => {
  const integration = await prisma.slackIntegration.findUnique({ where: { userId: req.user!.id } });
  res.json({ connected: !!integration, teamName: integration?.teamName ?? null });
});

slackRouter.post("/disconnect", requireAuth, async (req, res) => {
  await prisma.slackIntegration.deleteMany({ where: { userId: req.user!.id } });
  res.json({ ok: true });
});
