"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Mail,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getServerSavedReportsSnapshot,
  readSavedReportsIndex,
  removeSavedReportEntry,
  subscribeSavedReports,
  upsertSavedReportEntry,
} from "@/lib/storage/saved-reports";
import { writeDraftWorkloads } from "@/lib/storage/draft";
import { sendReportEmailRequestSchema } from "@/lib/validation/email";
import type { WorkloadLineInput } from "@/lib/validation/workload";
import type { SavedReportIndexEntry } from "@/lib/validation/report";

interface SaveReportPanelProps {
  databaseConfigured: boolean;
  transactionalEmailEnabled?: boolean;
  workloads: ReadonlyArray<WorkloadLineInput>;
}

interface OwnerApiWorkload {
  workloadName: string;
  provider: WorkloadLineInput["provider"];
  model: string;
  monthlyRequests: number;
  avgInputTokensPerRequest: number;
  avgOutputTokensPerRequest: number;
  maxInputTokensPerRequest?: number;
  longContextRequestSharePct?: number;
  taskCategory: WorkloadLineInput["taskCategory"];
  qualityRequirement: WorkloadLineInput["qualityRequirement"];
  repeatedPrefixPercentage: number;
  batchEligiblePercentage: number;
  latencySensitive: boolean;
  customInputPricePer1M?: string;
  customOutputPricePer1M?: string;
  privateNotes?: string;
}

