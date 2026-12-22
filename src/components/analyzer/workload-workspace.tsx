"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Pencil,
  Plus,
  Trash2,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IntakePanel } from "@/components/analyzer/intake-panel";
import { WorkloadForm } from "@/components/analyzer/workload-form";
import {
  calculateReport,
  formatTokenCount,
  formatUsd,
} from "@/lib/cost-engine";
import { MODEL_CATALOG, PRICING_LAST_VERIFIED_DATE } from "@/lib/pricing/catalog";
import { PROVIDER_OPTIONS } from "@/lib/pricing/types";
import {
  MAX_WORKLOAD_LINES,
  type WorkloadLineInput,
} from "@/lib/validation/workload";
import {
  getServerDraftSnapshot,
  readDraftSnapshot,
  subscribeDraft,
  writeDraftWorkloads,
} from "@/lib/storage/draft";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `wl-${Math.random().toString(36).slice(2, 12)}`;
}

interface WorkloadWorkspaceProps {
  aiIntakeEnabled?: boolean;
}

export function WorkloadWorkspace({ aiIntakeEnabled = false }: WorkloadWorkspaceProps) {
  const snapshot = useSyncExternalStore(
    subscribeDraft,
    readDraftSnapshot,
    getServerDraftSnapshot,
  );
  const workloads = snapshot.workloads;
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [editingLine, setEditingLine] = useState<WorkloadLineInput | null>(null);
  const [formOpen, setFormOpen] = useState<boolean | null>(null);
  const [pendingDelete, setPendingDelete] = useState<WorkloadLineInput | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showForm = formOpen ?? (hydrated && workloads.length === 0);

  const report = useMemo(() => {
    if (workloads.length === 0) return null;
    return calculateReport(workloads, MODEL_CATALOG);
  }, [workloads]);

  const announce = (msg: string) => {
    setFeedback(msg);
  };

  const handleSave = (line: WorkloadLineInput) => {
    if (editingLine) {
      writeDraftWorkloads(workloads.map((item) => (item.id === line.id ? line : item)));
      setEditingLine(null);
      setFormOpen(false);
      announce(`Updated "${line.workloadName}".`);
      return;
    }

    if (workloads.length >= MAX_WORKLOAD_LINES) {
      announce(`Limit reached: maximum ${MAX_WORKLOAD_LINES} workload lines.`);
      return;
    }

    writeDraftWorkloads([...workloads, line]);
    setFormOpen(false);
    announce(`Added "${line.workloadName}". Draft saved automatically in this browser.`);
  };

  const handleDuplicate = (line: WorkloadLineInput) => {
    if (workloads.length >= MAX_WORKLOAD_LINES) {
      announce(`Limit reached: maximum ${MAX_WORKLOAD_LINES} workload lines.`);
      return;
    }
    const duplicated: WorkloadLineInput = {
      ...line,
      id: generateId(),
      workloadName: `${line.workloadName} (Copy)`.slice(0, 100),
    };
    writeDraftWorkloads([...workloads, duplicated]);
    announce(`Duplicated "${line.workloadName}".`);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const removedName = pendingDelete.workloadName;
    writeDraftWorkloads(workloads.filter((item) => item.id !== pendingDelete.id));
    if (editingLine?.id === pendingDelete.id) {
      setEditingLine(null);
      setFormOpen(false);
    }
    setPendingDelete(null);
    announce(`Deleted "${removedName}".`);
  };

  const handleConfirmIntake = (lines: WorkloadLineInput[]) => {
    const remaining = Math.max(0, MAX_WORKLOAD_LINES - workloads.length);
    const accepted = lines.slice(0, remaining);
    if (accepted.length === 0) {
      announce(`Limit reached: maximum ${MAX_WORKLOAD_LINES} workload lines.`);
      return;
    }
    writeDraftWorkloads([...workloads, ...accepted]);
    setFormOpen(false);
    announce(
      `Added ${accepted.length} confirmed workload ${accepted.length === 1 ? "line" : "lines"} from intake.`,
    );
  };

  const getProviderLabel = (id: WorkloadLineInput["provider"]) =>
    PROVIDER_OPTIONS.find((p) => p.id === id)?.label ?? id;

  return (
    <div className="space-y-8">
      {/* Scope & Privacy Notice */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-muted p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="leading-relaxed">
            Workloads save automatically in your browser (localStorage) across
            reloads. No account, email, or external AI API is used. Registry USD
            pricing last verified {PRICING_LAST_VERIFIED_DATE}.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="neutral">Currency: USD</Badge>
          <Badge variant="neutral">
            {workloads.length} / {MAX_WORKLOAD_LINES} lines
          </Badge>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-lg border border-savings-border bg-savings-bg px-4 py-2.5 text-xs font-medium text-savings"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {feedback}
          </span>
          <button
            type="button"
            className="text-xs underline cursor-pointer"
            onClick={() => setFeedback(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Optional Local Ollama Plain-English Intake */}
      <IntakePanel
        aiIntakeEnabled={aiIntakeEnabled}
        onConfirmLines={handleConfirmIntake}
      />

      {/* Saved Workloads List */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle as="h2" className="text-lg">Your AI Workload Lines</CardTitle>
            <CardDescription>
              Add every distinct model call pattern (e.g., support chat, nightly
              summarisation, ticket tagging) for a complete analysis.
            </CardDescription>
          </div>
          {!showForm ? (
            <Button
              size="sm"
              onClick={() => {
                setEditingLine(null);
                setFormOpen(true);
              }}
              disabled={workloads.length >= MAX_WORKLOAD_LINES}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Workload
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          {!hydrated ? (
            <p className="text-sm text-muted-foreground">Loading saved draft…</p>
          ) : workloads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted p-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No workloads added yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use the form below to add your first AI workload line.
              </p>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="Configured workload lines">
              {workloads.map((line) => {
                const lineResult = report?.lines.find(
                  (r) => r.workloadId === line.id,
                );
                const monthlyIn =
                  line.monthlyRequests * line.avgInputTokensPerRequest;
                const monthlyOut =
                  line.monthlyRequests * line.avgOutputTokensPerRequest;

                return (
                  <li
                    key={line.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground break-words">
                          {line.workloadName}
                        </span>
                        <Badge variant="neutral">{getProviderLabel(line.provider)}</Badge>
                        <Badge variant="primary">{line.taskCategory}</Badge>
                        {lineResult?.status === "pricing_unavailable" ? (
                          <Badge variant="assumption">
                            <AlertCircle className="h-3 w-3" aria-hidden="true" />
                            Pricing unavailable
                          </Badge>
                        ) : lineResult ? (
                          <Badge variant="savings">
                            Baseline {formatUsd(lineResult.baselineMonthlyCostUsd)}/mo
                          </Badge>
                        ) : null}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono text-foreground">
                          {line.monthlyRequests.toLocaleString("en-US")}
                        </span>{" "}
                        req/mo · In:{" "}
                        <span className="font-mono text-foreground">
                          {formatTokenCount(monthlyIn)}
                        </span>{" "}
                        · Out:{" "}
                        <span className="font-mono text-foreground">
                          {formatTokenCount(monthlyOut)}
                        </span>{" "}
                        · Quality: <span className="text-foreground">{line.qualityRequirement}</span>
                      </p>

                      <p className="text-xs text-muted-foreground">
                        Prefix cache: {line.repeatedPrefixPercentage}% · Batch:{" "}
                        {line.latencySensitive
                          ? "0% (low-latency)"
                          : `${line.batchEligiblePercentage}%`}
                        {line.customInputPricePer1M !== undefined
                          ? ` · Custom rates: $${line.customInputPricePer1M}/$${line.customOutputPricePer1M} per 1M`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Edit ${line.workloadName}`}
                        onClick={() => {
                          setEditingLine(line);
                          setFormOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Duplicate ${line.workloadName}`}
                        onClick={() => handleDuplicate(line)}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger-bg hover:text-danger"
                        aria-label={`Delete ${line.workloadName}`}
                        onClick={() => setPendingDelete(line)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Form */}
      {showForm ? (
        <Card className="border-border-strong">
          <CardHeader>
            <CardTitle as="h2" className="text-lg">
              {editingLine ? `Edit: ${editingLine.workloadName}` : "Add Workload Line"}
            </CardTitle>
            <CardDescription>
              All fields are validated with strict bounds. Negative or invalid
              values are never silently accepted.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WorkloadForm
              initialValue={editingLine}
              onSave={handleSave}
              onCancel={
                workloads.length > 0
                  ? () => {
                      setEditingLine(null);
                      setFormOpen(false);
                    }
                  : undefined
              }
            />
          </CardContent>
        </Card>
      ) : null}

      {/* Open Results Dashboard CTA */}
      {workloads.length > 0 && !showForm ? (
        <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-primary/25 bg-blue-50/40 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Ready to inspect {workloads.length} workload{" "}
              {workloads.length === 1 ? "line" : "lines"}?
            </p>
            <p className="text-xs text-muted-foreground">
              Opens the deterministic Results Dashboard using verified USD
              pricing ({PRICING_LAST_VERIFIED_DATE}). No data is sent to any
              server or placed in URL parameters.
            </p>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link href="/results">
              View Results Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}

      {/* Accessible Delete Confirmation Dialog */}
      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete workload line?</DialogTitle>
            <DialogDescription>
              This will remove{" "}
              <strong className="text-foreground">
                {pendingDelete?.workloadName}
              </strong>{" "}
              from your local browser draft. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-danger text-white hover:bg-red-800"
              onClick={confirmDelete}
            >
              Delete Workload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
