# TokenPilot — Go-To-Market Strategy (`GTM.md`)

> **Prototype Note:** Live lead capture, promotional Meterline CTAs, and transactional emails are **disabled** (`false`) in the personal, non-commercial Vercel Hobby deployment. This document outlines the intended commercial go-to-market plan once hosted on commercially eligible infrastructure.

## Target Customer & Persona

The sharpest initial buyer is a **seed-to-Series B CTO or founding AI engineer** at a B2B SaaS company running **\$3,000–\$50,000/month** across OpenAI, Anthropic, or Google APIs for production customer-facing chat, RAG, or background extraction pipelines. They are technically skeptical of black-box calculators, have no dedicated FinOps engineer, and want auditable per-model math they can verify against provider pricing pages before asking their team to change production prompts.

## Buying Triggers

1. **Surprise invoice spike** after a feature launch, context-window bump, or traffic jump.
2. **Board or runway review** pushing founders to cut gross-margin drag from inference spend.
3. **Architecture migration** (e.g., moving overnight batch jobs off interactive endpoints or evaluating prompt caching).

## Core Positioning

*"Stop overpaying for AI — without blindly downgrading quality."* Unlike vendor-biased savings widgets that sum overlapping discounts, TokenPilot separates baseline spend, sequential optimization levers, conditional pricing caveats, and an illustrative 20% committed-capacity scenario. Every price links directly to official provider documentation with a verification date.

## Acquisition Channels (Zero-to-Low Budget)

1. **Engineering Communities (Hacker News / Reddit `r/LocalLLaMA`, `r/SaaS`):** Launch a Show HN post leading with concrete methodology discoveries (e.g., why naive cache+batch stacking overstates savings, and exact long-context multipliers across 18 current models). Zero gating — full results load without email or login.
2. **Shareable Report Loops (`/r/[publicId]`):** When an engineer shares a sanitized report URL in Slack, Discord, or X, the dynamic `1200×630` Open Graph card surfaces the verified USD savings calculation, driving qualified peer traffic back to `/analyze`.
3. **Developer Newsletters & Pricing Changelogs:** Publish monthly diffs whenever `PRICING_REGISTRY_VERSION` updates across the 6 tracked providers, earning recurring organic citations rather than one-off ad clicks.
4. **Founder / CTO Direct Outreach (Post-Commercial Migration):** Share an illustrative benchmark report for common workload shapes (support bot + nightly classification) to earn 15-minute review calls.

## Intended Meterline Conversion Funnel (Commercial Hosting Only)

- **Low savings (`< $50/mo`):** Honest efficiency confirmation + optional price-drop alert hook (disabled on Hobby).
- **Standard savings (`$50–$1,000/mo`):** Exportable Markdown/JSON report + shareable URL.
- **High savings (`> $1,000/mo`):** Surfaces the illustrative 20% committed-capacity scenario alongside an optional Meterline inquiry CTA (`ENABLE_METERLINE_CTA=true`, `ENABLE_LEAD_CAPTURE=true`). All lead capture requires explicit consent and runs only after migrating off Vercel Hobby.
