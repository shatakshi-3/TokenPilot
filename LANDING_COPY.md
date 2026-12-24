# TokenPilot — Landing Page Copy (`LANDING_COPY.md`)

> Matches the implemented landing page (`/`) on the personal, non-commercial Vercel Hobby prototype. Zero fabricated testimonials, customer logos, or unverified savings percentages.

## Hero
- **Headline (4 words, ≤10 words):** Stop Overpaying for AI.
- **Subheadline (19 words, ≤25 words):** Analyze your LLM usage, discover smarter model choices, and uncover opportunities to reduce your AI infrastructure costs.
- **Primary CTA:** Analyze My AI Costs → `/analyze`
- **Secondary CTA:** See How It Works → `#how-it-works`

## Social Proof Block (Clearly Labeled Mocked / Illustrative)
The hero dashboard preview uses a **clearly labeled illustrative example (`Illustrative example · not live data`)** showing how baseline spend (`$4,200`), sequential optimization (`$1,680`), and projected annual savings (`$30,240`) appear in TokenPilot — never presented as a real customer testimonial or guaranteed discount.

## How It Works (3 Steps)
1. **Describe your AI workload:** Enter models, monthly requests, token averages, quality requirements, caching prefix share, and batch eligibility across 18 official USD models (or use optional local dev-only Ollama extraction).
2. **Analyze your current spending:** TokenPilot calculates deterministic USD costs in TypeScript using `decimal.js` — zero AI calls inside the math engine.
3. **Discover optimization opportunities:** Review non-double-counted savings from downgrade, routing, prompt caching, and batching, plus an isolated illustrative 20% committed-capacity scenario.

## Frequently Asked Questions (5 FAQs)
1. **Is my data stored?**  
   By default, your workloads stay in your browser (`localStorage` draft) and are never sent to a server. If you explicitly click **Save Report** (when Supabase is configured), reports default to **private** and are accessible only via your scoped `HttpOnly` management cookie; public `/r/[publicId]` links strip private notes and management credentials.
2. **How accurate is this?**  
   Every calculation is deterministic (`decimal.js`) using published USD per-million token rates (`PRICING_REGISTRY_VERSION = 2026-12-21-v4`) and sequential non-double-counted levers. Results are transparent planning estimates based on your input assumptions—not verified provider invoices—and flag conditional pricing caveats (long-context thresholds, cache storage fees, regional premiums, and peak/off-peak schedules).
3. **Do I need to create an account or give my email?**  
   No. You can add workloads, inspect all Recharts breakdowns, and download Markdown/JSON reports without signing in or submitting an email address.
4. **Does TokenPilot send my workload data to a paid LLM API?**  
   No. The external paid LLM API budget is strictly `$0`, and `ENABLE_AI_INTAKE` defaults to `false` in production.
5. **Is the 20% Meterline committed-capacity discount guaranteed?**  
   No. It is an illustrative, configurable assumption kept visually separate from core provider savings, and promotional CTAs/lead capture remain disabled on Vercel Hobby.
