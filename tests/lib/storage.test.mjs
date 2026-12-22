import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PREFERENCES,
  STORAGE_KEYS,
  isBrowser,
  readStorage,
  removeStorage,
  writeStorage,
} from "../../src/lib/storage.js";

test("storage constants have expected defaults and unique key names", () => {
  assert.equal(DEFAULT_PREFERENCES.preferredSort, "CREATED_AT");
  const values = Object.values(STORAGE_KEYS);
  assert.equal(new Set(values).size, values.length);
  assert.equal(values.length, 3);
});

test("isBrowser, readStorage, writeStorage, and removeStorage handle Node environment safely", () => {
  const originalWindow = globalThis.window;
  try {
    delete globalThis.window;
    assert.equal(isBrowser(), false);
    assert.deepEqual(readStorage(STORAGE_KEYS.CART, []), []);
    assert.deepEqual(writeStorage(STORAGE_KEYS.CART, [1]), { ok: false });
    assert.deepEqual(removeStorage(STORAGE_KEYS.CART), { ok: false });

    globalThis.window = {};
    assert.equal(isBrowser(), false);
    assert.deepEqual(readStorage(STORAGE_KEYS.CART, { ok: false }), { ok: false });
    assert.deepEqual(writeStorage(STORAGE_KEYS.CART, [1]), { ok: false });
    assert.deepEqual(removeStorage(STORAGE_KEYS.CART), { ok: false });
  } finally {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});

test("readStorage, writeStorage, and removeStorage interact properly with mocked localStorage", () => {
  const originalWindow = globalThis.window;
  const store = new Map();
  try {
    globalThis.window = {
      localStorage: {
        getItem(key) {
          return store.has(key) ? store.get(key) : null;
        },
        setItem(key, value) {
          store.set(key, value);
        },
        removeItem(key) {
          store.delete(key);
        },
      },
    };
    assert.equal(isBrowser(), true);
    assert.deepEqual(writeStorage(STORAGE_KEYS.CART, [{ variantId: "v1", quantity: 2 }]), {
      ok: true,
    });
    assert.deepEqual(readStorage(STORAGE_KEYS.CART, []), [{ variantId: "v1", quantity: 2 }]);

    store.set(STORAGE_KEYS.CART, "{invalid-json");
    assert.deepEqual(readStorage(STORAGE_KEYS.CART, ["fallback"]), ["fallback"]);

    assert.deepEqual(removeStorage(STORAGE_KEYS.CART), { ok: true });
    assert.equal(store.has(STORAGE_KEYS.CART), false);

    globalThis.window = {
      localStorage: {
        getItem() {
          throw new Error("SecurityError");
        },
        setItem() {
          throw new Error("QuotaExceededError");
        },
        removeItem() {
          throw new Error("SecurityError");
        },
      },
    };
    assert.deepEqual(readStorage(STORAGE_KEYS.CART, "safe"), "safe");
    assert.deepEqual(writeStorage(STORAGE_KEYS.CART, [1]), { ok: false });
    assert.deepEqual(removeStorage(STORAGE_KEYS.CART), { ok: false });
  } finally {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});
