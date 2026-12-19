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

export function formatTokenCount(tokens: string | number): string {
  const num = Number(tokens);
  if (!Number.isFinite(num)) return "0";
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString("en-US");
}
