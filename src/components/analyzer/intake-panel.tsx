"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import {
  PROVIDER_OPTIONS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_CATEGORY_OPTIONS,
} from "@/lib/pricing/types";
import {
  MAX_INTAKE_TEXT_LENGTH,
  type ExtractedWorkloadLine,
  type InferableField,
  type IntakeExtractionResponse,
} from "@/lib/validation/intake";
import {
  workloadLineSchema,
  type WorkloadLineInput,
} from "@/lib/validation/workload";

interface IntakePanelProps {
  aiIntakeEnabled: boolean;
  onConfirmLines: (lines: WorkloadLineInput[]) => void;
}

const EXAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const selectClasses =
  "flex h-9 w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-sm text-foreground focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary/40";

function makeClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `intake-${Math.random().toString(36).slice(2, 12)}`;
}

function mapProviderToDefaultModel(provider: ExtractedWorkloadLine["provider"], modelHint: string): string {
  if (provider === "custom") return modelHint;
  const candidates = MODEL_CATALOG.filter((m) => m.provider === provider);
  const lowerHint = modelHint.toLowerCase();
  if (lowerHint.includes("mini") || lowerHint.includes("small") || lowerHint.includes("haiku") || lowerHint.includes("flash")) {
    return candidates.find((c) => c.tier === "small")?.id ?? candidates[0]?.id ?? modelHint;
  }
  if (lowerHint.includes("sonnet") || lowerHint.includes("mid")) {
    return candidates.find((c) => c.tier === "mid")?.id ?? candidates[0]?.id ?? modelHint;
  }
  return candidates[0]?.id ?? modelHint;
}

function InferredTag({
  fields,
  field,
}: {
  fields: ReadonlyArray<InferableField>;
  field: InferableField;
}) {
  if (!fields.includes(field)) return null;
  return (
    <Badge variant="assumption" className="ml-1.5 px-1.5 py-0 text-[10px]">
      Inferred
    </Badge>
  );
}

