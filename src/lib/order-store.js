import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const PROCESSED_STORE_KEY = "__shopVerifiedStripeStore";
const MAX_PROCESSED_ENTRIES = 10000;
const MAX_STORED_ORDERS = 2000;
const IN_FLIGHT_LOCK_TTL_MS = 120 * 1000; // 2 minutes
const PENDING_ORDER_TTL_SEC = 24 * 60 * 60; // 24 hours
const PROCESSED_RECORD_TTL_SEC = 90 * 24 * 60 * 60; // 90 days
const REDIS_TIMEOUT_MS = 8000;

function getProcessedStore() {
  const existing = globalThis[PROCESSED_STORE_KEY];
  if (
    !existing ||
    !(existing.paymentIntentIds instanceof Map) ||
    !(existing.sessionIds instanceof Map) ||
    !(existing.inFlightSessions instanceof Set) ||
    !(existing.inFlightPayments instanceof Set) ||
    !(existing.pendingOrders instanceof Map) ||
    !(existing.verifiedOrders instanceof Map) ||
    !(existing.orderByStripeSessionId instanceof Map) ||
    !(existing.orderByNumber instanceof Map)
  ) {
    globalThis[PROCESSED_STORE_KEY] = {
      paymentIntentIds: new Map(),
      sessionIds: new Map(),
      inFlightSessions: new Set(),
      inFlightPayments: new Set(),
      pendingOrders: new Map(),
      verifiedOrders: new Map(),
      orderByStripeSessionId: new Map(),
      orderByNumber: new Map(),
      hydratedFromDisk: false,
      diskMtimeMs: 0,
      fileQueue: Promise.resolve(),
      resolvedFilePath: null,
    };
  }
  return globalThis[PROCESSED_STORE_KEY];
}

function setBoundedEntry(
  map,
  key,
  value,
  maxEntries = MAX_PROCESSED_ENTRIES
) {
  if (!key) return;
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, value);
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

export function getRedisConfig() {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ""
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim();

  if (
    !url ||
    !token ||
    url.includes("your-redis-instance") ||
    token.includes("your_upstash_redis_rest_token")
  ) {
    return null;
  }

  return {
    url: url.replace(/\/+$/, ""),
    token,
  };
}

function isRunningUnderNodeTest() {
  return (
    process.execArgv.includes("--test") ||
    process.argv.includes("--test") ||
    Boolean(process.env.NODE_TEST_CONTEXT)
  );
}

export function getStoreBackendName() {
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction) {
    if (getRedisConfig()) return "redis";
    const err = new Error(
      "Shared Redis storage is required in hosted deployments."
    );
    err.statusCode = 503;
    throw err;
  }
  if (process.env.STRIPE_STORE_BACKEND === "memory") {
    return "memory";
  }
  if (getRedisConfig()) {
    return "redis";
  }
  if (!process.env.STRIPE_STORE_PATH && isRunningUnderNodeTest()) {
    return "memory";
  }
  return "file";
}

function withoutCustomer({ customer: _customer, ...record }) {
  return record;
}

