import { Info } from "lucide-react";

interface PrototypeBannerProps {
  appMode: "prototype" | "production";
}

export function PrototypeBanner({ appMode }: PrototypeBannerProps) {
  if (appMode !== "prototype") return null;

  return (
    <div
      role="note"
      className="no-print border-b border-assumption-border bg-assumption-bg text-assumption"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium sm:px-6">
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Personal non-commercial prototype (USD only) · Zero paid AI APIs · No
          lead capture or personal data collection active
        </span>
      </div>
    </div>
  );
}
