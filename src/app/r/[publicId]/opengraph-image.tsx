import { ImageResponse } from "next/og";
import {
  buildOgPayload,
  resolvePublicReportState,
} from "@/lib/reports/share-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "TokenPilot LLM Cost Optimization Report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

interface OgImageProps {
  params: Promise<{ publicId: string }>;
}

export default async function OpenGraphImage({ params }: OgImageProps) {
  const { publicId } = await params;
  const state = await resolvePublicReportState(publicId);
  const payload = buildOgPayload(state);

  if (!payload.isPublic) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#0f172a",
            color: "#f8fafc",
            padding: "64px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              T
            </div>
            <div style={{ display: "flex", fontSize: "30px", fontWeight: 700 }}>
              TokenPilot
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div
              style={{
                display: "flex",
                fontSize: "52px",
                fontWeight: 700,
                lineHeight: 1.15,
              }}
            >
              LLM Cost Optimization Report
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "26px",
                color: "#94a3b8",
              }}
            >
              Deterministic USD estimates · transparent pricing methodology
            </div>
          </div>
          <div style={{ display: "flex", fontSize: "20px", color: "#64748b" }}>
            This report is private or not publicly available.
          </div>
        </div>
      ),
      {
        ...size,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const workloadLabel = `${payload.workloadCount} workload${payload.workloadCount === 1 ? "" : "s"} · deterministic USD math`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Brand Row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "10px",
                backgroundColor: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              T
            </div>
            <div style={{ display: "flex", fontSize: "28px", fontWeight: 700 }}>
              TokenPilot
            </div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "18px",
              color: "#cbd5e1",
              backgroundColor: "#1e293b",
              padding: "8px 16px",
              borderRadius: "999px",
            }}
          >
            {`Registry ${payload.pricingVersion}`}
          </div>
        </div>

        {/* Title & Main Savings */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "34px",
              fontWeight: 600,
              color: "#cbd5e1",
            }}
          >
            {payload.title}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
            <div
              style={{
                display: "flex",
                fontSize: "72px",
                fontWeight: 700,
                color: "#34d399",
              }}
            >
              {`${payload.monthlySavings}/mo`}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "30px",
                fontWeight: 600,
                color: "#6ee7b7",
              }}
            >
              {`est. saved (${payload.savingsPct})`}
            </div>
          </div>
          <div style={{ display: "flex", gap: "36px", fontSize: "24px" }}>
            <div style={{ display: "flex", color: "#94a3b8" }}>
              {`Baseline: ${payload.baseline}/mo`}
            </div>
            <div style={{ display: "flex", color: "#e2e8f0" }}>
              {`Optimized: ${payload.optimized}/mo`}
            </div>
            <div style={{ display: "flex", color: "#94a3b8" }}>
              {`Annual est.: ${payload.annualSavings}/yr`}
            </div>
          </div>
        </div>

        {/* Disclaimer Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "18px",
            color: "#64748b",
            borderTop: "1px solid #334155",
            paddingTop: "20px",
          }}
        >
          <div style={{ display: "flex" }}>{workloadLabel}</div>
          <div style={{ display: "flex" }}>
            Estimated projection — not an invoice or guarantee
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    },
  );
}
