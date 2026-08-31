import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";

import { env } from "@/config/env";
import { authRouter } from "@/routes/auth";
import { slackRouter } from "@/routes/slack";
import { campaignsRouter } from "@/routes/campaigns";
import { sendersRouter } from "@/routes/senders";
import { searchRouter } from "@/routes/search";
import { emailQueue } from "@/queue/emailQueue";
import { reconcilePendingJobs } from "@/workers/reconcile";
import { ensureIndex } from "@/services/searchService";

const app = express();

app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// --- Live BullMQ dashboard for real-time queue visibility ---
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");
createBullBoard({
  queues: [new BullMQAdapter(emailQueue)],
  serverAdapter,
});
app.use("/admin/queues", serverAdapter.getRouter());

app.use("/auth", authRouter);
app.use("/slack", slackRouter);
app.use("/campaigns", campaignsRouter);
app.use("/senders", sendersRouter);
app.use("/search", searchRouter);

app.get("/health", (_req, res) => res.json({ ok: true }));

async function bootstrap() {
  await ensureIndex().catch((e) => console.warn("Elasticsearch not ready yet:", e.message));
  await reconcilePendingJobs(); // <-- restart-safety: re-add any jobs missing from Redis

  app.listen(env.PORT, () => {
    console.log(`API server listening on :${env.PORT}`);
    console.log(`Bull-board dashboard: http://localhost:${env.PORT}/admin/queues`);
  });
}

bootstrap();
