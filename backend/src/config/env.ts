import dotenv from "dotenv";
dotenv.config();

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const env = {
  PORT: parseInt(process.env.PORT ?? "4000", 10),
  DATABASE_URL: req("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/reachinbox"),
  REDIS_URL: req("REDIS_URL", "redis://localhost:6379"),
  ELASTICSEARCH_URL: process.env.ELASTICSEARCH_URL ?? "http://localhost:9200",

  // --- Rate limiting / throughput (all configurable, no hardcoding) ---
  WORKER_CONCURRENCY: parseInt(process.env.WORKER_CONCURRENCY ?? "5", 10),
  MIN_DELAY_MS_BETWEEN_SENDS: parseInt(process.env.MIN_DELAY_MS_BETWEEN_SENDS ?? "2000", 10),
  MAX_EMAILS_PER_HOUR_PER_SENDER: parseInt(
    process.env.MAX_EMAILS_PER_HOUR_PER_SENDER ?? "50",
    10
  ),
  MAX_EMAILS_PER_HOUR_GLOBAL: parseInt(process.env.MAX_EMAILS_PER_HOUR_GLOBAL ?? "200", 10),

  // --- Google OAuth ---
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? "",
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? "",
  GOOGLE_CALLBACK_URL:
    process.env.GOOGLE_CALLBACK_URL ?? "http://localhost:4000/auth/google/callback",

  // --- Slack OAuth ---
  SLACK_CLIENT_ID: process.env.SLACK_CLIENT_ID ?? "",
  SLACK_CLIENT_SECRET: process.env.SLACK_CLIENT_SECRET ?? "",
  SLACK_REDIRECT_URI: process.env.SLACK_REDIRECT_URI ?? "http://localhost:4000/slack/callback",

  JWT_SECRET: req("JWT_SECRET", "dev-secret-change-me"),
  FRONTEND_URL: process.env.FRONTEND_URL ?? "http://localhost:3000",
};
