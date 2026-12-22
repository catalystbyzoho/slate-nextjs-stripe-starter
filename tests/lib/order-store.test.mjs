import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  acquireDurablePaymentLock,
  getPendingOrder,
  getStoreBackendName,
  getVerifiedOrder,
  markDurablePaymentProcessed,
  recordPaymentFailure,
  releaseDurablePaymentLock,
  savePendingOrder,
} from "../../src/lib/order-store.js";

test("file-backed order store persists pending orders, verified orders, and replay locks across restarts", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shop-store-test-"));
  const storePath = path.join(tmpDir, "store.json");
  const prevPath = process.env.STRIPE_STORE_PATH;
  const prevBackend = process.env.STRIPE_STORE_BACKEND;

  try {
    delete process.env.STRIPE_STORE_BACKEND;
    process.env.STRIPE_STORE_PATH = storePath;
    delete globalThis.__shopVerifiedStripeStore;

    assert.equal(getStoreBackendName(), "file");

    await savePendingOrder({
      stripeSessionId: "cs_test_file_001",
      amountInPaise: 219900,
      currencyCode: "INR",
      totalQuantity: 1,
      subtotalAmount: 2199,
      shippingAmount: 0,
      totalAmount: 2199,
      items: [{ variantId: "var_riser_standard", quantity: 1 }],
      customer: { fullName: "Aarav Sharma" },
    });
    assert.equal("customer" in (await getPendingOrder("cs_test_file_001")), false);

    const lock = await acquireDurablePaymentLock({
      sessionId: "cs_test_file_001",
      paymentIntentId: "pi_file_001",
    });
    assert.deepEqual(lock, { ok: true });

    const orderRecord = {
      id: "ord_cs_test_file_001",
      orderNumber: "ORD-FILE01",
      stripeSessionId: "cs_test_file_001",
      stripePaymentIntentId: "pi_file_001",
      status: "paid",
      totalAmount: 2199,
    };

    await markDurablePaymentProcessed({
      sessionId: "cs_test_file_001",
      paymentIntentId: "pi_file_001",
      order: { ...orderRecord, customer: { fullName: "Aarav Sharma" } },
    });

    // Simulate full process restart by clearing globalThis in-memory state
    delete globalThis.__shopVerifiedStripeStore;

    assert.equal(await getPendingOrder("cs_test_file_001"), null);
    assert.deepEqual(await getVerifiedOrder("ord_cs_test_file_001"), orderRecord);
    assert.deepEqual(await getVerifiedOrder("cs_test_file_001"), orderRecord);

    const replayLock = await acquireDurablePaymentLock({
      sessionId: "cs_test_file_001",
      paymentIntentId: "pi_file_001",
    });
    assert.deepEqual(replayLock, { ok: false, reason: "duplicate" });
  } finally {
    if (prevPath === undefined) delete process.env.STRIPE_STORE_PATH;
    else process.env.STRIPE_STORE_PATH = prevPath;
    if (prevBackend === undefined) delete process.env.STRIPE_STORE_BACKEND;
    else process.env.STRIPE_STORE_BACKEND = prevBackend;
    delete globalThis.__shopVerifiedStripeStore;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("Redis REST order store handles distributed locks, duplicates, and order persistence", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevBackend = process.env.STRIPE_STORE_BACKEND;
  const prevFetch = globalThis.fetch;

  const kv = new Map();

  try {
    delete process.env.STRIPE_STORE_BACKEND;
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock_token_123";
    delete globalThis.__shopVerifiedStripeStore;

    assert.equal(getStoreBackendName(), "redis");

    globalThis.fetch = async (url, init) => {
      assert.equal(url, "https://mock-redis.upstash.io/pipeline");
      const cmds = JSON.parse(init.body);
      const results = cmds.map((cmd) => {
        const [op, ...args] = cmd;
        if (op === "GET") {
          return { result: kv.has(args[0]) ? kv.get(args[0]) : null };
        }
        if (op === "SET") {
          const [key, val, ...flags] = args;
          if (flags.includes("NX") && kv.has(key)) {
            return { result: null };
          }
          kv.set(key, val);
          return { result: "OK" };
        }
        if (op === "DEL") {
          let count = 0;
          for (const k of args) {
            if (kv.delete(k)) count += 1;
          }
          return { result: count };
        }
        throw new Error(`Unsupported mock Redis op: ${op}`);
      });

      return new Response(JSON.stringify(results), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const lock1 = await acquireDurablePaymentLock({
      sessionId: "cs_test_redis_1",
      paymentIntentId: "pi_redis_1",
    });
    assert.deepEqual(lock1, { ok: true });

    // Simulate a second worker instance (no local memory lock, but Redis has lock)
    delete globalThis.__shopVerifiedStripeStore;
    const worker2Lock = await acquireDurablePaymentLock({
      sessionId: "cs_test_redis_1",
      paymentIntentId: "pi_redis_1",
    });
    assert.deepEqual(worker2Lock, { ok: false, reason: "in_flight" });

    await releaseDurablePaymentLock({
      sessionId: "cs_test_redis_1",
      paymentIntentId: "pi_redis_1",
    });

    const lockAfterRelease = await acquireDurablePaymentLock({
      sessionId: "cs_test_redis_1",
      paymentIntentId: "pi_redis_1",
    });
    assert.deepEqual(lockAfterRelease, { ok: true });

    const order = {
      id: "ord_cs_test_redis_1",
      orderNumber: "ORD-REDIS1",
      stripeSessionId: "cs_test_redis_1",
      stripePaymentIntentId: "pi_redis_1",
      status: "paid",
    };

    await savePendingOrder({
      stripeSessionId: "cs_test_redis_fail",
      amountInPaise: 100000,
      currencyCode: "INR",
    });
    await recordPaymentFailure({
      stripeSessionId: "cs_test_redis_fail",
      stripePaymentIntentId: "pi_redis_fail_1",
      reason: "Card declined",
    });
    const failedPending = await getPendingOrder("cs_test_redis_fail");
    assert.equal(failedPending?.lastFailedPaymentIntentId, "pi_redis_fail_1");
    assert.equal(failedPending?.lastFailureReason, "Card declined");

    await markDurablePaymentProcessed({
      sessionId: "cs_test_redis_1",
      paymentIntentId: "pi_redis_1",
      order,
    });

    // Simulate fresh worker checking processed state & recovering verified order
    delete globalThis.__shopVerifiedStripeStore;
    assert.deepEqual(
      await acquireDurablePaymentLock({
        sessionId: "cs_test_redis_1",
        paymentIntentId: "pi_redis_1",
      }),
      { ok: false, reason: "duplicate" }
    );
    assert.deepEqual(await getVerifiedOrder("ord_cs_test_redis_1"), order);
    assert.deepEqual(await getVerifiedOrder("ORD-REDIS1"), order);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    if (prevBackend === undefined) delete process.env.STRIPE_STORE_BACKEND;
    else process.env.STRIPE_STORE_BACKEND = prevBackend;
    delete globalThis.__shopVerifiedStripeStore;
  }
});

test("file-backed store recovers cleanly from corrupt JSON and Redis store fails closed on upstream error", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shop-corrupt-test-"));
  const storePath = path.join(tmpDir, "corrupt.json");
  const prevPath = process.env.STRIPE_STORE_PATH;
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevFetch = globalThis.fetch;

  try {
    fs.writeFileSync(storePath, "{not valid json", "utf8");
    process.env.STRIPE_STORE_PATH = storePath;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete globalThis.__shopVerifiedStripeStore;

    assert.equal(await getVerifiedOrder("ord_missing"), null);
    assert.deepEqual(
      await acquireDurablePaymentLock({
        sessionId: "cs_ok",
        paymentIntentId: "pi_ok",
      }),
      { ok: true }
    );
    await releaseDurablePaymentLock({
      sessionId: "cs_ok",
      paymentIntentId: "pi_ok",
    });

    // Redis outage should fail closed with 503 and release local in-flight lock
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock_token_123";
    delete globalThis.__shopVerifiedStripeStore;
    globalThis.fetch = async () => new Response("Internal error", { status: 500 });

    await assert.rejects(
      () =>
        acquireDurablePaymentLock({
          sessionId: "cs_err",
          paymentIntentId: "pi_err",
        }),
      (err) => err.statusCode === 503
    );

    // Local lock must have been released on Redis failure
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    assert.deepEqual(
      await acquireDurablePaymentLock({
        sessionId: "cs_err",
        paymentIntentId: "pi_err",
      }),
      { ok: true }
    );
  } finally {
    globalThis.fetch = prevFetch;
    if (prevPath === undefined) delete process.env.STRIPE_STORE_PATH;
    else process.env.STRIPE_STORE_PATH = prevPath;
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    delete globalThis.__shopVerifiedStripeStore;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("file-backed store does not commit in-memory state when atomic disk write fails", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shop-rollback-test-"));
  const prevPath = process.env.STRIPE_STORE_PATH;

  try {
    // Point STRIPE_STORE_PATH to an existing directory so rename() fails with EISDIR/ENOTEMPTY
    process.env.STRIPE_STORE_PATH = tmpDir;
    delete globalThis.__shopVerifiedStripeStore;

    await assert.rejects(() =>
      savePendingOrder({
        stripeSessionId: "cs_disk_fail",
        amountInPaise: 1000,
      })
    );

    assert.equal(await getPendingOrder("cs_disk_fail"), null);
  } finally {
    if (prevPath === undefined) delete process.env.STRIPE_STORE_PATH;
    else process.env.STRIPE_STORE_PATH = prevPath;
    delete globalThis.__shopVerifiedStripeStore;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
