import IORedis from "ioredis";
import { env } from "@/config/env";

// BullMQ requires maxRetriesPerRequest: null on the connection it manages
export const redisConnection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

// Separate lightweight client for our own rate-limit counters / dedupe checks
export const redis = new IORedis(env.REDIS_URL);
