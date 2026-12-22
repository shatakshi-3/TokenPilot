-- TokenPilot Migration 0003: Phase 8 Report Hardening
-- Preserves 0001_initial_schema.sql and 0002_leads_disabled.sql untouched.
--
-- Conditions addressed:
-- 1. Existing report visibility: Changing the column default alone does NOT
--    change existing rows. Because 0001 defaulted is_public = true without
--    recording explicit publishing consent, this migration fails closed by
--    setting all existing rows to is_public = false before changing the default.
--    NOTE FOR OPERATORS: If running against a database that contains
--    intentionally published reports, audit those rows and re-enable sharing
--    explicitly (via owner manage_token PATCH or an audited SQL statement)
--    after applying this migration.
-- 2. Phase 6 conditional-pricing columns added to public.workloads so saved
--    private reports faithfully preserve maxInputTokensPerRequest,
--    longContextRequestSharePct, and user-supplied custom USD pricing.
-- 3. Immutable pricing snapshots: content_hash + BEFORE UPDATE trigger block
--    silent overwrites of historical pricing_version entries.

-- 1. Fail-closed visibility migration for existing rows + private default
update public.reports
set is_public = false
where is_public = true;

alter table public.reports
  alter column is_public set default false;

-- 2. Phase 6 conditional-pricing & custom-override columns on workloads
alter table public.workloads
  add column if not exists max_input_tokens_per_request int
    check (
      max_input_tokens_per_request is null
      or (max_input_tokens_per_request >= 0 and max_input_tokens_per_request <= 2000000)
    ),
  add column if not exists long_context_request_share_pct numeric(5,2)
    check (
      long_context_request_share_pct is null
      or long_context_request_share_pct between 0 and 100
    ),
  add column if not exists custom_input_price_per_1m numeric(12,6)
    check (
      custom_input_price_per_1m is null
      or custom_input_price_per_1m between 0 and 10000
    ),
  add column if not exists custom_output_price_per_1m numeric(12,6)
    check (
      custom_output_price_per_1m is null
      or custom_output_price_per_1m between 0 and 10000
    );

alter table public.workloads
  add constraint chk_workloads_max_gte_avg_input
    check (
      max_input_tokens_per_request is null
      or max_input_tokens_per_request >= input_tokens_per_request
    ),
  add constraint chk_workloads_custom_price_pair
    check (
      (custom_input_price_per_1m is null) = (custom_output_price_per_1m is null)
    );

-- 3. Immutable pricing_snapshots (content hash + update rejection trigger)
alter table public.pricing_snapshots
  add column if not exists content_hash text
    check (content_hash is null or content_hash ~ '^[a-f0-9]{64}$');

create or replace function public.prevent_pricing_snapshot_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'pricing_snapshots rows are immutable; bump pricing_version instead of updating %', old.pricing_version;
end;
$$;

drop trigger if exists trg_pricing_snapshots_immutable on public.pricing_snapshots;
create trigger trg_pricing_snapshots_immutable
  before update on public.pricing_snapshots
  for each row execute function public.prevent_pricing_snapshot_mutation();

-- 4. Re-affirm defense-in-depth revocations
revoke all on public.pricing_snapshots from anon, authenticated;
revoke all on public.reports from anon, authenticated;
revoke all on public.workloads from anon, authenticated;
revoke all on public.public_reports from anon, authenticated;
