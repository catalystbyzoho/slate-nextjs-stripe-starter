export const STORAGE_KEYS = {
  CART: "shop_store_cart_v1",
  WISHLIST: "shop_store_wishlist_v1",
  PREFERENCES: "shop_store_preferences_v1",
};

export const THEME_STORAGE_KEY = "shop_store_theme_v1";
export const DEFAULT_THEME = "dark";

export const DEFAULT_PREFERENCES = {
  preferredSort: "CREATED_AT",
};

export function isBrowser() {
  return (
    typeof window !== "undefined" &&
    typeof window.localStorage !== "undefined"
  );
}

export function readStorage(key, fallback = null) {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined || raw === "") {
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  if (!isBrowser()) return { ok: false };
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function removeStorage(key) {
  if (!isBrowser()) return { ok: false };
  try {
    window.localStorage.removeItem(key);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
