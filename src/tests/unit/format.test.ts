import { describe, expect, it } from "vitest";
import {
  formatConservationEquation,
  formatUsdExact,
} from "@/lib/cost-engine/format";

describe("Conservation Equation & $1,000 Threshold Formatting", () => {
  it("keeps consistent 2-decimal precision across the $1,000 boundary so displayed math balances", () => {
    // Previously formatUsd() printed "$1,234 − $413 = $822" (off by $1!).
    const eq1 = formatConservationEquation("1234.4000", "412.6000", "821.8000");
    expect(eq1).toBe("$1,234.40 − $412.60 = $821.80");

    // Crossing exactly around $1,000 threshold
    const eq2 = formatConservationEquation("1000.4000", "0.6000", "999.8000");
    expect(eq2).toBe("$1,000.40 − $0.60 = $999.80");

    // Exact whole numbers still keep consistent .00 across all 3 terms
    const eq3 = formatConservationEquation("1440.0000", "1000.0000", "440.0000");
    expect(eq3).toBe("$1,440.00 − $1,000.00 = $440.00");
  });

  it("upgrades all 3 terms to 4 decimals when any value has sub-cent precision", () => {
    const eq = formatConservationEquation("0.0005", "0.0002", "0.0003");
    expect(eq).toBe("$0.0005 − $0.0002 = $0.0003");
  });

  it("formats exact USD values consistently regardless of magnitude", () => {
    expect(formatUsdExact("999.99", 2)).toBe("$999.99");
    expect(formatUsdExact("1000.01", 2)).toBe("$1,000.01");
    expect(formatUsdExact("1440.0000", 2)).toBe("$1,440.00");
  });
});
