import test from "node:test";
import assert from "node:assert/strict";
import { enforceRateLimit } from "../../src/lib/rate-limit.js";

test("enforceRateLimit bypasses enforcement under node --test unless enforceInTests is true", async () => {
  const req = new Request("http://localhost:3000/api/test", {
    headers: { "x-forwarded-for": "203.0.113.10" },
  });

  for (let i = 0; i < 5; i += 1) {
    const res = await enforceRateLimit(req, {
      keyPrefix: "bypass-test",
      limit: 1,
      windowMs: 60000,
    });
    assert.equal(res.ok, true);
  }
});

test("enforceRateLimit enforces per-IP limits, isolates prefixes, and returns 429 with Retry-After", async () => {
  delete globalThis.__shopApiRateLimitStore;

  const ip1Req = new Request("http://localhost:3000/api/test", {
    headers: { "x-forwarded-for": "198.51.100.1, 10.0.0.1" },
  });
  const ip2Req = new Request("http://localhost:3000/api/test", {
    headers: { "x-real-ip": "198.51.100.2" },
  });
  const localReq = new Request("http://localhost:3000/api/test");

  assert.equal(
    (
      await enforceRateLimit(ip1Req, {
        keyPrefix: "rl-test",
        limit: 2,
        windowMs: 60000,
        enforceInTests: true,
      })
    ).ok,
    true
  );
  assert.equal(
    (
      await enforceRateLimit(ip1Req, {
        keyPrefix: "rl-test",
        limit: 2,
        windowMs: 60000,
        enforceInTests: true,
      })
    ).ok,
    true
  );

  const blocked = await enforceRateLimit(ip1Req, {
    keyPrefix: "rl-test",
    limit: 2,
    windowMs: 60000,
    enforceInTests: true,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.response.status, 429);
  assert.ok(Number(blocked.response.headers.get("Retry-After")) >= 1);
  const body = await blocked.response.json();
  assert.equal(body.ok, false);

  assert.equal(
    (
      await enforceRateLimit(ip2Req, {
        keyPrefix: "rl-test",
        limit: 2,
        windowMs: 60000,
        enforceInTests: true,
      })
    ).ok,
    true
  );
  assert.equal(
    (
      await enforceRateLimit(localReq, {
        keyPrefix: "rl-test",
        limit: 2,
        windowMs: 60000,
        enforceInTests: true,
      })
    ).ok,
    true
  );

  assert.equal(
    (
      await enforceRateLimit(ip1Req, {
        keyPrefix: "rl-other",
        limit: 2,
        windowMs: 60000,
        enforceInTests: true,
      })
    ).ok,
    true
  );

  delete globalThis.__shopApiRateLimitStore;
});

test("enforceRateLimit resets counter after windowMs expires", async () => {
  delete globalThis.__shopApiRateLimitStore;
  const req = new Request("http://localhost:3000/api/test", {
    headers: { "x-real-ip": "192.0.2.55" },
  });

  assert.equal(
    (
      await enforceRateLimit(req, {
        keyPrefix: "rl-expiry",
        limit: 1,
        windowMs: 25,
        enforceInTests: true,
      })
    ).ok,
    true
  );
  assert.equal(
    (
      await enforceRateLimit(req, {
        keyPrefix: "rl-expiry",
        limit: 1,
        windowMs: 25,
        enforceInTests: true,
      })
    ).ok,
    false
  );

  await new Promise((resolve) => setTimeout(resolve, 40));

  assert.equal(
    (
      await enforceRateLimit(req, {
        keyPrefix: "rl-expiry",
        limit: 1,
        windowMs: 25,
        enforceInTests: true,
      })
    ).ok,
    true
  );

  delete globalThis.__shopApiRateLimitStore;
});

test("enforceRateLimit uses shared Redis REST when configured", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevFetch = globalThis.fetch;
  const counts = new Map();

  try {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis-mock.example.com";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token_123";
    globalThis.fetch = async (_url, init) => {
      const cmds = JSON.parse(init.body);
      const results = cmds.map(([cmd, key]) => {
        if (cmd === "INCR") {
          const next = (counts.get(key) || 0) + 1;
          counts.set(key, next);
          return { result: next };
        }
        if (cmd === "PTTL") return { result: counts.get(key) === 1 ? -1 : 5000 };
        if (cmd === "PEXPIRE") return { result: 1 };
        return { result: null };
      });
      return new Response(JSON.stringify(results), { status: 200 });
    };

    const req = new Request("http://localhost:3000/api/test", {
      headers: { "x-forwarded-for": "198.51.100.9" },
    });

    const first = await enforceRateLimit(req, {
      keyPrefix: "shared-rl",
      limit: 1,
      windowMs: 10000,
      enforceInTests: true,
    });
    assert.equal(first.ok, true);

    const second = await enforceRateLimit(req, {
      keyPrefix: "shared-rl",
      limit: 1,
      windowMs: 10000,
      enforceInTests: true,
    });
    assert.equal(second.ok, false);
    assert.equal(second.response.status, 429);
  } finally {
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    globalThis.fetch = prevFetch;
  }
});