export async function runRedisPipeline(commands) {
  const config = getRedisConfig();
  if (!config) {
    throw new Error("Redis REST configuration is missing.");
  }

  let response;
  try {
    response = await fetch(`${config.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal:
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(REDIS_TIMEOUT_MS)
          : undefined,
    });
  } catch (error) {
    const err = new Error(
      error?.name === "TimeoutError"
        ? "Distributed store request timed out."
        : "Distributed store request failed."
    );
    err.statusCode = 503;
    throw err;
  }

  if (!response.ok) {
    const err = new Error(
      `Distributed store request failed with HTTP ${response.status}.`
    );
    err.statusCode = 503;
    throw err;
  }

  const results = await response.json();
  if (!Array.isArray(results)) {
    const err = new Error("Unexpected response from distributed store.");
    err.statusCode = 503;
    throw err;
  }

  for (const entry of results) {
    if (entry?.error) {
      const err = new Error(`Distributed store error: ${entry.error}`);
      err.statusCode = 503;
      throw err;
    }
  }

  return results.map((entry) => entry?.result ?? null);
}

function getDefaultStoreFilePath() {
  const store = getProcessedStore();
  if (process.env.STRIPE_STORE_PATH) {
    return path.resolve(process.env.STRIPE_STORE_PATH);
  }
  if (store.resolvedFilePath) {
    return store.resolvedFilePath;
  }
  return path.join(process.cwd(), ".data", "stripe-store.json");
}

function serializeStoreSnapshot(store) {
  return JSON.stringify({
    version: 1,
    paymentIntentIds: Array.from(store.paymentIntentIds.entries()),
    sessionIds: Array.from(store.sessionIds.entries()),
    pendingOrders: Array.from(store.pendingOrders.entries()),
    verifiedOrders: Array.from(store.verifiedOrders.entries()),
  });
}

function applyDiskSnapshot(store, parsed) {
  if (!parsed || typeof parsed !== "object") return;

  store.paymentIntentIds.clear();
  store.sessionIds.clear();
  store.pendingOrders.clear();
  store.verifiedOrders.clear();
  store.orderByStripeSessionId.clear();
  store.orderByNumber.clear();

  if (Array.isArray(parsed.paymentIntentIds)) {
    for (const [key, val] of parsed.paymentIntentIds) {
      if (typeof key === "string" && key) {
        setBoundedEntry(store.paymentIntentIds, key, val, MAX_PROCESSED_ENTRIES);
      }
    }
  }
  if (Array.isArray(parsed.sessionIds)) {
    for (const [key, val] of parsed.sessionIds) {
      if (typeof key === "string" && key) {
        setBoundedEntry(store.sessionIds, key, val, MAX_PROCESSED_ENTRIES);
      }
    }
  }
  if (Array.isArray(parsed.pendingOrders)) {
    for (const [key, val] of parsed.pendingOrders) {
      if (typeof key === "string" && key && val && typeof val === "object") {
        setBoundedEntry(store.pendingOrders, key, val, MAX_STORED_ORDERS);
      }
    }
  }
  if (Array.isArray(parsed.verifiedOrders)) {
    for (const [key, val] of parsed.verifiedOrders) {
      if (typeof key === "string" && key && val && typeof val === "object") {
        setBoundedEntry(store.verifiedOrders, key, val, MAX_STORED_ORDERS);
        if (val.stripeSessionId) {
          setBoundedEntry(
            store.orderByStripeSessionId,
            val.stripeSessionId,
            val.id,
            MAX_STORED_ORDERS
          );
        }
        if (val.orderNumber) {
          setBoundedEntry(
            store.orderByNumber,
            val.orderNumber,
            val.id,
            MAX_STORED_ORDERS
          );
        }
      }
    }
  }
}

function hydrateFileStoreSync(store) {
  const filePath = getDefaultStoreFilePath();
  try {
    const stat = fs.statSync(filePath);
    if (store.hydratedFromDisk && stat.mtimeMs === store.diskMtimeMs) {
      return;
    }
    const raw = fs.readFileSync(filePath, "utf8");
    if (raw.trim()) {
      applyDiskSnapshot(store, JSON.parse(raw));
    }
    store.diskMtimeMs = stat.mtimeMs;
    store.hydratedFromDisk = true;
  } catch {
    store.hydratedFromDisk = true;
  }
}

async function writeFileStoreAtomically(store) {
  let targetPath = getDefaultStoreFilePath();
  const payload = serializeStoreSnapshot(store);

  const tryWrite = async (filePath) => {
    await fsp.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    await fsp.writeFile(tmpPath, payload, "utf8");
    await fsp.rename(tmpPath, filePath);
    const stat = await fsp.stat(filePath);
    store.diskMtimeMs = stat.mtimeMs;
    store.resolvedFilePath = filePath;
  };

  try {
    await tryWrite(targetPath);
  } catch (error) {
    if (
      !process.env.STRIPE_STORE_PATH &&
      (error?.code === "EROFS" ||
        error?.code === "EACCES" ||
        error?.code === "EPERM")
    ) {
      targetPath = path.join(os.tmpdir(), "shop-stripe-store.json");
      await tryWrite(targetPath);
      return;
    }
    throw error;
  }
}

function createStagedStore(store) {
  return {
    paymentIntentIds: new Map(store.paymentIntentIds),
    sessionIds: new Map(store.sessionIds),
    inFlightSessions: store.inFlightSessions,
    inFlightPayments: store.inFlightPayments,
    pendingOrders: new Map(store.pendingOrders),
    verifiedOrders: new Map(store.verifiedOrders),
    orderByStripeSessionId: new Map(store.orderByStripeSessionId),
    orderByNumber: new Map(store.orderByNumber),
    hydratedFromDisk: store.hydratedFromDisk,
    diskMtimeMs: store.diskMtimeMs,
    resolvedFilePath: store.resolvedFilePath,
  };
}

function commitStagedStore(target, staged) {
  target.paymentIntentIds = staged.paymentIntentIds;
  target.sessionIds = staged.sessionIds;
  target.pendingOrders = staged.pendingOrders;
  target.verifiedOrders = staged.verifiedOrders;
  target.orderByStripeSessionId = staged.orderByStripeSessionId;
  target.orderByNumber = staged.orderByNumber;
  target.hydratedFromDisk = staged.hydratedFromDisk;
  target.diskMtimeMs = staged.diskMtimeMs;
  target.resolvedFilePath = staged.resolvedFilePath;
}

function enqueueFileMutation(fn) {
  const store = getProcessedStore();
  const run = store.fileQueue.then(async () => {
    hydrateFileStoreSync(store);
    const staged = createStagedStore(store);
    const result = await fn(staged);
    await writeFileStoreAtomically(staged);
    commitStagedStore(store, staged);
    return result;
  });
  store.fileQueue = run.catch(() => {});
  return run;
}

function reserveInMemoryLock(store, { sessionId, paymentIntentId }) {
  if (
    (sessionId && store.sessionIds.has(sessionId)) ||
    (paymentIntentId && store.paymentIntentIds.has(paymentIntentId))
  ) {
    return { ok: false, reason: "duplicate" };
  }
  if (
    (sessionId && store.inFlightSessions.has(sessionId)) ||
    (paymentIntentId && store.inFlightPayments.has(paymentIntentId))
  ) {
    return { ok: false, reason: "in_flight" };
  }
  if (sessionId) store.inFlightSessions.add(sessionId);
  if (paymentIntentId) store.inFlightPayments.add(paymentIntentId);
  return { ok: true };
}

function releaseInMemoryLock(store, { sessionId, paymentIntentId }) {
  if (sessionId) store.inFlightSessions.delete(sessionId);
  if (paymentIntentId) store.inFlightPayments.delete(paymentIntentId);
}

/**
 * Acquire an idempotency & concurrency lock across memory, file-backed store, or Redis REST.
 */
export async function acquireDurablePaymentLock({ sessionId, paymentIntentId }) {
  const store = getProcessedStore();
  const backend = getStoreBackendName();

  if (backend === "file") {
    hydrateFileStoreSync(store);
  }

  // Reserve synchronously before any async I/O to eliminate in-process TOCTOU races
  const localLock = reserveInMemoryLock(store, { sessionId, paymentIntentId });
  if (!localLock.ok) {
    return localLock;
  }

  if (backend !== "redis") {
    return { ok: true };
  }

  try {
    const checkCmds = [];
    if (sessionId) checkCmds.push(["GET", `processed:session:${sessionId}`]);
    if (paymentIntentId) {
      checkCmds.push(["GET", `processed:payment:${paymentIntentId}`]);
    }

    if (checkCmds.length > 0) {
      const processedResults = await runRedisPipeline(checkCmds);
      if (processedResults.some(Boolean)) {
        releaseInMemoryLock(store, { sessionId, paymentIntentId });
        return { ok: false, reason: "duplicate" };
      }
    }

    const sessionLockKey = sessionId ? `lock:session:${sessionId}` : null;
    const paymentLockKey = paymentIntentId
      ? `lock:payment:${paymentIntentId}`
      : null;

    const lockKeys = [];
    const lockCmds = [];
    if (sessionLockKey) {
      lockKeys.push(sessionLockKey);
      lockCmds.push([
        "SET",
        sessionLockKey,
        "1",
        "PX",
        String(IN_FLIGHT_LOCK_TTL_MS),
        "NX",
      ]);
    }
    if (paymentLockKey) {
      lockKeys.push(paymentLockKey);
      lockCmds.push([
        "SET",
        paymentLockKey,
        "1",
        "PX",
        String(IN_FLIGHT_LOCK_TTL_MS),
        "NX",
      ]);
    }

    if (lockCmds.length > 0) {
      const lockResults = await runRedisPipeline(lockCmds);
      if (lockResults.some((res) => res !== "OK")) {
        const acquiredKeys = lockKeys.filter((_, idx) => lockResults[idx] === "OK");
        if (acquiredKeys.length > 0) {
          await runRedisPipeline([["DEL", ...acquiredKeys]]).catch(() => {});
        }
        releaseInMemoryLock(store, { sessionId, paymentIntentId });
        return { ok: false, reason: "in_flight" };
      }
    }

    // Re-check processed keys after acquiring locks to guard against race with completion
    if (checkCmds.length > 0) {
      const recheck = await runRedisPipeline(checkCmds);
      if (recheck.some(Boolean)) {
        const delCmds = [];
        if (sessionLockKey) delCmds.push(["DEL", sessionLockKey]);
        if (paymentLockKey) delCmds.push(["DEL", paymentLockKey]);
        if (delCmds.length > 0) {
          await runRedisPipeline(delCmds).catch(() => {});
        }
        releaseInMemoryLock(store, { sessionId, paymentIntentId });
        return { ok: false, reason: "duplicate" };
      }
    }

    return { ok: true };
  } catch (error) {
    releaseInMemoryLock(store, { sessionId, paymentIntentId });
    throw error;
  }
}

export async function releaseDurablePaymentLock({ sessionId, paymentIntentId }) {
  const store = getProcessedStore();
  releaseInMemoryLock(store, { sessionId, paymentIntentId });

  if (getStoreBackendName() === "redis") {
    const keys = [];
    if (sessionId) keys.push(`lock:session:${sessionId}`);
    if (paymentIntentId) keys.push(`lock:payment:${paymentIntentId}`);
    if (keys.length > 0) {
      await runRedisPipeline([["DEL", ...keys]]).catch(() => {});
    }
  }
}

export async function markDurablePaymentProcessed({
  sessionId,
  paymentIntentId,
  order: verifiedOrder = null,
}) {
  const store = getProcessedStore();
  const backend = getStoreBackendName();
  const now = Date.now();
  const order = verifiedOrder ? withoutCustomer(verifiedOrder) : null;

  const applyProcessed = (targetStore, { releaseInFlight = true } = {}) => {
    if (sessionId) {
      if (releaseInFlight) targetStore.inFlightSessions.delete(sessionId);
      setBoundedEntry(
        targetStore.sessionIds,
        sessionId,
        now,
        MAX_PROCESSED_ENTRIES
      );
    }
    if (paymentIntentId) {
      if (releaseInFlight) targetStore.inFlightPayments.delete(paymentIntentId);
      setBoundedEntry(
        targetStore.paymentIntentIds,
        paymentIntentId,
        now,
        MAX_PROCESSED_ENTRIES
      );
    }
    if (order && order.id) {
      setBoundedEntry(
        targetStore.verifiedOrders,
        order.id,
        order,
        MAX_STORED_ORDERS
      );
      if (order.stripeSessionId) {
        setBoundedEntry(
          targetStore.orderByStripeSessionId,
          order.stripeSessionId,
          order.id,
          MAX_STORED_ORDERS
        );
        targetStore.pendingOrders.delete(order.stripeSessionId);
      }
      if (order.orderNumber) {
        setBoundedEntry(
          targetStore.orderByNumber,
          order.orderNumber,
          order.id,
          MAX_STORED_ORDERS
        );
      }
    }
  };

  if (backend === "file") {
    await enqueueFileMutation((targetStore) => {
      applyProcessed(targetStore, { releaseInFlight: false });
    });
    if (sessionId) store.inFlightSessions.delete(sessionId);
    if (paymentIntentId) store.inFlightPayments.delete(paymentIntentId);
    return;
  }

  applyProcessed(store);

  if (backend === "redis") {
    const cmds = [];
    if (sessionId) {
      cmds.push([
        "SET",
        `processed:session:${sessionId}`,
        String(now),
        "EX",
        String(PROCESSED_RECORD_TTL_SEC),
      ]);
      cmds.push(["DEL", `lock:session:${sessionId}`]);
    }
    if (paymentIntentId) {
      cmds.push([
        "SET",
        `processed:payment:${paymentIntentId}`,
        String(now),
        "EX",
        String(PROCESSED_RECORD_TTL_SEC),
      ]);
      cmds.push(["DEL", `lock:payment:${paymentIntentId}`]);
    }
    if (order && order.id) {
      const serialized = JSON.stringify(order);
      cmds.push([
        "SET",
        `verified:order:${order.id}`,
        serialized,
        "EX",
        String(PROCESSED_RECORD_TTL_SEC),
      ]);
      if (order.stripeSessionId) {
        cmds.push([
          "SET",
          `verified:stripe_session:${order.stripeSessionId}`,
          serialized,
          "EX",
          String(PROCESSED_RECORD_TTL_SEC),
        ]);
        cmds.push(["DEL", `pending:order:${order.stripeSessionId}`]);
      }
      if (order.orderNumber) {
        cmds.push([
          "SET",
          `verified:order_number:${order.orderNumber}`,
          serialized,
          "EX",
          String(PROCESSED_RECORD_TTL_SEC),
        ]);
      }
    }
    if (cmds.length > 0) {
      await runRedisPipeline(cmds);
    }
  }
}

export async function savePendingOrder(order) {
  if (!order?.stripeSessionId) return;
  const pendingOrder = withoutCustomer(order);
  const store = getProcessedStore();
  const backend = getStoreBackendName();

  if (backend === "file") {
    await enqueueFileMutation((targetStore) => {
      setBoundedEntry(
        targetStore.pendingOrders,
        pendingOrder.stripeSessionId,
        pendingOrder,
        MAX_STORED_ORDERS
      );
    });
    return;
  }

  setBoundedEntry(
    store.pendingOrders,
    pendingOrder.stripeSessionId,
    pendingOrder,
    MAX_STORED_ORDERS
  );

  if (backend === "redis") {
    await runRedisPipeline([
      [
        "SET",
        `pending:order:${pendingOrder.stripeSessionId}`,
        JSON.stringify(pendingOrder),
        "EX",
        String(PENDING_ORDER_TTL_SEC),
      ],
    ]);
  }
}

export async function getPendingOrder(stripeSessionId) {
  if (!stripeSessionId) return null;
  const store = getProcessedStore();
  const backend = getStoreBackendName();

  if (backend === "file") {
    hydrateFileStoreSync(store);
  }

  if (backend === "redis") {
    const [raw] = await runRedisPipeline([
      ["GET", `pending:order:${stripeSessionId}`],
    ]);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  return store.pendingOrders.get(stripeSessionId) || null;
}

export async function getVerifiedOrder(orderIdentifier) {
  if (!orderIdentifier) return null;
  const store = getProcessedStore();
  const backend = getStoreBackendName();

  if (backend === "file") {
    hydrateFileStoreSync(store);
  }

  if (backend === "redis") {
    const keys = [
      ["GET", `verified:order:${orderIdentifier}`],
      ["GET", `verified:stripe_session:${orderIdentifier}`],
      ["GET", `verified:order_number:${orderIdentifier}`],
    ];
    const results = await runRedisPipeline(keys);
    const raw = results.find(Boolean);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (store.verifiedOrders.has(orderIdentifier)) {
    return store.verifiedOrders.get(orderIdentifier);
  }
  const mappedId =
    store.orderByStripeSessionId.get(orderIdentifier) ||
    store.orderByNumber.get(orderIdentifier);
  if (mappedId && store.verifiedOrders.has(mappedId)) {
    return store.verifiedOrders.get(mappedId);
  }
  return null;
}

export async function recordPaymentFailure({
  stripeSessionId,
  stripePaymentIntentId,
  status = "failed",
  reason = "Payment failed",
}) {
  if (!stripeSessionId) return;
  const store = getProcessedStore();
  const backend = getStoreBackendName();

  const updatePending = (targetStore) => {
    const existing = targetStore.pendingOrders.get(stripeSessionId);
    if (existing) {
      setBoundedEntry(
        targetStore.pendingOrders,
        stripeSessionId,
        {
          ...withoutCustomer(existing),
          paymentStatus: status,
          lastFailedPaymentIntentId:
            stripePaymentIntentId || existing.lastFailedPaymentIntentId,
          lastFailureReason: String(reason).slice(0, 200),
          lastFailedAt: new Date().toISOString(),
        },
        MAX_STORED_ORDERS
      );
    }
  };

  if (backend === "file") {
    await enqueueFileMutation(updatePending);
    return;
  }

  if (backend === "redis") {
    const existing = await getPendingOrder(stripeSessionId);
    if (existing) {
      await savePendingOrder({
        ...existing,
        paymentStatus: status,
        lastFailedPaymentIntentId:
          stripePaymentIntentId || existing.lastFailedPaymentIntentId,
        lastFailureReason: String(reason).slice(0, 200),
        lastFailedAt: new Date().toISOString(),
      });
    }
    return;
  }

  updatePending(store);
}
