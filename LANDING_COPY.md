# TokenPilot — Landing Page Copy (`LANDING_COPY.md`)

> Matches the implemented landing page (`/`) on the personal, non-commercial Vercel Hobby prototype. Zero fabricated testimonials, customer logos, or unverified savings percentages.

## Hero
- **Headline (4 words, ≤10w):** Stop Overpaying for AI.
- **Subheadline (19 words, ≤25w):** Analyze your LLM usage, discover smarter model choices, and uncover opportunities to reduce your AI infrastructure costs.
- **Primary CTA:** Analyze My AI Costs → `/analyze`
- **Secondary CTA:** See How It Works → `#how-it-works`

## Illustrative Preview Label (Mocked Proof Disclosure)
The hero dashboard preview uses a **clearly labeled illustrative example** showing how baseline spend, sequential optimization levers, and estimated savings appear in TokenPilot — never presented as a real customer result or guaranteed discount.

## How It Works (3 Steps)
1. **Describe your AI workload:** Enter models, monthly requests, token averages, quality requirements, caching prefix share, and batch eligibility across 18 official USD models (or use optional local dev-only Ollama extraction).
2. **Analyze your current spending:** TokenPilot calculates deterministic USD costs in TypeScript using `decimal.js` — zero AI calls inside the math engine.
3. **Discover optimization opportunities:** Review non-double-counted savings from downgrade, routing, prompt caching, and batching, plus an isolated illustrative 20% committed-capacity scenario.

## Frequently Asked Questions (5 FAQs)
1. **How does TokenPilot calculate LLM costs?**  
   Every figure is computed deterministically in TypeScript using `decimal.js` against published USD per-million token prices (`PRICING_REGISTRY_VERSION = 2026-12-21-v4`). No AI model ever performs arithmetic.
2. **Do I need to create an account or give my email?**  
   No. You can add workloads, view full Recharts breakdowns, and download Markdown/JSON reports without signing in or submitting personal data.
3. **Does TokenPilot send my workload data to a paid LLM API?**  
   No. The external paid LLM API budget is strictly `$0`, and `ENABLE_AI_INTAKE` defaults to `false` in production. Optional plain-English extraction runs only via local loopback Ollama during development.
4. **Are prompt caching and batch discounts stacked automatically?**  
   No. TokenPilot only stacks caching and batch discounts where official provider docs explicitly confirm compatibility (currently Anthropic — conservatively discounted on uncached input + output only). Unverified or forbidden combinations claim `$0` stacked savings.
5. **Is the 20% Meterline committed-capacity discount guaranteed?**  
   No. It is an illustrative, configurable assumption kept visually separate from core provider savings. Eligibility and actual pricing must be confirmed, and promotional CTAs/lead capture remain disabled on Vercel Hobby.
