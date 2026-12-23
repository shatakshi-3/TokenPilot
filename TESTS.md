# TokenPilot — Test Catalog (`TESTS.md`)

> Exact test inventory aligned with the assignment PDF (`min 8 tests` — **87 automated Vitest tests + 6 Playwright E2E tests**).

| # | Test Suite / File | Focus | Count |
| :--- | :--- | :--- | ---: |
| 1 | `src/tests/unit/cost-engine.test.ts` | Baseline math, decimal precision, downgrade tier rules, caching write premiums, batch latency gate, routing splits, non-double-counting conservation invariant, committed capacity isolation, zero/large edges, missing pricing | 10 |
| 2 | `src/tests/unit/validation.test.ts` | Workload Zod v4 bounds, custom price pair rules, negative/oversized rejection | 5 |
| 3 | `src/tests/unit/pricing-registry.test.ts` | 6 providers × 3 tiers = 18 models, unique IDs, USD currency, HTTPS provenance URLs, end-to-end math | 4 |
| 4 | `src/tests/unit/phase6-audit.test.ts` | All 18 real models × 6 tasks conservation checks, hand-calculated provider math (Anthropic, OpenAI, Groq, Gemini, Mistral, DeepSeek), stacking gates, malformed-record safety, snapshot immutability | 9 |
| 5 | `src/tests/unit/phase6-conditional.test.ts` | Per-request `maxInputTokensPerRequest` / `longContextRequestSharePct`, OpenAI `2×/1.5×`, Haiku `5×`, DeepSeek UTC peak/off-peak transitions & recurring/mixed blocking, Gemini storage caveat, strict Mistral regional config | 8 |
| 6 | `src/tests/unit/format.test.ts` | Fractional USD formatting around `$1,000`, consistent conservation-equation display precision | 3 |
| 7 | `src/tests/unit/intake.test.ts` | Ollama JSON extraction, markdown fence stripping, malformed/schema-invalid rejection, loopback SSRF + userinfo rejection, timeout/500/unreachable handling, CSRF (`403`), `Content-Type` (`415`), multi-byte UTF-8 size cap (`413`), rate limiting | 8 |
| 8 | `src/tests/unit/security-reports.test.ts` | 256-bit CSPRNG tokens, SHA-256 + `timingSafeEqual`, scoped `HttpOnly`/`SameSite=Lax`/`Secure` cookies, duplicate cookie-tossing rejection, strict `parseExactOrigin` CSRF + `Referer` fallback, validation stripping forged totals/owner IDs, `SlidingWindowRateLimiter` strict `maxEntries` cap, `getClientIp` precedence, `createTimeoutFetch` abort | 15 |
| 9 | `src/tests/integration/reports-api.test.ts` | Server-side recomputation, private-by-default creation, immutable snapshots + `23505` races, full 6-cell public/private access matrix, poisoned PII allowlisting, atomic RPC rollback (`0` orphans), `DELETE` ownership + cookie clear, `GET`/`POST`/`PATCH`/`DELETE` rate limits, DB failure/recovery | 6 |
| 10 | `src/tests/unit/export-and-share.test.ts` | `resolvePublicReportState` (`public`, `not_found`, `database_unavailable`), PII stripping, `noindex` metadata strictly from `NEXT_PUBLIC_SITE_URL`, OG payload isolation, Markdown escaping, allowlisted JSON, conservation consistency | 6 |
| 11 | `src/tests/components/dashboard.test.tsx` | Empty/error/corrupted/blocked `localStorage` states, KPI totals & Meterline isolation, zero-savings state, partial pricing & unqualified caveats, async lazy-loaded `SpendCharts` keyboard toggle | 7 |
| 12 | `src/tests/components/save-report-panel.test.tsx` | Offline DB fallback, private-by-default save with non-secret `localStorage` index, `PATCH` public toggle showing `Open Share Link` / `Copy Link`, inline delete confirmation | 3 |
| 13 | `src/tests/components/shared-report.test.tsx` | `SharedReportView` sanitization & disclaimers (no promo CTA / no email form), `UnavailableReportState` (`not_found` & `database_unavailable`), `ExportActions` (MD/JSON/Print/Copy) | 3 |
| 14 | `src/tests/unit/brevo-email.test.ts` | Mocked Brevo API acceptance, missing key, invalid/injection email, private report/missing/unauth rejection, CSRF, rate limit, Brevo 400/401/429/5xx, timeout, feature flag, `EMAIL_TEST_RECIPIENT` test mode, zero secret/PII leakage | 11 |
| 15 | `e2e/smoke.spec.ts` (Playwright × 2 viewports) | Full `/results → /analyze → /results` flow with lazy Recharts SVGs, conservation equation, draft persistence, unavailable pricing; `/r/bad!` HTTP `404` + `noindex` + generic PNG `no-store`; CSP/HSTS headers, `/icon.svg`, keyboard `Tab` focus | 6 |

**Total Automated Tests:** `98` Vitest + `6` Playwright E2E = **`104` automated tests**.

> **Note on Transactional Email Tests:** `brevo-email.test.ts` exercises mocked Brevo HTTP calls (`fetchImpl`). Live Brevo API acceptance and real inbox delivery are not tested by the automated suite.
