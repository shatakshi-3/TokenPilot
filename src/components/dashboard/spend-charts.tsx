"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatUsd, type PortfolioReport } from "@/lib/cost-engine";

interface SpendChartsProps {
  report: PortfolioReport;
}

function toNum(decimalStr: string): number {
  const n = Number(decimalStr);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : 0;
}

function formatAxisUsd(val: number): string {
  if (val >= 1000) return `$${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k`;
  return `$${val}`;
}

export function SpendCharts({ report }: SpendChartsProps) {
  const [groupBy, setGroupBy] = useState<"provider" | "model">("provider");

  if (report.pricedWorkloadCount === 0) {
    return null;
  }

  const workloadData = report.spendByWorkload.map((entry) => ({
    name: entry.label.length > 22 ? `${entry.label.slice(0, 20)}…` : entry.label,
    fullName: entry.label,
    baseline: toNum(entry.baselineMonthlyCostUsd),
    optimized: toNum(entry.optimizedMonthlyCostUsd),
  }));

  const breakdownSource =
    groupBy === "provider" ? report.spendByProvider : report.spendByModel;
  const groupData = breakdownSource.map((entry) => ({
    name: entry.label.length > 22 ? `${entry.label.slice(0, 20)}…` : entry.label,
    fullName: entry.label,
    baseline: toNum(entry.baselineMonthlyCostUsd),
    optimized: toNum(entry.optimizedMonthlyCostUsd),
  }));

  const tokenSplitData = [
    {
      name: "Input tokens",
      cost: toNum(report.totals.baselineInputCostUsd),
      fill: "#2563EB",
    },
    {
      name: "Output tokens",
      cost: toNum(report.totals.baselineOutputCostUsd),
      fill: "#0F172A",
    },
  ];

  const leverData = [
    {
      name: "Model / routing",
      savings: toNum(report.leverContributions.modelOptimizationUsd),
      fill: "#2563EB",
    },
    {
      name: "Prompt caching",
      savings: toNum(report.leverContributions.promptCachingUsd),
      fill: "#059669",
    },
    {
      name: "Batch pricing",
      savings: toNum(report.leverContributions.batchProcessingUsd),
      fill: "#0284C7",
    },
  ];

  return (
    <section aria-labelledby="cost-breakdown-heading" className="space-y-4">
      <div>
        <h2
          id="cost-breakdown-heading"
          className="text-lg font-semibold tracking-tight text-navy"
        >
          Cost Breakdown
        </h2>
        <p className="text-xs text-muted-foreground">
          All chart values reflect deterministic USD estimates from the current
          workload draft (never mock data).
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Chart 1: Current vs Optimized by Workload */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Spend by Workload (Current vs. Optimized)
            </CardTitle>
            <CardDescription className="text-xs">
              Monthly USD estimates per workload line.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <figure
              role="img"
              aria-label={`Bar chart comparing baseline and optimized monthly spend across ${workloadData.length} workload lines. Total baseline ${formatUsd(report.totals.baselineMonthlyCostUsd)}, optimized ${formatUsd(report.totals.optimizedMonthlyCostUsd)}.`}
            >
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={workloadData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis tickFormatter={formatAxisUsd} tick={{ fontSize: 11, fill: "#475569" }} width={52} />
                    <Tooltip
                      formatter={(value) => formatUsd(Number(value ?? 0))}
                      contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#CBD5E1" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="baseline" name="Current USD" fill="#0F172A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="optimized" name="Optimized USD" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                {workloadData
                  .map(
                    (d) =>
                      `${d.fullName}: baseline ${formatUsd(d.baseline)}, optimized ${formatUsd(d.optimized)}`,
                  )
                  .join("; ")}
              </figcaption>
            </figure>
          </CardContent>
        </Card>

        {/* Chart 2: Spend by Provider / Model */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-2">
            <div>
              <CardTitle className="text-sm font-semibold">
                Spend by {groupBy === "provider" ? "Provider" : "Model"}
              </CardTitle>
              <CardDescription className="text-xs">
                Toggle between provider-level and model-level aggregation.
              </CardDescription>
            </div>
            <div
              role="group"
              aria-label="Chart grouping"
              className="inline-flex rounded-lg border border-border bg-surface-muted p-0.5 text-xs"
            >
              <button
                type="button"
                aria-pressed={groupBy === "provider"}
                onClick={() => setGroupBy("provider")}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  groupBy === "provider"
                    ? "bg-surface text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Provider
              </button>
              <button
                type="button"
                aria-pressed={groupBy === "model"}
                onClick={() => setGroupBy("model")}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                  groupBy === "model"
                    ? "bg-surface text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Model
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <figure
              role="img"
              aria-label={`Bar chart showing monthly baseline and optimized spend grouped by ${groupBy}.`}
            >
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={groupData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis tickFormatter={formatAxisUsd} tick={{ fontSize: 11, fill: "#475569" }} width={52} />
                    <Tooltip
                      formatter={(value) => formatUsd(Number(value ?? 0))}
                      contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#CBD5E1" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="baseline" name="Current USD" fill="#475569" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="optimized" name="Optimized USD" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                {groupData
                  .map(
                    (d) =>
                      `${d.fullName}: baseline ${formatUsd(d.baseline)}, optimized ${formatUsd(d.optimized)}`,
                  )
                  .join("; ")}
              </figcaption>
            </figure>
          </CardContent>
        </Card>

        {/* Chart 3: Input vs Output Token Cost */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Baseline Input vs. Output Token Cost
            </CardTitle>
            <CardDescription className="text-xs">
              Input: {formatUsd(report.totals.baselineInputCostUsd)} · Output:{" "}
              {formatUsd(report.totals.baselineOutputCostUsd)} per month.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <figure
              role="img"
              aria-label={`Baseline input token cost ${formatUsd(report.totals.baselineInputCostUsd)} versus output token cost ${formatUsd(report.totals.baselineOutputCostUsd)}.`}
            >
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tokenSplitData} layout="vertical" margin={{ top: 8, right: 20, left: 12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tickFormatter={formatAxisUsd} tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "#0F172A" }} width={100} />
                    <Tooltip
                      formatter={(value) => formatUsd(Number(value ?? 0))}
                      contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#CBD5E1" }}
                    />
                    <Bar dataKey="cost" name="Baseline USD" radius={[0, 4, 4, 0]}>
                      {tokenSplitData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                Baseline input token cost: {formatUsd(report.totals.baselineInputCostUsd)};
                baseline output token cost: {formatUsd(report.totals.baselineOutputCostUsd)}.
              </figcaption>
            </figure>
          </CardContent>
        </Card>

        {/* Chart 4: Sequential Savings by Optimization Lever */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Savings by Optimization Lever (Non-Double-Counted)
            </CardTitle>
            <CardDescription className="text-xs">
              Sequential monthly USD contributions summing exactly to{" "}
              {formatUsd(report.totals.monthlySavingsUsd)}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <figure
              role="img"
              aria-label={`Savings by lever: model or routing ${formatUsd(report.leverContributions.modelOptimizationUsd)}, prompt caching ${formatUsd(report.leverContributions.promptCachingUsd)}, batch pricing ${formatUsd(report.leverContributions.batchProcessingUsd)}.`}
            >
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leverData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis tickFormatter={formatAxisUsd} tick={{ fontSize: 11, fill: "#475569" }} width={52} />
                    <Tooltip
                      formatter={(value) => formatUsd(Number(value ?? 0))}
                      contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#CBD5E1" }}
                    />
                    <Bar dataKey="savings" name="Monthly Savings USD" radius={[4, 4, 0, 0]}>
                      {leverData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                Sequential monthly savings by lever — Model or routing:{" "}
                {formatUsd(report.leverContributions.modelOptimizationUsd)}; Prompt caching:{" "}
                {formatUsd(report.leverContributions.promptCachingUsd)}; Batch pricing:{" "}
                {formatUsd(report.leverContributions.batchProcessingUsd)}. Total:{" "}
                {formatUsd(report.totals.monthlySavingsUsd)}.
              </figcaption>
            </figure>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
