import { createClient, type RedisClientType } from "redis";

declare global {
  // eslint-disable-next-line no-var
  var __aquaRedis: RedisClientType | undefined;
}

export async function getRedis(): Promise<RedisClientType | null> {
  if (!process.env.REDIS_URL) return null;
  if (!global.__aquaRedis) {
    const client = createClient({ url: process.env.REDIS_URL });
    client.on("error", (err) => console.error("[Redis]", err.message));
    global.__aquaRedis = client as RedisClientType;
  }
  if (!global.__aquaRedis.isOpen) {
    try {
      await global.__aquaRedis.connect();
    } catch {
      return null;
    }
  }
  return global.__aquaRedis;
}

// Fallback in-memory sliding-window limiter for single-node dev without Redis
const localBuckets = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSec: number
): Promise<{ allowed: boolean; remaining: number; resetSec: number }> {
  const redis = await getRedis();
  if (redis) {
    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, windowSec);
      const ttl = await redis.ttl(key);
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetSec: ttl > 0 ? ttl : windowSec,
      };
    } catch {
      // Fall through to local limiter
    }
  }

  const now = Date.now();
  const bucket = localBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    localBuckets.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true, remaining: maxRequests - 1, resetSec: windowSec };
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= maxRequests,
    remaining: Math.max(0, maxRequests - bucket.count),
    resetSec: Math.ceil((bucket.resetAt - now) / 1000),
  };
}

export async function publishRealtimeEvent(channel: string, payload: unknown): Promise<void> {
  const redis = await getRedis();
  if (!redis) return;
  try {
    await redis.publish(channel, JSON.stringify(payload));
  } catch {
    // Non-fatal; telemetry is already durable in TimescaleDB
  }
}
