"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PROVIDER_OPTIONS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_CATEGORY_OPTIONS,
} from "@/lib/pricing/types";
import { MODEL_CATALOG, PRICING_LAST_VERIFIED_DATE } from "@/lib/pricing/catalog";
import {
  workloadLineSchema,
  type WorkloadLineFormValues,
  type WorkloadLineInput,
} from "@/lib/validation/workload";

interface WorkloadFormProps {
  initialValue?: WorkloadLineInput | null;
  onSave: (value: WorkloadLineInput) => void;
  onCancel?: () => void;
}

const selectClasses =
  "flex h-10 w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-foreground transition-colors focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary/40 aria-[invalid=true]:border-danger";

function makeDefaultValues(initial?: WorkloadLineInput | null): WorkloadLineFormValues {
  if (initial) {
    return {
      ...initial,
      customInputPricePer1M: initial.customInputPricePer1M ?? "",
      customOutputPricePer1M: initial.customOutputPricePer1M ?? "",
      privateNotes: initial.privateNotes ?? "",
    };
  }
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `wl-${Date.now()}`;
  return {
    id,
    workloadName: "",
    provider: "openai",
    model: "openai/gpt-6.2-astra",
    monthlyRequests: 10000,
    avgInputTokensPerRequest: 1000,
    avgOutputTokensPerRequest: 300,
    maxInputTokensPerRequest: undefined,
    longContextRequestSharePct: undefined,
    taskCategory: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixPercentage: 0,
    batchEligiblePercentage: 0,
    latencySensitive: false,
    customInputPricePer1M: "",
    customOutputPricePer1M: "",
    privateNotes: "",
  };
}

