# TokenPilot — Test Plan

**Version:** 1.0.0 (Phase 11)  
**Last Updated:** 2026-12-22

## 1. Strategy
TokenPilot enforces multi-layer automated verification with strictly `$0` paid testing services:
1. **Unit tests (Vitest):** Pure deterministic cost math (`decimal.js`), 18-model pricing registry, conditional pricing guards, Zod v4 schemas, CSRF/token/rate-limiter security, timeout wrapper, Markdown/JSON exports, and share metadata/OG payload builders.
2. **Integration tests (Vitest + mocked DB / local PostgREST stub):** `POST /api/reports`, `GET/PATCH/DELETE /api/reports/[publicId]`, `POST /api/intake`, immutable pricing snapshot conflicts (`409` + `23505` races), 6-cell public/private access matrix, atomic RPC rollback contract, and failure/recovery paths.
3. **Real PostgreSQL verification (scratch PGlite 0.6.4 / PG 19.0):** Verifies SQL migrations `0001`–`0004`, `is_public` fail-closed conversion, `trg_pricing_snapshots_immutable`, actual multi-row transaction rollback, and `anon`/`authenticated`/`service_role` grants.
4. **Component tests (Vitest + React Testing Library + `jsdom`):** Dashboard KPIs, empty/error/corrupted/blocked `localStorage` states, partial pricing, low-savings state, lazy-loaded chart toggle, `SaveReportPanel`, `SharedReportView`, `UnavailableReportState`, and `ExportActions`.
5. **End-to-end browser tests (Playwright Chromium):** Real production `next start` server at Desktop `1280×800` and Mobile `375×812` covering `/`, `/analyze`, `/results`, `/r/bad!`, `/r/bad!/opengraph-image`, `/icon.svg`, CSP/HSTS headers, keyboard focus, and zero horizontal overflow.
6. **Mobile Lighthouse audit (Chrome headless):** Production `next start` build audited on `/`, `/analyze`, and `/results` against PDF targets (`Perf ≥ 85`, `A11y ≥ 90`, `BP ≥ 90`).

## 2. Out of Scope / Known Untested Environments
- **Hosted Supabase & Live Deployment (`https://token-pilot-blue.vercel.app/`):** Migrations `0001`–`0004`, atomic RPC, public/private sharing, downloads, and Brevo test-inbox email delivery verified live; automated unit/integration tests use controlled mocks for CI repeatability.
- **Live local Ollama binary:** `ollama` is not installed on this workstation; `POST /api/intake` is tested with mocked `fetch` adapters.
- **Meterline CTA & Lead Capture:** Intentionally excluded from submission (`false`).
- **Cross-browser Safari/Firefox matrix:** Playwright runs bundled Chromium (`desktop-1280x800`, `mobile-375x812`).
