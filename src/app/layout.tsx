import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PrototypeBanner } from "@/components/layout/prototype-banner";
import { getPublicFeatureFlags } from "@/lib/config/public-flags";
import { getServerEnv } from "@/lib/config/env";
import { getTrustedOrigin } from "@/lib/security/csrf";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export function generateMetadata(): Metadata {
  const origin = getTrustedOrigin(getServerEnv().NEXT_PUBLIC_SITE_URL);
  return {
    metadataBase: new URL(origin),
    title: {
      default: "TokenPilot — Stop Overpaying for AI",
      template: "%s | TokenPilot",
    },
    description:
      "Analyze your LLM usage, compare smarter model choices, and uncover defensible opportunities to reduce AI infrastructure costs — with transparent deterministic math.",
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const flags = getPublicFeatureFlags();

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
        >
          Skip to main content
        </a>
        <PrototypeBanner appMode={flags.appMode} />
        <SiteHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
