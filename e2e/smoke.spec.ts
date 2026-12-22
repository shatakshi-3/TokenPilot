import { expect, test } from "@playwright/test";

const STORAGE_KEY = "tokenpilot:draft:v1";

function parseUsd(text: string): number {
  const cleaned = text.replace(/[$,\s]/g, "").replace("−", "-");
  return Number(cleaned);
}

test.describe("TokenPilot Phase 7 Real-Browser Smoke Test", () => {
  test("empty state -> create workload -> /results -> charts -> edit -> persist -> unavailable pricing", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Start clean on /results and verify honest empty state
    await page.goto("/results");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByText(/No workloads to analyze yet/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Go to Workload Analyzer/i })).toBeVisible();

    const emptyOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(emptyOverflow.scrollWidth).toBeLessThanOrEqual(emptyOverflow.innerWidth);

    // 2. Navigate to /analyze and create a workload line
    await page.getByRole("link", { name: /Go to Workload Analyzer/i }).click();
    await expect(page).toHaveURL(/\/analyze$/);

    await page.getByLabel(/Workload name/i).fill("Support Chatbot");
    await page.getByLabel(/Current AI provider/i).selectOption("openai");
    await page.getByLabel(/Current model/i).selectOption("openai/gpt-6.2-astra");
    await page.getByLabel(/Monthly requests/i).fill("40000");
    await page.getByLabel(/Avg input tokens/i).fill("2000");
    await page.getByLabel(/Avg output tokens/i).fill("500");
    await page.getByLabel(/Max input tokens per request/i).fill("4000");
    await page.getByLabel(/Task category/i).selectOption("chat");
    await page.getByLabel(/Quality requirement/i).selectOption("good enough is fine");
    await page.getByLabel(/Repeated prompt prefix/i).fill("60");
    await page.getByLabel(/Requires low latency/i).check();

    await page.getByRole("button", { name: /Add Workload Line/i }).click();
    await expect(page.getByText("Support Chatbot", { exact: true })).toBeVisible();

    // 3. Navigate to /results
    await page.getByRole("link", { name: /View Results Dashboard/i }).click();
    await expect(page).toHaveURL(/\/results$/);

    // Wait for charts to mount & measure real non-zero SVG bounding boxes
    await expect(page.getByTestId("kpi-baseline")).toHaveText("$1,440.00");
    const kpiOptimizedText = (await page.getByTestId("kpi-optimized").textContent()) ?? "";
    const kpiSavingsText = (await page.getByTestId("kpi-monthly-savings").textContent()) ?? "";
    const kpiPctText = (await page.getByTestId("kpi-savings-pct").textContent()) ?? "";
    const eqText = (await page.getByTestId("conservation-equation").textContent()) ?? "";

    // Verify displayed conservation equation balances mathematically
    const eqParts = eqText.split(/[−=]/).map((part) => parseUsd(part.trim()));
    expect(eqParts).toHaveLength(3);
    expect(Math.abs(eqParts[0]! - eqParts[1]! - eqParts[2]!)).toBeLessThanOrEqual(0.0002);

    // Verify all 4 lazy-loaded Recharts charts render visible SVGs with non-zero dimensions
    await expect(page.locator(".recharts-wrapper > svg.recharts-surface")).toHaveCount(4);
    const chartBoxes = await page
      .locator(".recharts-wrapper > svg.recharts-surface")
      .evaluateAll((svgs) =>
        svgs.map((el) => {
          const rect = el.getBoundingClientRect();
          return { width: Math.round(rect.width), height: Math.round(rect.height) };
        }),
      );
    expect(chartBoxes).toHaveLength(4);
    for (const box of chartBoxes) {
      expect(box.width).toBeGreaterThan(100);
      expect(box.height).toBeGreaterThan(100);
    }

    // Verify interactive Provider -> Model chart toggle
    const modelBtn = page.getByRole("button", { name: /^Model$/i });
    await modelBtn.click();
    await expect(modelBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Spend by Model")).toBeVisible();

    // Verify Meterline card is isolated with NO promo CTA or email textbox
    await expect(page.getByTestId("meterline-illustrative-card")).toBeVisible();
    await expect(page.locator("input[type='email']")).toHaveCount(0);
    await expect(page.getByText(/Book a call/i)).toHaveCount(0);

    // Verify Pricing Transparency version & date
    await expect(page.getByText(/2026-12-21-v4/)).toBeVisible();

    // Verify Phase 8 Save Report Panel shows honest offline fallback without DB
    await expect(page.getByTestId("save-report-panel")).toBeVisible();
    await expect(page.getByTestId("db-unavailable-notice")).toBeVisible();

    // Verify Phase 9 offline export actions render cleanly
    await expect(page.getByTestId("export-actions")).toBeVisible();
    await expect(page.getByRole("button", { name: /Download Markdown/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Download JSON/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Copy Summary/i })).toBeVisible();

    // Check horizontal overflow on /results against EXACT configured viewport width
    const expectedWidth = page.viewportSize()!.width;
    const resultsOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(resultsOverflow.innerWidth).toBe(expectedWidth);
    expect(resultsOverflow.scrollWidth).toBeLessThanOrEqual(expectedWidth);

    // Attach structured telemetry to test output
    console.log(
      `[${testInfo.project.name}] KPI baseline=$1,440.00 optimized=${kpiOptimizedText} savings=${kpiSavingsText} pct=${kpiPctText} eq="${eqText}" charts=${JSON.stringify(chartBoxes)} overflow=${resultsOverflow.scrollWidth}/${resultsOverflow.innerWidth}`,
    );

    // 4. Navigate back to edit & confirm draft persistence across reload
    await page.getByRole("link", { name: /Edit Workloads/i }).click();
    await expect(page).toHaveURL(/\/analyze$/);
    await expect(page.getByText("Support Chatbot", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Support Chatbot", { exact: true })).toBeVisible();

    const analyzeOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(analyzeOverflow.innerWidth).toBe(expectedWidth);
    expect(analyzeOverflow.scrollWidth).toBeLessThanOrEqual(expectedWidth);

    // 5. Verify unavailable-pricing partial state does NOT print ($0.00) next to tokens
    await page.evaluate((key) => {
      const existing = JSON.parse(window.localStorage.getItem(key) || "[]");
      existing.push({
        id: "unlisted-e2e",
        workloadName: "Unlisted Internal Model",
        provider: "openai",
        model: "openai/does-not-exist",
        monthlyRequests: 5000,
        avgInputTokensPerRequest: 1000,
        avgOutputTokensPerRequest: 200,
        taskCategory: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixPercentage: 0,
        batchEligiblePercentage: 0,
        latencySensitive: true,
        privateNotes: "",
      });
      window.localStorage.setItem(key, JSON.stringify(existing));
    }, STORAGE_KEY);

    await page.goto("/results");
    await expect(page.getByTestId("partial-data-banner")).toBeVisible();
    await expect(page.getByText("Pricing unavailable")).toBeVisible();
    // Ensure unavailable line does NOT display ($0.00) beside its token counts
    await expect(page.getByText(/5\.00M tok \(\$0\.00\)/)).toHaveCount(0);

    // Confirm zero runtime console errors or uncaught page errors
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("strict /r/[publicId] returns 404 for invalid IDs, generic noindex metadata, and generic PNG OG fallback", async ({
    page,
  }) => {
    const res = await page.goto("/r/bad!");
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId("shared-report-not_found")).toBeVisible();
    const robotsContents = await page
      .locator("meta[name='robots']")
      .evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(robotsContents.length).toBeGreaterThanOrEqual(1);
    expect(robotsContents.some((c) => c.includes("noindex") && c.includes("nofollow"))).toBe(true);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

    // Verify dynamic next/og PNG fallback executes cleanly with no-store
    const ogRes = await page.request.get("/r/bad!/opengraph-image");
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()["content-type"]).toContain("image/png");
    expect(ogRes.headers()["cache-control"]).toContain("no-store");
    const pngBytes = await ogRes.body();
    expect(pngBytes.length).toBeGreaterThan(1000);
  });

  test("production security headers, app icon, and keyboard focus navigation", async ({
    page,
  }) => {
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    const headers = res?.headers() ?? {};
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
    expect(headers["strict-transport-security"]).toContain("max-age=31536000");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");

    const iconRes = await page.request.get("/icon.svg");
    expect(iconRes.status()).toBe(200);
    expect(iconRes.headers()["content-type"]).toContain("image/svg+xml");

    // Keyboard Tab focus advances cleanly onto the skip link
    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBe("A");
  });
});
