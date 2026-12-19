-- TokenPilot Migration 0001: Initial Schema + Defense-in-Depth RLS
-- Currency: USD exclusively for MVP
-- Authorization Note: SUPABASE_SERVICE_ROLE_KEY bypasses RLS.
--   Therefore, explicit server-side authorization, ownership (manage_token),
--   feature-flag checks, and Zod validation in Route Handlers are the PRIMARY
--   authorization boundary. RLS below is strictly defense in depth.

create extension if not exists pgcrypto;

-- 1. Pricing Snapshots (versioned audit trail of published prices)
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

  line_result jsonb not null,
  created_at timestamptz not null default now()
);

create index idx_workloads_report_id on public.workloads(report_id, sort_order);

-- 4. Safe Public Projection View (security_invoker = true prevents privilege escalation)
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

-- Defense in Depth: Enable RLS and revoke all direct anon/authenticated grants
alter table public.pricing_snapshots enable row level security;
alter table public.reports enable row level security;
alter table public.workloads enable row level security;

revoke all on public.pricing_snapshots from anon, authenticated;
revoke all on public.reports from anon, authenticated;
revoke all on public.workloads from anon, authenticated;
revoke all on public.public_reports from anon, authenticated;
