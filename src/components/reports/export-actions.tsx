"use client";

import { useState } from "react";
import { Check, Copy, Download, FileJson, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateReportJson } from "@/lib/export/json";
import {
  generateReportMarkdown,
  generateReportSummaryText,
} from "@/lib/export/markdown";
import type { ExportableReportData } from "@/lib/export/types";

interface ExportActionsProps {
  data: ExportableReportData;
}

function slugifyFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "tokenpilot-report";
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function ExportActions({ data }: ExportActionsProps) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function handleDownloadMarkdown() {
    const md = generateReportMarkdown(data);
    triggerDownload(
      md,
      `${slugifyFilename(data.title)}.md`,
      "text/markdown;charset=utf-8",
    );
    setFeedback("Downloaded Markdown report.");
  }

  function handleDownloadJson() {
    const json = generateReportJson(data);
    triggerDownload(
      json,
      `${slugifyFilename(data.title)}.json`,
      "application/json;charset=utf-8",
    );
    setFeedback("Downloaded JSON report.");
  }

  async function handleCopySummary() {
    const summary = generateReportSummaryText(data);
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setFeedback("Copied report summary to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback("Clipboard access was blocked; use Download Markdown or JSON instead.");
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div
      className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-muted p-3"
      aria-label="Report export actions"
      data-testid="export-actions"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleDownloadMarkdown}
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Download Markdown
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleDownloadJson}
      >
        <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
        Download JSON
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handlePrint}>
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        Print
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleCopySummary}>
        {copied ? (
          <Check className="h-3.5 w-3.5 text-savings" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {copied ? "Copied" : "Copy Summary"}
      </Button>
      {feedback ? (
        <span
          role="status"
          aria-live="polite"
          className="text-xs text-muted-foreground sm:ml-2"
        >
          {feedback}
        </span>
      ) : null}
    </div>
  );
}
