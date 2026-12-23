export function shortAddress(address: string) {
  return `${address.slice(0, 5)}...${address.slice(-5)}`;
}

export function amount(value?: string | bigint) {
  if (value === undefined || value === "") return "--";
  try {
    return new Intl.NumberFormat("en-US").format(BigInt(value));
  } catch {
    return String(value);
  }
}

export function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

/** Splits a contract enum variant such as `ProofSubmitted` into `Proof submitted`. */
export function statusLabel(status: string) {
  const words = status.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
export function isPositiveAmount(value: string) {
  return /^[0-9]+$/.test(value.trim()) && BigInt(value.trim()) > 0n;
}

/**
 * Formats a USDC amount using the user's locale, e.g. `1,234,567.89 USDC`.
 * Accepts numbers, numeric strings, and bigints. Returns `--` for empty input
 * and falls back to a plain string representation for unparseable values.
 */
export function formatUsdc(
  value?: string | number | bigint | null,
  locale?: string,
): string {
  if (value === undefined || value === null || value === "") return "--";

  let numeric: number;
  if (typeof value === "bigint") {
    numeric = Number(value);
  } else if (typeof value === "number") {
    numeric = value;
  } else {
    const trimmed = value.trim();
    if (trimmed === "") return "--";
    numeric = Number(trimmed);
  }

  if (!Number.isFinite(numeric)) return String(value);

  const resolvedLocale =
    locale ??
    (typeof navigator !== "undefined" && navigator.language
      ? navigator.language
      : "en-US");

  try {
    const formatted = new Intl.NumberFormat(resolvedLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numeric);
    return `${formatted} USDC`;
  } catch {
    return `${String(value)} USDC`;
  }
}