export function IntakePanel({ aiIntakeEnabled, onConfirmLines }: IntakePanelProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<ExtractedWorkloadLine[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  if (!aiIntakeEnabled) {
    return (
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-muted p-4 text-xs text-muted-foreground"
      >
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-foreground">
            Optional AI-assisted extraction is unavailable in this environment
          </strong>{" "}
          (no paid external AI APIs are used; local Ollama is development-only).
          Manual entry below works completely and is always the verified source
          of truth.
        </p>
      </div>
    );
  }

  const handleExtract = async () => {
    setError(null);
    setConfirmError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof json === "object" &&
          json !== null &&
          "error" in json &&
          typeof (json as { error?: { message?: unknown } }).error?.message === "string"
            ? (json as { error: { message: string } }).error.message
            : "AI-assisted extraction failed. Please enter your workload manually below.";
        setError(message);
        setCandidates(null);
        return;
      }

      const data = json as IntakeExtractionResponse;
      setCandidates(data.workloads);
      setWarnings(data.warnings ?? []);
    } catch {
      setError(
        "Could not reach the local extraction endpoint. Please continue with manual entry below.",
      );
      setCandidates(null);
    } finally {
      setLoading(false);
    }
  };

  const updateCandidate = <K extends keyof ExtractedWorkloadLine>(
    index: number,
    key: K,
    value: ExtractedWorkloadLine[K],
  ) => {
    setCandidates((prev) =>
      prev
        ? prev.map((item, i) => (i === index ? { ...item, [key]: value } : item))
        : prev,
    );
  };

  const removeCandidate = (index: number) => {
    setCandidates((prev) => {
      if (!prev) return null;
      const next = prev.filter((_, i) => i !== index);
      return next.length > 0 ? next : null;
    });
  };

  const handleConfirm = () => {
    if (!candidates || candidates.length === 0) return;
    setConfirmError(null);

    const validatedLines: WorkloadLineInput[] = [];
    for (const candidate of candidates) {
      const mapped = {
        id: makeClientId(),
        workloadName: candidate.workloadName,
        provider: candidate.provider,
        model: mapProviderToDefaultModel(candidate.provider, candidate.modelHint),
        monthlyRequests: candidate.monthlyRequests,
        avgInputTokensPerRequest: candidate.avgInputTokensPerRequest,
        avgOutputTokensPerRequest: candidate.avgOutputTokensPerRequest,
        taskCategory: candidate.taskCategory,
        qualityRequirement: candidate.qualityRequirement,
        repeatedPrefixPercentage: candidate.repeatedPrefixPercentage,
        batchEligiblePercentage: candidate.latencySensitive
          ? 0
          : candidate.batchEligiblePercentage,
        latencySensitive: candidate.latencySensitive,
        privateNotes: "",
      };

      const check = workloadLineSchema.safeParse(mapped);
      if (!check.success) {
        setConfirmError(
          `Could not confirm "${candidate.workloadName}": ${check.error.issues[0]?.message ?? "invalid field"}. Please edit it or use the manual form.`,
        );
        return;
      }
      validatedLines.push(check.data);
    }

    onConfirmLines(validatedLines);
    setCandidates(null);
    setWarnings([]);
    setText("");
  };

  return (
    <Card className="border-primary/25 bg-surface">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Optional · Local Ollama Only ($0)
          </Badge>
          <Badge variant="assumption">Review required before calculating</Badge>
        </div>
        <CardTitle as="h2" className="pt-1 text-lg">
          Plain-English Workload Intake
        </CardTitle>
        <CardDescription>
          Describe your AI usage naturally. Extracted values are marked{" "}
          <strong>Inferred</strong> when estimated and never enter the cost
          engine until you edit and confirm them.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="plain-english-intake">Workload description</Label>
            <button
              type="button"
              className="text-xs font-medium text-primary hover:underline cursor-pointer"
              onClick={() => setText(EXAMPLE_PROMPT)}
            >
              Use example
            </button>
          </div>
          <Textarea
            id="plain-english-intake"
            value={text}
            maxLength={MAX_INTAKE_TEXT_LENGTH}
            onChange={(e) => setText(e.target.value)}
            placeholder={EXAMPLE_PROMPT}
          />
          <p className="text-right font-mono text-[11px] text-muted-foreground tabular-nums">
            {text.length} / {MAX_INTAKE_TEXT_LENGTH}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            disabled={loading || text.trim().length < 10}
            onClick={handleExtract}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Extracting…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Extract Workloads
              </>
            )}
          </Button>
          {candidates ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setCandidates(null);
                setWarnings([]);
                setConfirmError(null);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Discard Extracted Draft
            </Button>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-bg p-3 text-xs text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">{error}</p>
          </div>
        ) : null}

        {candidates ? (
          <div className="space-y-4 rounded-xl border border-assumption-border bg-assumption-bg/40 p-4">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Review extracted candidates ({candidates.length})
              </p>
              <p className="text-xs text-muted-foreground">
                Fields tagged <strong>Inferred</strong> were guessed by the local
                model — verify or edit every value before confirming.
              </p>
            </div>

            {warnings.length > 0 ? (
              <ul className="space-y-1 text-xs text-assumption">
                {warnings.map((w, idx) => (
                  <li key={idx}>• {w}</li>
                ))}
              </ul>
            ) : null}

            <div className="space-y-3">
              {candidates.map((cand, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Extracted Line #{index + 1} · Model hint:{" "}
                      <span className="font-mono text-foreground">{cand.modelHint}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCandidate(index)}
                      className="text-xs text-danger hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Name
                        <InferredTag fields={cand.inferredFields} field="workloadName" />
                      </Label>
                      <Input
                        value={cand.workloadName}
                        onChange={(e) =>
                          updateCandidate(index, "workloadName", e.target.value)
                        }
                        className="h-9"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Provider
                        <InferredTag fields={cand.inferredFields} field="provider" />
                      </Label>
                      <select
                        value={cand.provider}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "provider",
                            e.target.value as ExtractedWorkloadLine["provider"],
                          )
                        }
                        className={selectClasses}
                      >
                        {PROVIDER_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Task
                        <InferredTag fields={cand.inferredFields} field="taskCategory" />
                      </Label>
                      <select
                        value={cand.taskCategory}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "taskCategory",
                            e.target.value as ExtractedWorkloadLine["taskCategory"],
                          )
                        }
                        className={selectClasses}
                      >
                        {TASK_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Monthly reqs
                        <InferredTag fields={cand.inferredFields} field="monthlyRequests" />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={cand.monthlyRequests}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "monthlyRequests",
                            Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          )
                        }
                        className="h-9 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Avg input tok
                        <InferredTag fields={cand.inferredFields} field="avgInputTokensPerRequest" />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={cand.avgInputTokensPerRequest}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "avgInputTokensPerRequest",
                            Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          )
                        }
                        className="h-9 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Avg output tok
                        <InferredTag fields={cand.inferredFields} field="avgOutputTokensPerRequest" />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={cand.avgOutputTokensPerRequest}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "avgOutputTokensPerRequest",
                            Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          )
                        }
                        className="h-9 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Quality
                        <InferredTag fields={cand.inferredFields} field="qualityRequirement" />
                      </Label>
                      <select
                        value={cand.qualityRequirement}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "qualityRequirement",
                            e.target.value as ExtractedWorkloadLine["qualityRequirement"],
                          )
                        }
                        className={selectClasses}
                      >
                        {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Prefix cache %
                        <InferredTag fields={cand.inferredFields} field="repeatedPrefixPercentage" />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={cand.repeatedPrefixPercentage}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "repeatedPrefixPercentage",
                            Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="h-9 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Batch %
                        <InferredTag fields={cand.inferredFields} field="batchEligiblePercentage" />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        disabled={cand.latencySensitive}
                        value={cand.latencySensitive ? 0 : cand.batchEligiblePercentage}
                        onChange={(e) =>
                          updateCandidate(
                            index,
                            "batchEligiblePercentage",
                            Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="h-9 font-mono"
                      />
                    </div>
                  </div>

                  {cand.confidenceNote ? (
                    <p className="text-xs text-muted-foreground">
                      Note: {cand.confidenceNote}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            {confirmError ? (
              <p role="alert" className="text-xs text-danger">
                {confirmError}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" onClick={handleConfirm}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Confirm &amp; Add {candidates.length}{" "}
                {candidates.length === 1 ? "Workload" : "Workloads"}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
