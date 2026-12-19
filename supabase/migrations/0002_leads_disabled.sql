-- TokenPilot Migration 0002: Leads Table (Authored — DISABLED on Vercel Hobby)
--
-- DEPLOYMENT WARNING:
-- Do NOT activate or write to this table on the personal, non-commercial
-- Vercel Hobby deployment. ENABLE_LEAD_CAPTURE must remain false until
-- migrated to commercially eligible hosting with published legal/privacy terms.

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

-- Defense in Depth: Default-deny RLS for all client roles
alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;
