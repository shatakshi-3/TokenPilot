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

## Acquisition Channels & First 100 Users in 30 Days ($0 Budget)

1. **Engineering Communities (Show HN, `r/LocalLLaMA`, `r/SaaS`, AI Engineer Discord servers, and X `#buildinpublic` / AI Infra threads):** Launch with concrete methodology findings (why naive cache+batch stacking overstates savings, and exact long-context multipliers across 18 models) — targeting 45–55 initial users in Week 1–2 with zero gating.
2. **Developer Newsletters & Pricing Changelogs:** Pitch curated AI engineering newsletters (*Ben's Bites*, *TLDR AI*, *Latent Space*) with monthly diffs whenever `PRICING_REGISTRY_VERSION` updates — targeting 20–30 users in Week 2–3.
3. **Shareable Report Loops (`/r/[publicId]`):** Engineers sharing sanitized `/r/[publicId]` URLs and dynamic `1200×630` OG cards in team Slack/Discord channels bring 20–25 peer users organically by Day 30.
4. **Meterline-Only Channel (Illustrative Assumption):** Meterline's existing cloud/FinOps invoice-review customer base and billing-partner referrals (unavailable to generic calculators) can embed TokenPilot as a pre-commitment sizing audit once hosted commercially.

## Realistic Week-One Success Metrics (Illustrative)
- **40–60 unique `/analyze` visits**, **20+ completed `/results` sessions**, **5+ shared/exported reports**, and **3+ qualitative engineering feedback replies** (no paid ads).

## Intended Meterline Conversion Funnel (Commercial Hosting Only)

- **Low savings (`< $50/mo`):** Honest efficiency confirmation + optional price-drop alert hook (disabled on Hobby).
- **Standard savings (`$50–$1,000/mo`):** Exportable Markdown/JSON report + shareable URL.
- **High savings (`> $1,000/mo`):** Surfaces the illustrative 20% committed-capacity scenario alongside an optional Meterline inquiry CTA (`ENABLE_METERLINE_CTA=true`, `ENABLE_LEAD_CAPTURE=true`). All lead capture requires explicit consent and runs only after migrating off Vercel Hobby.
