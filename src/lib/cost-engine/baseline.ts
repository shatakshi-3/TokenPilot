import {
  ONE_MILLION,
  ZERO,
  toDecimal,
  type CalcDecimalValue,
} from "@/lib/cost-engine/decimal";

export interface TokenVolumes {
  monthlyInputTokens: CalcDecimalValue;
  monthlyOutputTokens: CalcDecimalValue;
}

export function computeMonthlyTokens(
  monthlyRequests: number,
  avgInputTokensPerRequest: number,
  avgOutputTokensPerRequest: number,
): TokenVolumes {
  const requests = toDecimal(monthlyRequests);
  return {
    monthlyInputTokens: requests.times(toDecimal(avgInputTokensPerRequest)),
    monthlyOutputTokens: requests.times(toDecimal(avgOutputTokensPerRequest)),
  };
}

export function computeTokenCost(
  tokens: CalcDecimalValue,
  pricePer1MUsd: string | CalcDecimalValue,
): CalcDecimalValue {
  if (tokens.isZero()) return ZERO;
  return tokens.dividedBy(ONE_MILLION).times(toDecimal(pricePer1MUsd));
}

export function computeBaselineCost(
  volumes: TokenVolumes,
  inputPricePer1M: string,
  outputPricePer1M: string,
): {
  inputCost: CalcDecimalValue;
  outputCost: CalcDecimalValue;
  totalCost: CalcDecimalValue;
} {
  const inputCost = computeTokenCost(volumes.monthlyInputTokens, inputPricePer1M);
  const outputCost = computeTokenCost(volumes.monthlyOutputTokens, outputPricePer1M);
  return {
    inputCost,
    outputCost,
    totalCost: inputCost.plus(outputCost),
  };
}
