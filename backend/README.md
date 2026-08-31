# ReachInbox Scheduler — Backend

## Setup

```bash
cd backend
cp .env.example .env        # fill in Google/Slack OAuth creds
npm install

# Start infra (from repo root)
docker compose up -d        # postgres, redis, elasticsearch

npx prisma migrate dev --name init
npm run seed:ethereal -- 2  # prints 2 sets of Ethereal SMTP creds
                             # POST them to /senders (see below) to register senders

npm run dev                 # API server on :4000
npm run dev:worker          # BullMQ worker, separate process (in another terminal)
```

Bull-board live dashboard: `http://localhost:4000/admin/queues`

## Registering a sender (Ethereal)

```
POST /senders
{
  "fromEmail": "<from seed:ethereal output>",
  "smtpUser": "<same>",
  "smtpPass": "<from seed:ethereal output>",
  "smtpHost": "smtp.ethereal.email",
  "smtpPort": 587,
  "maxPerHour": 50
}
```

## Architecture

### Scheduling (no cron)
Each recipient in a campaign becomes an `EmailJob` row in Postgres (`status=PENDING`)
and a BullMQ **delayed job** (`delay = scheduledFor - now()`). Redis (via BullMQ)
owns the timer; nothing polls a table on an interval.

### Idempotency
The BullMQ `jobId` is set to the `EmailJob.id` (same UUID as the Postgres row).
BullMQ refuses to add a second job with the same `jobId`, so re-submitting the
same schedule request can't create duplicate sends. The worker additionally
checks `status === 'SENT'` in Postgres before sending, in case a crash happened
between "email actually sent" and "DB row updated."

### Persistence across restarts
Two layers:
1. **Redis persists BullMQ's job data** (delayed jobs survive a server/worker restart
   as long as Redis itself is up — this is BullMQ's normal behavior, no special code needed).
2. **Reconciliation on boot** (`src/workers/reconcile.ts`): on every server start, we
   query Postgres for any `PENDING/QUEUED/RATE_LIMITED` rows and re-add them to
   BullMQ if missing (`emailQueue.getJob(id)` returns null). This covers the edge
   case where Redis data was lost but Postgres (our source of truth) wasn't —
   without it, those jobs would be silently forgotten forever.

### Rate limiting & concurrency
- **Concurrency**: `Worker(..., { concurrency: WORKER_CONCURRENCY })` — configurable, default 5.
- **Min delay between sends**: BullMQ's built-in worker `limiter: { max: 1, duration: MIN_DELAY_MS_BETWEEN_SENDS }`
  — at most one job starts processing per window, cluster-safe by construction
  because BullMQ coordinates this through Redis itself.
- **Per-sender / global hourly cap**: `src/services/rateLimiter.ts` uses a Lua
  script executed via `redis.eval` to atomically `INCR` a `ratelimit:sender:{id}:{hour}`
  and `ratelimit:global:{hour}` key, check both against their configured maxes,
  and roll back the increment if either is exceeded — all in one round trip, so
  concurrent workers can't race past the cap (no "two workers both read count=49" bug).
- **On cap hit**: the job is **not failed or dropped**. It's marked `RATE_LIMITED`
  in Postgres and re-enqueued with a new `delay` targeting the start of the next
  UTC hour window (offset slightly per `sequence` to preserve relative send order).
- All limits are env-configurable: `MAX_EMAILS_PER_HOUR_PER_SENDER`,
  `MAX_EMAILS_PER_HOUR_GLOBAL`, `MIN_DELAY_MS_BETWEEN_SENDS`, `WORKER_CONCURRENCY`.
  A sender's `maxPerHour` column also allows a per-sender override from the DB.

### Slack notifications
Real OAuth (`GET /slack/connect` → Slack authorize → `GET /slack/callback` exchanges
the code for an `incoming_webhook.url`, stored per-user in `SlackIntegration`).
`notifyRateLimitHit` looks the webhook up fresh from Postgres on every rate-limit
event (no in-memory caching), so connecting/disconnecting Slack takes effect
immediately without a redeploy. If no integration exists, it's a silent no-op.

### Search (Elasticsearch)
Every send attempt (success or failure) is indexed into an `emails` index
(`src/services/searchService.ts`) with `toEmail`, `subject`, `body`, `status`.
`GET /search?q=...` does a `multi_match` across those fields. Indexing failures
are logged but never block the send pipeline (best-effort).

### Behavior under load (1000+ emails at once)
Scheduling 1000 emails for "now" creates 1000 delayed BullMQ jobs with delay≈0.
The worker's `limiter` throttles actual processing to one job start per
`MIN_DELAY_MS_BETWEEN_SENDS`, and concurrency caps how many run in parallel —
so jobs queue up in Redis and drain steadily rather than hammering SMTP at once.
Once a sender's hourly cap is hit mid-batch, remaining jobs from that sender
get pushed into the next hour window automatically (see above), so no jobs are
lost — the batch just spreads across multiple hours.

## Features implemented (backend)
- [x] Scheduling via BullMQ delayed jobs (no cron)
- [x] Postgres persistence via Prisma
- [x] Idempotent job IDs (dedupe on re-submit)
- [x] Restart-safe reconciliation
- [x] Configurable worker concurrency
- [x] Configurable min delay between sends (BullMQ limiter)
- [x] Configurable per-sender + global hourly rate limit (Redis, atomic, multi-worker safe)
- [x] Rate-limited jobs rescheduled (not dropped) into next hour window
- [x] Multi-sender support
- [x] Live BullMQ dashboard (bull-board) at `/admin/queues`
- [x] Elasticsearch indexing + search endpoint
- [x] Real Google OAuth login (JWT session cookie)
- [x] Real Slack OAuth + webhook notification on rate-limit hit
- [x] CSV/text lead parsing endpoint

## Assumptions / trade-offs
- Rate-limit hour windows are UTC-aligned wall-clock hours (`YYYY-MM-DDTHH`), not
  rolling 60-minute windows — simpler to reason about and matches "next available
  hour window" language in the spec.
- Ordering preservation after a reschedule is best-effort (offset by `sequence`),
  not a strict guarantee, since multiple rate-limited jobs land in the same next
  window and are then re-throttled by the same min-delay limiter anyway.
- `Sender.smtpPass` is stored in plaintext in this assignment scope; a real
  production system would encrypt it at rest (e.g. via KMS-backed field encryption).
