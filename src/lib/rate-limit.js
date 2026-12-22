import "server-only";
import { NextResponse } from "next/server";
import { getStoreBackendName, runRedisPipeline } from "@/lib/order-store";

const RATE_LIMIT_STORE_KEY = "__shopApiRateLimitStore";
const MAX_TRACKED_KEYS = 5000;

function isRunningUnderNodeTest() {
  return (
    process.execArgv.includes("--test") ||
    process.argv.includes("--test") ||
    Boolean(process.env.NODE_TEST_CONTEXT)
  );
}

function getRateLimitStore() {
  const existing = globalThis[RATE_LIMIT_STORE_KEY];
  if (existing instanceof Map) {
    return existing;
  }
  const map = new Map();
  globalThis[RATE_LIMIT_STORE_KEY] = map;
  return map;
}

function extractClientIp(request) {
  const forwardedFor = request?.headers?.get?.("x-forwarded-for");
  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return forwardedFor.split(",")[0].trim();
  }
  const realIp = request?.headers?.get?.("x-real-ip");
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  return "local";
}

function createRateLimitResponse(retryAfterSec) {
  return {
    ok: false,
    response: NextResponse.json(
      {
        ok: false,
        error: "Too many requests. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, retryAfterSec)),
        },
      }
    ),
  };
}

/**
 * Enforce a fixed-window rate limit per client IP and route prefix,
 * using shared Redis REST in hosted deployments and an in-memory map locally.
 */
export async function enforceRateLimit(
  request,
  {
    keyPrefix = "api",
    limit = 30,
    windowMs = 60 * 1000,
    enforceInTests = false,
  } = {}
) {
  if (!enforceInTests && process.env.NODE_ENV !== "production" && isRunningUnderNodeTest()) {
    return { ok: true };
  }

  const key = `${keyPrefix}:${extractClientIp(request)}`;

  if (getStoreBackendName() === "redis") {
    const redisKey = `ratelimit:${key}`;
    const [countResult, ttlResult] = await runRedisPipeline([
      ["INCR", redisKey],
      ["PTTL", redisKey],
    ]);
    const count = Number(countResult);
    let ttlMs = Number(ttlResult);

    if (count === 1 || ttlMs < 0) {
      await runRedisPipeline([["PEXPIRE", redisKey, String(windowMs)]]);
      ttlMs = windowMs;
    }

    if (count > limit) {
      const retryAfterSec = Math.max(1, Math.ceil(ttlMs / 1000));
      return createRateLimitResponse(retryAfterSec);
    }

    return { ok: true };
  }

  const store = getRateLimitStore();
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    if (store.has(key)) {
      store.delete(key);
    }
    store.set(key, { count: 1, resetAt: now + windowMs });
    while (store.size > MAX_TRACKED_KEYS) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) break;
      store.delete(oldestKey);
    }
    return { ok: true };
  }

  if (entry.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return createRateLimitResponse(retryAfterSec);
  }

  entry.count += 1;
  return { ok: true };
}
