/**
 * DeepSeek Official Peak vs. Off-Peak UTC Schedule Helper.
 *
 * Source: https://api-docs.deepseek.com/quick_start/pricing (checked 2026-12-21)
 * - Peak hours: Monday–Friday, 01:00–04:00 UTC [01:00, 04:00) and 06:00–10:00 UTC [06:00, 10:00)
 *   (excluding Chinese public holidays — holidays are NOT auto-guessed without a verified calendar).
 * - Off-Peak hours: All other times, including full Saturdays and Sundays.
 */
export type DeepSeekPricingWindow = "peak" | "off-peak";

export function getDeepSeekPricingWindow(utcTimestamp: Date | string): DeepSeekPricingWindow {
  const date = utcTimestamp instanceof Date ? utcTimestamp : new Date(utcTimestamp);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid UTC timestamp for DeepSeek schedule check: ${String(utcTimestamp)}`);
  }

  const day = date.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 5 = Fri, 6 = Sat
  if (day === 0 || day === 6) {
    return "off-peak";
  }

  const minuteOfDay = date.getUTCHours() * 60 + date.getUTCMinutes();
  const isFirstPeakWindow = minuteOfDay >= 60 && minuteOfDay < 240; // [01:00, 04:00) UTC
  const isSecondPeakWindow = minuteOfDay >= 360 && minuteOfDay < 600; // [06:00, 10:00) UTC

  return isFirstPeakWindow || isSecondPeakWindow ? "peak" : "off-peak";
}