export function WorkloadForm({ initialValue, onSave, onCancel }: WorkloadFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<WorkloadLineFormValues, unknown, WorkloadLineInput>({
    resolver: zodResolver(workloadLineSchema),
    defaultValues: makeDefaultValues(initialValue),
  });

  useEffect(() => {
    reset(makeDefaultValues(initialValue));
  }, [initialValue, reset]);

  const selectedProvider = useWatch({ control, name: "provider" });
  const latencySensitive = useWatch({ control, name: "latencySensitive" });

  const modelsForProvider = MODEL_CATALOG.filter(
    (entry) => entry.provider === selectedProvider,
  );

  // Keep model selection synchronized when switching provider
  useEffect(() => {
    if (selectedProvider === "custom") return;
    const valid = modelsForProvider.some((m) => m.id === control._formValues.model);
    if (!valid && modelsForProvider[0]) {
      setValue("model", modelsForProvider[0].id, { shouldValidate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProvider, setValue]);

  const onSubmit = (data: WorkloadLineInput) => {
    onSave(data);
    if (!initialValue) {
      reset(makeDefaultValues(null));
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-5"
      aria-label={initialValue ? "Edit workload line" : "Add workload line"}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="workloadName">Workload name *</Label>
          <Input
            id="workloadName"
            placeholder="e.g., Customer Support Chatbot or Nightly Ticket Tagger"
            aria-invalid={Boolean(errors.workloadName)}
            aria-describedby={errors.workloadName ? "err-workloadName" : "help-workloadName"}
            {...register("workloadName")}
          />
          {errors.workloadName ? (
            <p id="err-workloadName" className="text-xs text-danger">
              {errors.workloadName.message}
            </p>
          ) : (
            <p id="help-workloadName" className="text-xs text-muted-foreground">
              A short label identifying this specific AI call pattern.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="provider">Current AI provider *</Label>
          <select
            id="provider"
            className={selectClasses}
            aria-invalid={Boolean(errors.provider)}
            {...register("provider")}
          >
            {PROVIDER_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="model">Current model *</Label>
          {selectedProvider === "custom" ? (
            <Input
              id="model"
              placeholder="e.g., my-self-hosted-model"
              aria-invalid={Boolean(errors.model)}
              aria-describedby={errors.model ? "err-model" : undefined}
              {...register("model")}
            />
          ) : (
            <select
              id="model"
              className={selectClasses}
              aria-invalid={Boolean(errors.model)}
              {...register("model")}
            >
              {modelsForProvider.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.modelName}
                </option>
              ))}
            </select>
          )}
          {errors.model ? (
            <p id="err-model" className="text-xs text-danger">
              {errors.model.message}
            </p>
          ) : null}
        </div>
      </div>

      {/* Pricing Transparency Notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-assumption-border bg-assumption-bg p-3 text-xs text-assumption">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          USD pricing for 18 models across 6 providers was last verified{" "}
          <strong>{PRICING_LAST_VERIFIED_DATE}</strong>. Leave custom rates
          blank to use published registry rates, or enter your own negotiated
          USD prices per 1M tokens below (required for custom/unlisted models).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="customInputPricePer1M">
            Custom input price (USD / 1M tokens)
            {selectedProvider === "custom" ? " *" : ""}
          </Label>
          <Input
            id="customInputPricePer1M"
            inputMode="decimal"
            placeholder="e.g., 3.00"
            className="font-mono"
            aria-invalid={Boolean(errors.customInputPricePer1M)}
            aria-describedby={
              errors.customInputPricePer1M ? "err-customIn" : undefined
            }
            {...register("customInputPricePer1M")}
          />
          {errors.customInputPricePer1M ? (
            <p id="err-customIn" className="text-xs text-danger">
              {errors.customInputPricePer1M.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="customOutputPricePer1M">
            Custom output price (USD / 1M tokens)
            {selectedProvider === "custom" ? " *" : ""}
          </Label>
          <Input
            id="customOutputPricePer1M"
            inputMode="decimal"
            placeholder="e.g., 15.00"
            className="font-mono"
            aria-invalid={Boolean(errors.customOutputPricePer1M)}
            aria-describedby={
              errors.customOutputPricePer1M ? "err-customOut" : undefined
            }
            {...register("customOutputPricePer1M")}
          />
          {errors.customOutputPricePer1M ? (
            <p id="err-customOut" className="text-xs text-danger">
              {errors.customOutputPricePer1M.message}
            </p>
          ) : null}
        </div>
      </div>

      {/* Token Volumes */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="monthlyRequests">Monthly requests *</Label>
          <Input
            id="monthlyRequests"
            type="number"
            min={0}
            step={1}
            className="font-mono"
            aria-invalid={Boolean(errors.monthlyRequests)}
            aria-describedby={errors.monthlyRequests ? "err-req" : "help-req"}
            {...register("monthlyRequests")}
          />
          {errors.monthlyRequests ? (
            <p id="err-req" className="text-xs text-danger">
              {errors.monthlyRequests.message}
            </p>
          ) : (
            <p id="help-req" className="text-xs text-muted-foreground">
              Total API calls per month.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="avgInputTokensPerRequest">Avg input tokens *</Label>
          <Input
            id="avgInputTokensPerRequest"
            type="number"
            min={0}
            step={1}
            className="font-mono"
            aria-invalid={Boolean(errors.avgInputTokensPerRequest)}
            aria-describedby={errors.avgInputTokensPerRequest ? "err-in" : "help-in"}
            {...register("avgInputTokensPerRequest")}
          />
          {errors.avgInputTokensPerRequest ? (
            <p id="err-in" className="text-xs text-danger">
              {errors.avgInputTokensPerRequest.message}
            </p>
          ) : (
            <p id="help-in" className="text-xs text-muted-foreground">
              ~4 chars ≈ 1 token (500 words ≈ 650).
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="avgOutputTokensPerRequest">Avg output tokens *</Label>
          <Input
            id="avgOutputTokensPerRequest"
            type="number"
            min={0}
            step={1}
            className="font-mono"
            aria-invalid={Boolean(errors.avgOutputTokensPerRequest)}
            aria-describedby={errors.avgOutputTokensPerRequest ? "err-out" : "help-out"}
            {...register("avgOutputTokensPerRequest")}
          />
          {errors.avgOutputTokensPerRequest ? (
            <p id="err-out" className="text-xs text-danger">
              {errors.avgOutputTokensPerRequest.message}
            </p>
          ) : (
            <p id="help-out" className="text-xs text-muted-foreground">
              Average generated response tokens.
            </p>
          )}
        </div>
      </div>

      {/* Optional Per-Request Long-Context Distribution */}
      <div className="grid gap-4 rounded-lg border border-border bg-surface-muted/60 p-3.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="maxInputTokensPerRequest">
            Max input tokens per request (optional)
          </Label>
          <Input
            id="maxInputTokensPerRequest"
            type="number"
            min={0}
            step={1}
            placeholder="e.g., 8000"
            className="font-mono"
            aria-invalid={Boolean(errors.maxInputTokensPerRequest)}
            aria-describedby={
              errors.maxInputTokensPerRequest ? "err-max-in" : "help-max-in"
            }
            {...register("maxInputTokensPerRequest", {
              setValueAs: (v: string) => (v === "" ? undefined : Number(v)),
            })}
          />
          {errors.maxInputTokensPerRequest ? (
            <p id="err-max-in" className="text-xs text-danger">
              {errors.maxInputTokensPerRequest.message}
            </p>
          ) : (
            <p id="help-max-in" className="text-xs text-muted-foreground">
              Needed to confirm short-context eligibility (OpenAI ≤272K, Haiku ≤100K).
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="longContextRequestSharePct">
            Long-context request share (%, optional)
          </Label>
          <Input
            id="longContextRequestSharePct"
            type="number"
            min={0}
            max={100}
            step={1}
            placeholder="e.g., 5"
            className="font-mono"
            aria-invalid={Boolean(errors.longContextRequestSharePct)}
            aria-describedby={
              errors.longContextRequestSharePct ? "err-lc-share" : "help-lc-share"
            }
            {...register("longContextRequestSharePct", {
              setValueAs: (v: string) => (v === "" ? undefined : Number(v)),
            })}
          />
          {errors.longContextRequestSharePct ? (
            <p id="err-lc-share" className="text-xs text-danger">
              {errors.longContextRequestSharePct.message}
            </p>
          ) : (
            <p id="help-lc-share" className="text-xs text-muted-foreground">
              Share of requests exceeding the model&apos;s threshold (leave blank for conservative bound).
            </p>
          )}
        </div>
      </div>

      {/* Task & Quality */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="taskCategory">Task category *</Label>
          <select
            id="taskCategory"
            className={selectClasses}
            {...register("taskCategory")}
          >
            {TASK_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="qualityRequirement">Quality requirement *</Label>
          <select
            id="qualityRequirement"
            className={selectClasses}
            {...register("qualityRequirement")}
          >
            {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Optimization Eligibility */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="repeatedPrefixPercentage">
            Repeated prompt prefix (%)
          </Label>
          <Input
            id="repeatedPrefixPercentage"
            type="number"
            min={0}
            max={100}
            step={1}
            className="font-mono"
            aria-invalid={Boolean(errors.repeatedPrefixPercentage)}
            aria-describedby={
              errors.repeatedPrefixPercentage ? "err-prefix" : "help-prefix"
            }
            {...register("repeatedPrefixPercentage")}
          />
          {errors.repeatedPrefixPercentage ? (
            <p id="err-prefix" className="text-xs text-danger">
              {errors.repeatedPrefixPercentage.message}
            </p>
          ) : (
            <p id="help-prefix" className="text-xs text-muted-foreground">
              Share of input tokens identical across requests (system prompt /
              shared context) for prompt caching math.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="batchEligiblePercentage">
            Batch-eligible share (can wait 24h, %)
          </Label>
          <Input
            id="batchEligiblePercentage"
            type="number"
            min={0}
            max={100}
            step={1}
            disabled={latencySensitive}
            className="font-mono"
            aria-invalid={Boolean(errors.batchEligiblePercentage)}
            aria-describedby={
              errors.batchEligiblePercentage ? "err-batch" : "help-batch"
            }
            {...register("batchEligiblePercentage")}
          />
          {errors.batchEligiblePercentage ? (
            <p id="err-batch" className="text-xs text-danger">
              {errors.batchEligiblePercentage.message}
            </p>
          ) : (
            <p id="help-batch" className="text-xs text-muted-foreground">
              {latencySensitive
                ? "Disabled because this workload is marked low-latency."
                : "Offline jobs that can tolerate asynchronous turnaround."}
            </p>
          )}
        </div>
      </div>

      <label className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted p-3 text-sm cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-border-strong text-primary focus-visible:outline-primary"
          {...register("latencySensitive")}
        />
        <span>
          <span className="font-medium text-foreground">
            Requires low latency (real-time UX)
          </span>
          <span className="block text-xs text-muted-foreground">
            Disables async batch processing discounts for this workload line.
          </span>
        </span>
      </label>

      <div className="space-y-1.5">
        <Label htmlFor="privateNotes">Private notes (optional)</Label>
        <Textarea
          id="privateNotes"
          placeholder="Internal context (never shown on public shareable reports)."
          aria-invalid={Boolean(errors.privateNotes)}
          aria-describedby={errors.privateNotes ? "err-notes" : undefined}
          {...register("privateNotes")}
        />
        {errors.privateNotes ? (
          <p id="err-notes" className="text-xs text-danger">
            {errors.privateNotes.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            <X className="h-4 w-4" aria-hidden="true" />
            Cancel
          </Button>
        ) : null}
        <Button type="submit">
          <Save className="h-4 w-4" aria-hidden="true" />
          {initialValue ? "Update Workload" : "Add Workload Line"}
        </Button>
      </div>
    </form>
  );
}