export function SaveReportPanel({
  databaseConfigured,
  transactionalEmailEnabled = false,
  workloads,
}: SaveReportPanelProps) {
  const savedReports = useSyncExternalStore(
    subscribeSavedReports,
    readSavedReportsIndex,
    getServerSavedReportsSnapshot,
  );
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const [title, setTitle] = useState("LLM Cost Analysis");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const [emailTargetId, setEmailTargetId] = useState<string | null>(null);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);

  async function handleCopyShareLink(publicId: string) {
    const shareUrl = `${window.location.origin}/r/${publicId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareId(publicId);
      setStatusMessage("Copied public share link (contains no management tokens or private notes).");
      window.setTimeout(() => setCopiedShareId(null), 2000);
    } catch {
      setErrorMessage("Clipboard access blocked; open the share link directly instead.");
    }
  }

  async function handleSave() {
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMessage("Enter a report title before saving.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          isPublic,
          workloads,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        report?: {
          publicId: string;
          title: string;
          isPublic: boolean;
          createdAt: string;
        };
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.report) {
        setErrorMessage(
          payload?.error?.message ??
            "Could not save report. Your local browser draft is still safe.",
        );
        return;
      }

      // Store ONLY non-secret index metadata; manage token remains in HttpOnly cookie.
      upsertSavedReportEntry({
        publicId: payload.report.publicId,
        title: payload.report.title,
        isPublic: payload.report.isPublic,
        createdAt: payload.report.createdAt,
      });
      setStatusMessage(
        payload.report.isPublic
          ? `Report saved as public. Shareable link: /r/${payload.report.publicId}`
          : "Report saved privately. Load it from Saved Reports below (private links return 404).",
      );
    } catch {
      setErrorMessage(
        "Network error while saving report. Core analysis and browser drafts remain fully usable.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleVisibility(entry: SavedReportIndexEntry) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyId(entry.publicId);
    try {
      const response = await fetch(`/api/reports/${entry.publicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: !entry.isPublic }),
      });
      const payload = (await response.json().catch(() => null)) as {
        report?: {
          publicId: string;
          title: string;
          isPublic: boolean;
          createdAt: string;
        };
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.report) {
        setErrorMessage(
          payload?.error?.message ?? "Could not update report visibility.",
        );
        return;
      }

      upsertSavedReportEntry({
        publicId: payload.report.publicId,
        title: payload.report.title,
        isPublic: payload.report.isPublic,
        createdAt: payload.report.createdAt,
      });
      setStatusMessage(
        payload.report.isPublic
          ? `Report "${payload.report.title}" is now public at /r/${payload.report.publicId}.`
          : `Report "${payload.report.title}" is now private (public URL returns 404). Social platforms may retain cached preview images briefly.`,
      );
    } catch {
      setErrorMessage("Network error while updating report visibility.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLoadIntoDraft(entry: SavedReportIndexEntry) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyId(entry.publicId);
    try {
      const response = await fetch(`/api/reports/${entry.publicId}`, {
        method: "GET",
      });
      const payload = (await response.json().catch(() => null)) as {
        report?: {
          canManage: boolean;
          workloads?: OwnerApiWorkload[];
        };
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.report?.workloads) {
        setErrorMessage(
          payload?.error?.message ??
            "Could not load saved report. Private reports require the original browser cookie.",
        );
        return;
      }

      const restored: WorkloadLineInput[] = payload.report.workloads.map(
        (w, idx) => ({
          id: `saved-${entry.publicId.slice(0, 8)}-${idx}`,
          workloadName: w.workloadName,
          provider: w.provider,
          model: w.model,
          monthlyRequests: w.monthlyRequests,
          avgInputTokensPerRequest: w.avgInputTokensPerRequest,
          avgOutputTokensPerRequest: w.avgOutputTokensPerRequest,
          maxInputTokensPerRequest: w.maxInputTokensPerRequest,
          longContextRequestSharePct: w.longContextRequestSharePct,
          taskCategory: w.taskCategory,
          qualityRequirement: w.qualityRequirement,
          repeatedPrefixPercentage: w.repeatedPrefixPercentage,
          batchEligiblePercentage: w.batchEligiblePercentage,
          latencySensitive: w.latencySensitive,
          customInputPricePer1M: w.customInputPricePer1M,
          customOutputPricePer1M: w.customOutputPricePer1M,
          privateNotes: w.privateNotes ?? "",
        }),
      );
      writeDraftWorkloads(restored);
      setStatusMessage(
        payload.report.canManage
          ? `Loaded saved owner report "${entry.title}" into your local draft.`
          : `Loaded public snapshot "${entry.title}" into your local draft (private notes excluded).`,
      );
    } catch {
      setErrorMessage("Network error while loading saved report.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(entry: SavedReportIndexEntry) {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyId(entry.publicId);
    try {
      const response = await fetch(`/api/reports/${entry.publicId}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        setErrorMessage(
          payload?.error?.message ??
            "Could not delete report. Confirm this browser holds the original owner cookie.",
        );
        return;
      }

      removeSavedReportEntry(entry.publicId);
      setConfirmDeleteId(null);
      if (emailTargetId === entry.publicId) {
        setEmailTargetId(null);
        setRecipientEmail("");
      }
      setStatusMessage(`Deleted report "${entry.title}".`);
    } catch {
      setErrorMessage("Network error while deleting report.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSendEmail(
    e: React.FormEvent,
    entry: SavedReportIndexEntry,
  ) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!entry.isPublic) {
      setErrorMessage(
        "Only public reports can be emailed. Make this report public first so the recipient can open the link.",
      );
      return;
    }

    const parsed = sendReportEmailRequestSchema.safeParse({ recipientEmail });
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ??
          "Please enter a valid recipient email address.",
      );
      return;
    }

    setSendingEmailId(entry.publicId);
    try {
      const response = await fetch(`/api/reports/${entry.publicId}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmail: parsed.data.recipientEmail }),
      });
      const payload = (await response.json().catch(() => null)) as {
        accepted?: boolean;
        message?: string;
        error?: { message?: string };
      } | null;

      if (!response.ok || !payload?.accepted) {
        setErrorMessage(
          payload?.error?.message ??
            "Could not send report email. Please verify your settings and try again.",
        );
        return;
      }

      setEmailTargetId(null);
      setRecipientEmail("");
      setStatusMessage(
        payload.message ??
          "Email request accepted by Brevo. Inbox delivery is not guaranteed until received.",
      );
    } catch {
      setErrorMessage("Network error while requesting report email.");
    } finally {
      setSendingEmailId(null);
    }
  }

  return (
    <Card className="border-border" data-testid="save-report-panel">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle as="h2" className="flex items-center gap-2 text-lg">
            <Database className="h-5 w-5 text-primary" aria-hidden="true" />
            Save &amp; Manage Reports
          </CardTitle>
          <Badge variant={databaseConfigured ? "savings" : "neutral"}>
            {databaseConfigured ? "Database configured" : "Offline draft mode"}
          </Badge>
        </div>
        <CardDescription>
          Reports default to <strong>private</strong> and are recomputed
          server-side. Ownership uses a scoped <code>HttpOnly</code> browser
          cookie — never <code>localStorage</code> or URL parameters.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {!databaseConfigured ? (
          <div
            role="status"
            data-testid="db-unavailable-notice"
            className="rounded-lg border border-border bg-surface-muted p-4 text-xs leading-relaxed text-muted-foreground"
          >
            Report saving is currently unavailable because Supabase is not
            configured in this environment. Your dashboard calculations, charts,
            and browser draft remain fully usable without a database.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="save-report-title">Report title</Label>
                <Input
                  id="save-report-title"
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Q1 Production LLM Audit"
                />
              </div>
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || workloads.length === 0}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Save Report
                  </>
                )}
              </Button>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
              />
              <span>
                Allow public read access (strips private notes, internal IDs,
                and management credentials). Leave unchecked to keep this report
                private.
              </span>
            </label>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Recovery limitation: Clearing browser cookies or switching devices
              permanently removes edit and delete control for saved reports (no
              user accounts in MVP).
            </p>
          </div>
        )}

        {statusMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 rounded-lg border border-savings-border bg-savings-bg p-3 text-xs text-savings"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-bg/50 p-3 text-xs text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {hydrated && savedReports.length > 0 ? (
          <div className="space-y-2.5 border-t border-border pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Saved reports in this browser (non-secret index)
            </h3>
            <ul className="space-y-2">
              {savedReports.map((entry) => {
                const isBusy = busyId === entry.publicId;
                const confirming = confirmDeleteId === entry.publicId;
                const isEmailOpen = emailTargetId === entry.publicId && entry.isPublic;
                const isSendingEmail = sendingEmailId === entry.publicId;
                return (
                  <li
                    key={entry.publicId}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-surface-muted p-3"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-navy">
                          {entry.title}
                        </span>
                        <Badge variant={entry.isPublic ? "savings" : "neutral"}>
                          {entry.isPublic ? (
                            <>
                              <Globe className="mr-1 h-3 w-3" aria-hidden="true" />
                              Public
                            </>
                          ) : (
                            <>
                              <Lock className="mr-1 h-3 w-3" aria-hidden="true" />
                              Private
                            </>
                          )}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        ID: <code>{entry.publicId}</code>
                        {entry.isPublic ? (
                          <span> · Shareable at <code>/r/{entry.publicId}</code></span>
                        ) : (
                          <span> · Private — use Load below to view or edit</span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {entry.isPublic ? (
                        <>
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/r/${entry.publicId}`}>
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              Open Share Link
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyShareLink(entry.publicId)}
                          >
                            {copiedShareId === entry.publicId ? (
                              <Check className="h-3.5 w-3.5 text-savings" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {copiedShareId === entry.publicId ? "Copied" : "Copy Link"}
                          </Button>
                          {databaseConfigured && transactionalEmailEnabled ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy || isSendingEmail}
                              onClick={() => {
                                setErrorMessage(null);
                                setEmailTargetId(
                                  isEmailOpen ? null : entry.publicId,
                                );
                              }}
                            >
                              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                              Email Link
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                      {databaseConfigured ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleLoadIntoDraft(entry)}
                          >
                            Load
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleToggleVisibility(entry)}
                          >
                            {entry.isPublic ? "Make Private" : "Make Public"}
                          </Button>
                          {confirming ? (
                            <>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleDelete(entry)}
                              >
                                Confirm Delete
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(entry.publicId)}
                              aria-label={`Delete report ${entry.title}`}
                            >
                              <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeSavedReportEntry(entry.publicId)}
                        >
                          Remove from list
                        </Button>
                      )}
                    </div>
                    </div>
                    {isEmailOpen ? (
                      <form
                        onSubmit={(e) => handleSendEmail(e, entry)}
                        noValidate
                        className="flex flex-col gap-2.5 border-t border-border pt-3 sm:flex-row sm:items-end"
                      >
                        <div className="flex-1 space-y-1">
                          <Label
                            htmlFor={`email-recipient-${entry.publicId}`}
                            className="text-xs"
                          >
                            Recipient email (public report link only)
                          </Label>
                          <Input
                            id={`email-recipient-${entry.publicId}`}
                            type="email"
                            value={recipientEmail}
                            onChange={(e) => setRecipientEmail(e.target.value)}
                            placeholder="colleague@company.com"
                            disabled={isSendingEmail}
                          />
                          <p className="text-[11px] text-muted-foreground">
                            Emailed reports are public and accessible to anyone
                            with the link (private notes and management tokens
                            are never included).
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={isSendingEmail}
                          >
                            {isSendingEmail ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                Sending…
                              </>
                            ) : (
                              <>
                                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                Send Email
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isSendingEmail}
                            onClick={() => {
                              setEmailTargetId(null);
                              setRecipientEmail("");
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : hydrated && databaseConfigured ? (
          <p className="border-t border-border pt-3 text-xs text-muted-foreground">
            No saved reports in this browser yet. Save your current draft above
            to store a private server-calculated snapshot.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
