import Decimal from "decimal.js";

/**
 * Isolated Decimal constructor configured for TokenPilot financial arithmetic.
 * Precision 20 with ROUND_HALF_UP avoids IEEE 754 binary floating-point drift.
 */
export const CalcDecimal = Decimal.clone({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
});

export type CalcDecimalValue = InstanceType<typeof CalcDecimal>;

export const ZERO = new CalcDecimal(0);
export const ONE = new CalcDecimal(1);
export const ONE_MILLION = new CalcDecimal(1_000_000);
export const ONE_HUNDRED = new CalcDecimal(100);
export const TWELVE = new CalcDecimal(12);

export function toDecimal(value: string | number | CalcDecimalValue): CalcDecimalValue {
  if (value instanceof CalcDecimal) return value;
  return new CalcDecimal(value);
}

export function maxZero(value: CalcDecimalValue): CalcDecimalValue {
  return value.isNegative() ? ZERO : value;
}

export function roundMoney(value: CalcDecimalValue, decimals = 4): string {
  return value.toDecimalPlaces(decimals, CalcDecimal.ROUND_HALF_UP).toFixed(decimals);
}

export function roundPercent(value: CalcDecimalValue): string {
  return value.toDecimalPlaces(2, CalcDecimal.ROUND_HALF_UP).toFixed(2);
}
