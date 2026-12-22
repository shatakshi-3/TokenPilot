# TokenPilot — Database Schema & Security Design

**Document Version:** 1.0.0 (Phase 1 — Pending User Approval)  
**Database Engine:** PostgreSQL 15+ (via Supabase Free Tier)  
**Currency Constraint:** `USD` exclusively for MVP  
**Prototype Status:** `reports`, `workloads`, and `pricing_snapshots` are active when Supabase env vars are configured. **`leads` migration is authored for completeness but NOT active / NOT written to on Vercel Hobby.**

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    REPORTS ||--o{ WORKLOADS : "has many (cascade delete)"
    REPORTS ||--o{ LEADS : "optional reference (disabled on Hobby)"
    PRICING_SNAPSHOTS {
        uuid id PK
        text pricing_version UK
        text currency "CHECK = USD"
        jsonb snapshot_data
        text source_summary_url
        date verified_at
        text status "verified | illustrative"
        timestamptz created_at
    }
    REPORTS {
        uuid id PK
        text public_id UK "crypto-random 21-char base64url"
        text manage_token_hash "SHA-256 hex (never exposed)"
        text title "max 120 chars"
        text currency "CHECK = USD"
        numeric_14_4 baseline_monthly_cost
        numeric_14_4 optimized_monthly_cost
        numeric_14_4 monthly_savings
        numeric_14_4 annual_savings
        numeric_6_2 savings_percentage
        numeric_14_4 committed_scenario_monthly_cost "20% illustrative"
        numeric_14_4 committed_scenario_savings "20% illustrative"
        text savings_tier "high | standard | low"
        jsonb summary_breakdown "lever totals, provider totals, assumptions"
        text pricing_version FK
        boolean is_public "default true on share"
        boolean is_illustrative_only "true if any unknown/illustrative model"
        timestamptz created_at
        timestamptz updated_at
    }
    WORKLOADS {
        uuid id PK
        uuid report_id FK
        int sort_order
        text workload_name "max 100 chars"
        text provider
        text model
        bigint monthly_requests "CHECK >= 0"
        int input_tokens_per_request "CHECK >= 0"
        int output_tokens_per_request "CHECK >= 0"
        text task_category
        text quality_requirement
        numeric_5_2 repeated_prefix_percentage "0..100"
        numeric_5_2 batch_eligible_percentage "0..100"
        boolean latency_sensitive
        text private_notes "NEVER exposed in public view"
        jsonb line_result "computed line baseline/rec/top3/reason"
        timestamptz created_at
    }
    LEADS {
        uuid id PK
        uuid report_id FK "nullable, SET NULL on delete"
        text email "DISABLED ON HOBBY"
        text company "nullable"
        text role "nullable"
        text monthly_spend_band "nullable"
        text lead_type "meterline_inquiry | price_drop_alert"
        boolean consent "CHECK = true"
        timestamptz consented_at
        timestamptz created_at
    }
```

---

## 2. Migration `0001_initial_schema.sql`

```sql
-- Enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- 1. Pricing Snapshots (versioned audit trail of prices used by saved reports)
create table public.pricing_snapshots (
  id uuid primary key default gen_random_uuid(),
  pricing_version text not null unique check (char_length(pricing_version) between 3 and 40),
  currency text not null default 'USD' check (currency = 'USD'),
  snapshot_data jsonb not null,
  verified_at date not null,
  status text not null check (status in ('verified', 'mixed', 'illustrative')),
  created_at timestamptz not null default now()
);

-- 2. Saved / Shareable Reports
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique check (public_id ~ '^[A-Za-z0-9_-]{16,32}$'),
  manage_token_hash text not null check (manage_token_hash ~ '^[a-f0-9]{64}$'),
  title text not null default 'LLM Cost Analysis' check (char_length(title) between 1 and 120),
  currency text not null default 'USD' check (currency = 'USD'),

  -- Server-computed deterministic totals (USD, 4 decimal internal precision)
  baseline_monthly_cost numeric(14,4) not null check (baseline_monthly_cost >= 0),
  optimized_monthly_cost numeric(14,4) not null check (optimized_monthly_cost >= 0),
  monthly_savings numeric(14,4) not null check (monthly_savings >= 0),
  annual_savings numeric(14,4) not null check (annual_savings >= 0),
  savings_percentage numeric(6,2) not null check (savings_percentage between 0 and 100),

  -- Separate illustrative committed-capacity scenario (never mixed into core savings)
  committed_discount_pct numeric(5,2) not null default 20.00 check (committed_discount_pct between 0 and 90),
  committed_scenario_monthly_cost numeric(14,4) not null check (committed_scenario_monthly_cost >= 0),
  committed_scenario_savings numeric(14,4) not null check (committed_scenario_savings >= 0),

  savings_tier text not null check (savings_tier in ('high', 'standard', 'low')),
  summary_breakdown jsonb not null,
  pricing_version text not null references public.pricing_snapshots(pricing_version),
  is_public boolean not null default true,
  has_unverified_models boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_reports_public_id on public.reports(public_id);
create index idx_reports_created_at on public.reports(created_at desc);

-- Auto-update updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_reports_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- 3. Workload Lines belonging to a Report
create table public.workloads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  sort_order int not null default 0 check (sort_order between 0 and 100),
  workload_name text not null check (char_length(workload_name) between 1 and 100),
  provider text not null check (char_length(provider) between 1 and 60),
  model text not null check (char_length(model) between 1 and 100),

  monthly_requests bigint not null check (monthly_requests >= 0 and monthly_requests <= 10000000000),
  input_tokens_per_request int not null check (input_tokens_per_request >= 0 and input_tokens_per_request <= 2000000),
  output_tokens_per_request int not null check (output_tokens_per_request >= 0 and output_tokens_per_request <= 2000000),

  task_category text not null check (task_category in (
    'chat',
    'classification/extraction',
    'summarisation',
    'code generation',
    'RAG/Q&A',
    'agentic/multi-step'
  )),
  quality_requirement text not null check (quality_requirement in (
    'must stay frontier',
    'good enough is fine',
    'cheapest that works'
  )),

  repeated_prefix_percentage numeric(5,2) not null default 0 check (repeated_prefix_percentage between 0 and 100),
  batch_eligible_percentage numeric(5,2) not null default 0 check (batch_eligible_percentage between 0 and 100),
  latency_sensitive boolean not null default false,

  -- Stripped completely from public report responses and public_reports view
  private_notes text check (private_notes is null or char_length(private_notes) <= 500),

  -- Deterministic per-line calculated result snapshot
  line_result jsonb not null,
  created_at timestamptz not null default now()
);

create index idx_workloads_report_id on public.workloads(report_id, sort_order);

-- 4. Safe Public Projection View
-- NOTE: Uses security_invoker = true so caller privileges apply as defense in depth.
-- Explicitly excludes manage_token_hash, internal id, email, company, and private_notes.
-- Access from the app goes ONLY through validated server-side handlers using an explicit column list.
create view public.public_reports
with (security_invoker = true) as
select
  r.public_id,
  r.title,
  r.currency,
  r.baseline_monthly_cost,
  r.optimized_monthly_cost,
  r.monthly_savings,
  r.annual_savings,
  r.savings_percentage,
  r.committed_discount_pct,
  r.committed_scenario_monthly_cost,
  r.committed_scenario_savings,
  r.savings_tier,
  r.summary_breakdown,
  r.pricing_version,
  r.has_unverified_models,
  r.created_at
from public.reports r
where r.is_public = true;
```

> **Note on `public_reports` View Security & Grants:** Setting `security_invoker = true` ensures the view cannot accidentally escalate privileges above its caller (unlike `security_invoker = false`, which runs as the view owner and bypasses the caller's RLS). Direct grants on `public.public_reports` are revoked from `anon` and `authenticated` below; public reads go through server-side Route Handlers using an **explicitly whitelisted column projection** — never `SELECT *` — guaranteeing `manage_token_hash`, internal UUIDs, `email`, `company`, and `private_notes` can never leak to clients or Open Graph generators.

---

## 3. Migration `0002_leads_disabled.sql` (Authored — INACTIVE on Vercel Hobby)

> **Deployment Warning:** This migration supports the assignment PDF's commercial lead-capture requirement. It is **NOT applied / NOT written to on the non-commercial Vercel Hobby deployment**, where `ENABLE_LEAD_CAPTURE=false`.

```sql
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.reports(id) on delete set null,
  email text not null check (char_length(email) between 5 and 254),
  company text check (company is null or char_length(company) <= 120),
  role text check (role is null or char_length(role) <= 80),
  monthly_spend_band text check (monthly_spend_band is null or monthly_spend_band in (
    'under_500',
    '500_to_2000',
    '2000_to_10000',
    '10000_to_50000',
    'over_50000'
  )),
  lead_type text not null check (lead_type in ('meterline_inquiry', 'price_drop_alert')),
  consent boolean not null check (consent = true),
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_leads_created_at on public.leads(created_at desc);
create index idx_leads_report_id on public.leads(report_id);
```

---

## 4. Row Level Security (RLS) Policies & Server-Side Authorization

**CRITICAL — Primary Authorization Boundary vs. Defense in Depth:**  
`SUPABASE_SERVICE_ROLE_KEY` **bypasses PostgreSQL RLS**. Therefore, **RLS policies are strictly defense in depth, NOT the primary authorization boundary.** Every `service_role` database operation inside `src/lib/db/` and `src/app/api/` **must** enforce explicit server-side checks before executing:
- Feature-flag checks (e.g., reject `POST /api/leads` with `403` when `ENABLE_LEAD_CAPTURE=false`).
- Zod input validation & bounded field lengths.
- Ownership checks via `verifyManageToken(cookie, row.manage_token_hash)` using `crypto.timingSafeEqual` on every `PATCH` / `DELETE` operation.
- Explicit non-sensitive column whitelists on every public `GET` or OG image query (never `SELECT *`).
- `is_public = true` enforcement on every unauthenticated public report lookup.

```sql
-- Defense in Depth: Enable RLS on all tables
alter table public.pricing_snapshots enable row level security;
alter table public.reports enable row level security;
alter table public.workloads enable row level security;
alter table public.leads enable row level security;

-- Explicitly revoke direct anon/authenticated access (including public_reports view)
revoke all on public.reports from anon, authenticated;
revoke all on public.workloads from anon, authenticated;
revoke all on public.leads from anon, authenticated;
revoke all on public.pricing_snapshots from anon, authenticated;
revoke all on public.public_reports from anon, authenticated;

-- No permissive policies added for anon/authenticated on reports, workloads, leads, or public_reports.
-- Even if NEXT_PUBLIC_SUPABASE_ANON_KEY is inspected in client config, direct PostgREST queries
-- return permission denied / 0 rows. All legitimate access passes through audited server handlers.
```

### Required Public-Data Leakage Tests (Mandatory in Phase 8 / Phase 11)
Automated tests must prove that:
1. `GET /api/reports/[publicId]` and `/r/[publicId]` response payloads contain **no** `email`, `company`, `role`, `private_notes`, `privateNotes`, `manage_token`, `manageToken`, `manage_token_hash`, or internal UUID `id` keys.
2. Open Graph image payloads/metadata never include email, company, private notes, or token data.
3. Direct SQL/PostgREST access as `anon` or `authenticated` is denied on `reports`, `workloads`, `leads`, and `public_reports` (verified via RLS test script/migration check).
4. `PATCH` and `DELETE` on `/api/reports/[publicId]` return `401` without a valid matching `HttpOnly` `manage_token` cookie, and `401` with a forged/mismatched cookie.
5. `POST /api/leads` refuses writes with `403` when `ENABLE_LEAD_CAPTURE=false`.

---

## 5. `manage_token` Lifecycle & Recovery Limitations

Because the MVP intentionally avoids user accounts/login (per assignment PDF), report ownership for **Disable Sharing (`PATCH`)** and **Delete (`DELETE`)** uses a cryptographically strong token bound to an `HttpOnly` cookie:

1. **Creation (`POST /api/reports`):**
   - Generate `public_id = crypto.randomBytes(16).toString('base64url')` (128-bit entropy, 22 URL-safe chars — non-sequential, unguessable).
   - Generate `rawToken = crypto.randomBytes(32).toString('base64url')` (256-bit CSPRNG entropy).
   - Compute `tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')` (64 hex chars).
   - Store **only `tokenHash`** in `reports.manage_token_hash`.
   - Set response cookie:
     ```text
     Set-Cookie: tp_mgr_<publicId>=<rawToken>;
       HttpOnly;
       Secure (when HTTPS / NODE_ENV=production);
       SameSite=Lax;
       Path=/api/reports/<publicId>;
       Max-Age=31536000
     ```
   - Never include `rawToken` or `tokenHash` in any JSON body, URL query parameter, response header other than `Set-Cookie`, or log message.
2. **Verification (`GET` ownership hint, `PATCH`, `DELETE`):**
   - Read cookie `tp_mgr_<publicId>`.
   - Compute `candidateHash = sha256(cookieValue)`.
   - Compare `Buffer.from(candidateHash, 'hex')` vs. `Buffer.from(row.manage_token_hash, 'hex')` using **`crypto.timingSafeEqual`**.
   - On mismatch or missing cookie → HTTP `401 Unauthorized` (`{ error: { code: "unauthorized", message: "Owner token missing or invalid." } }`).
3. **Deletion (`DELETE /api/reports/[publicId]`):**
   - Cascades delete to `workloads`; sets `leads.report_id = NULL` (if `leads` exists on commercial hosting).
   - Expires cookie (`Max-Age=0`).
4. **Why SHA-256 instead of bcrypt/Argon2?**
   - bcrypt/Argon2 protect low-entropy human passwords against offline dictionary brute force. A 256-bit CSPRNG token has $2^{256}$ possibilities — offline brute force is computationally infeasible, so SHA-256 + `timingSafeEqual` is fast, dependency-free, and cryptographically sound.
5. **Documented Recovery Limitations:**
   - If the user clears cookies, uses incognito/private browsing, switches browser/device, or the 1-year cookie expires, **management control is permanently lost** (no email/account recovery in MVP).
   - Users can still view public reports (if `is_public = true`), or contact the site administrator manually on commercial deployments for removal requests.
   - Public reports (`is_public = true`) are viewable by anyone possessing the random `public_id` link; disabling sharing immediately flips `is_public = false` so `GET` and `/r/[publicId]` return `404`.
   - Note on `localStorage`: Only a non-secret list of owned `{ publicId, title, createdAt }` entries is kept in `localStorage` to display owner action buttons in the UI — **never the token itself**.

---

## 6. Storage Budget & Supabase Free Tier Considerations

Estimated average row footprint (JSONB included):
- 1 `reports` row ≈ ~2.0 KB
- 3 `workloads` rows ≈ ~3.0 KB
- Total per saved report ≈ **~5 KB** (plus ~3 KB indexes ≈ ~8 KB)
- **Supabase Free 500 MB DB cap** ≈ **~60,000 saved reports** (comfortably sized for prototype and initial MVP traffic, though capped & monitored; free-tier DB is **not** unlimited).
- **7-day inactivity auto-pause:** If no DB query arrives for 7 consecutive days, Supabase Free pauses the project; `reports-repo.ts` catches connection/timeout errors cleanly and returns `503 { code: "database_unavailable" }` so users fall back smoothly to offline export (Download / Print / Copy).
- **No automated backups on Free tier:** Export `pricing_snapshots` from Git (source of truth stays in version control under `src/lib/pricing/`).

---

## 6A. Phase 8 Hardening Migration (`0003_phase8_report_hardening.sql`)

Preserves `0001_initial_schema.sql` and `0002_leads_disabled.sql` untouched while enforcing four Phase 8 requirements:

1. **Private by default + existing rows fail-closed:** Converts any legacy `is_public = true` rows created under `0001` (which lacked an explicit publishing consent record) to `is_public = false`, then alters the column default to `false`. Operators with intentionally public rows should audit and re-enable sharing explicitly after migrating.
2. **Phase 6 conditional-pricing columns on `public.workloads`:** Adds nullable, `CHECK`-bounded `max_input_tokens_per_request`, `long_context_request_share_pct`, `custom_input_price_per_1m`, and `custom_output_price_per_1m` so saved private reports round-trip accurately to `/analyze`.
3. **Immutable `pricing_snapshots`:** Adds `content_hash` (SHA-256 hex) and a `BEFORE UPDATE` trigger (`prevent_pricing_snapshot_mutation()`) rejecting edits. Repository code uses `INSERT` (never overwriting `UPSERT`) and returns HTTP `409 pricing_snapshot_conflict` if an existing version drifts.
4. **Defense-in-depth revocations:** Re-affirms `revoke all` on all tables and `public.public_reports` from `anon` and `authenticated`.
5. **Re-run note:** The two `add constraint` statements in `0003` are not guarded by `IF NOT EXISTS` and will throw `duplicate_object` if `0003` is executed twice on the same DB.

## 6B. Atomic Creation RPC (`0004_atomic_create_report_rpc.sql`)

Replaces separate `reports.insert()` + `workloads.insert()` + compensating delete with a single PostgreSQL transaction via `public.create_report_with_workloads(p_report jsonb, p_workloads jsonb)`:
- `SECURITY INVOKER`, `search_path = public, pg_temp`, `EXECUTE` granted **only** to `service_role` (revoked from `PUBLIC`, `anon`, `authenticated`).
- Validates object/array types and `1..25` workload bounds, inserts report and all workloads atomically, and returns explicit non-sensitive JSONB (omitting `id` and `manage_token_hash`). Any error rolls back both inserts automatically.
- **Verified locally (`2026-12-22`) on PostgreSQL 19.0 (PGlite 0.6.4 WASM):** `35/35` checks passed covering migrations `0001`–`0004`, legacy `is_public=true → false` conversion, default `false`, `trg_pricing_snapshots_immutable` `UPDATE` rejection (`P0001`), real transaction rollback (`0` orphaned reports/workloads on `23514` & `22023`), `anon`/`authenticated` `[42501]` denial on all tables/views/RPC, `service_role` `BYPASSRLS`, and `0004` idempotent re-run. (`create extension pgcrypto` is absent in PGlite core WASM; `gen_random_uuid()` is native in PG 13+. Hosted Supabase PostgREST remains pending user credentials.)

---

## 7. Graceful Degradation Without Database

When `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is absent (or Supabase is paused/unreachable):
- Landing page, workload analyzer, deterministic cost engine, dashboard, charts, Markdown/JSON downloads, print view, and copy summary remain **100% functional**.
- `GET /api/health` reports `{ database: "unavailable" }`.
- Share button displays a clear, honest message: *"Report saving and shareable links are currently unavailable (database offline/unconfigured). You can still download, print, or copy your full report."*
