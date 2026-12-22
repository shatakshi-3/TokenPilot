-- TokenPilot Migration 0004: Atomic Report + Workloads Creation RPC
-- Preserves 0001_initial_schema.sql, 0002_leads_disabled.sql, and
-- 0003_phase8_report_hardening.sql untouched.
--
-- Purpose:
-- Replace multi-request report + workloads inserts (and non-atomic compensating
-- delete) with a single PostgreSQL transaction via RPC. If ANY workload row
-- fails validation or constraints, PostgreSQL automatically rolls back both
-- the public.reports row and all public.workloads rows.
--
-- Security:
-- - SECURITY INVOKER (never escalates privileges).
-- - EXECUTE revoked from PUBLIC, anon, authenticated; granted ONLY to service_role.
-- - Returns explicit non-sensitive JSONB fields (never returns internal id or
--   manage_token_hash).

create or replace function public.create_report_with_workloads(
  p_report jsonb,
  p_workloads jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_report public.reports%rowtype;
  v_workload_count int;
begin
  if p_report is null or jsonb_typeof(p_report) <> 'object' then
    raise exception 'p_report must be a JSON object' using errcode = '22023';
  end if;

  if p_workloads is null or jsonb_typeof(p_workloads) <> 'array' then
    raise exception 'p_workloads must be a JSON array' using errcode = '22023';
  end if;

  v_workload_count := jsonb_array_length(p_workloads);
  if v_workload_count < 1 or v_workload_count > 25 then
    raise exception 'p_workloads must contain between 1 and 25 items' using errcode = '22023';
  end if;

  -- Insert report (single transaction with workloads below)
  insert into public.reports (
    public_id,
    manage_token_hash,
    title,
    currency,
    baseline_monthly_cost,
    optimized_monthly_cost,
    monthly_savings,
    annual_savings,
    savings_percentage,
    committed_discount_pct,
    committed_scenario_monthly_cost,
    committed_scenario_savings,
    savings_tier,
    summary_breakdown,
    pricing_version,
    is_public,
    has_unverified_models
  ) values (
    p_report->>'public_id',
    p_report->>'manage_token_hash',
    coalesce(p_report->>'title', 'LLM Cost Analysis'),
    coalesce(p_report->>'currency', 'USD'),
    (p_report->>'baseline_monthly_cost')::numeric(14,4),
    (p_report->>'optimized_monthly_cost')::numeric(14,4),
    (p_report->>'monthly_savings')::numeric(14,4),
    (p_report->>'annual_savings')::numeric(14,4),
    (p_report->>'savings_percentage')::numeric(6,2),
    coalesce((p_report->>'committed_discount_pct')::numeric(5,2), 20.00),
    (p_report->>'committed_scenario_monthly_cost')::numeric(14,4),
    (p_report->>'committed_scenario_savings')::numeric(14,4),
    p_report->>'savings_tier',
    p_report->'summary_breakdown',
    p_report->>'pricing_version',
    coalesce((p_report->>'is_public')::boolean, false),
    coalesce((p_report->>'has_unverified_models')::boolean, false)
  )
  returning * into v_report;

  -- Insert all workloads in the exact same transaction.
  -- Any CHECK / NOT NULL / type failure aborts and rolls back v_report too.
  insert into public.workloads (
    report_id,
    sort_order,
    workload_name,
    provider,
    model,
    monthly_requests,
    input_tokens_per_request,
    output_tokens_per_request,
    max_input_tokens_per_request,
    long_context_request_share_pct,
    task_category,
    quality_requirement,
    repeated_prefix_percentage,
    batch_eligible_percentage,
    latency_sensitive,
    custom_input_price_per_1m,
    custom_output_price_per_1m,
    private_notes,
    line_result
  )
  select
    v_report.id,
    (elem.item->>'sort_order')::int,
    elem.item->>'workload_name',
    elem.item->>'provider',
    elem.item->>'model',
    (elem.item->>'monthly_requests')::bigint,
    (elem.item->>'input_tokens_per_request')::int,
    (elem.item->>'output_tokens_per_request')::int,
    nullif(elem.item->>'max_input_tokens_per_request', '')::int,
    nullif(elem.item->>'long_context_request_share_pct', '')::numeric(5,2),
    elem.item->>'task_category',
    elem.item->>'quality_requirement',
    coalesce((elem.item->>'repeated_prefix_percentage')::numeric(5,2), 0),
    coalesce((elem.item->>'batch_eligible_percentage')::numeric(5,2), 0),
    coalesce((elem.item->>'latency_sensitive')::boolean, false),
    nullif(elem.item->>'custom_input_price_per_1m', '')::numeric(12,6),
    nullif(elem.item->>'custom_output_price_per_1m', '')::numeric(12,6),
    nullif(elem.item->>'private_notes', ''),
    coalesce(elem.item->'line_result', '{}'::jsonb)
  from jsonb_array_elements(p_workloads) as elem(item);

  -- Return explicit non-sensitive projection (omits internal id and manage_token_hash)
  return jsonb_build_object(
    'public_id', v_report.public_id,
    'title', v_report.title,
    'currency', v_report.currency,
    'baseline_monthly_cost', v_report.baseline_monthly_cost,
    'optimized_monthly_cost', v_report.optimized_monthly_cost,
    'monthly_savings', v_report.monthly_savings,
    'annual_savings', v_report.annual_savings,
    'savings_percentage', v_report.savings_percentage,
    'committed_discount_pct', v_report.committed_discount_pct,
    'committed_scenario_monthly_cost', v_report.committed_scenario_monthly_cost,
    'committed_scenario_savings', v_report.committed_scenario_savings,
    'savings_tier', v_report.savings_tier,
    'summary_breakdown', v_report.summary_breakdown,
    'pricing_version', v_report.pricing_version,
    'is_public', v_report.is_public,
    'has_unverified_models', v_report.has_unverified_models,
    'created_at', v_report.created_at,
    'updated_at', v_report.updated_at
  );
end;
$$;

revoke all on function public.create_report_with_workloads(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_report_with_workloads(jsonb, jsonb) to service_role;
