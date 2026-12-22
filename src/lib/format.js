import { STORE_CURRENCY } from "@/lib/catalog";

const formatterCache = new Map();

function getCurrencyFormatter(locale, currencyCode, maximumFractionDigits) {
  const key = `${locale}:${currencyCode}:${maximumFractionDigits}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits,
    });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

/**
 * Format a Money object ({ amount, currencyCode }) into a localized currency string.
 */
export function formatMoney(money) {
  if (!money || money.amount === undefined || money.amount === null) {
    return "";
  }

  const numericAmount = Number(money.amount);
  if (Number.isNaN(numericAmount)) {
    return "";
  }

  const currencyCode = money.currencyCode || STORE_CURRENCY;
  const locale = currencyCode === STORE_CURRENCY ? "en-IN" : "en-US";
  const maximumFractionDigits = Number.isInteger(numericAmount) ? 0 : 2;

  try {
    return getCurrencyFormatter(
      locale,
      currencyCode,
      maximumFractionDigits
    ).format(numericAmount);
  } catch {
    return `${currencyCode} ${numericAmount.toFixed(2)}`.trim();
  }
}

/**
 * Strip HTML tags safely for short excerpts/meta descriptions.
 */
export function stripHtml(html) {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
