import { toDecimal } from "@/lib/cost-engine/decimal";

export function formatUsd(amount: string | number): string {
  const d = toDecimal(amount);
  if (d.isZero()) return "$0.00";

  const abs = d.abs();
  if (abs.lessThan(1)) {
    return `$${d.toDecimalPlaces(4).toString()}`;
  }
  if (abs.greaterThanOrEqualTo(1000)) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(d.toDecimalPlaces(0).toNumber());
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(d.toDecimalPlaces(2).toNumber());
}

/**
 * Formats USD with a fixed decimal precision so related figures (e.g., baseline,
 * savings, and optimized totals) stay consistent across the $1,000 threshold.
 */
export function formatUsdExact(amount: string | number, decimals = 2): string {
  const d = toDecimal(amount);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(d.toDecimalPlaces(decimals).toNumber());
}

/**
 * Formats the conservation equation `baseline − savings = optimized` using a
 * single shared decimal precision (2 decimals normally, or 4 if any term has
 * sub-cent digits) so displayed arithmetic always balances cleanly.
 */
export function formatConservationEquation(
  baseline: string | number,
  savings: string | number,
  optimized: string | number,
): string {
  const b = toDecimal(baseline);
  const s = toDecimal(savings);
  const o = toDecimal(optimized);

  const hasSubCent = [b, s, o].some(
    (val) => !val.equals(val.toDecimalPlaces(2)),
  );
  const decimals = hasSubCent ? 4 : 2;

  return `${formatUsdExact(b.toFixed(decimals), decimals)} − ${formatUsdExact(
    s.toFixed(decimals),
    decimals,
  )} = ${formatUsdExact(o.toFixed(decimals), decimals)}`;
}

export function formatTokenCount(tokens: string | number): string {
  const num = Number(tokens);
  if (!Number.isFinite(num)) return "0";
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString("en-US");
}
