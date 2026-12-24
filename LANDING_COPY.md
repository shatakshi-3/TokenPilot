# TokenPilot — Landing Page Copy (`LANDING_COPY.md`)

> Concise, production-aligned copy for TokenPilot. No Meterline promotional CTAs, lead-generation forms, sales consultation CTAs, or unverified customer claims.

## A. Hero Section
- **Headline (6 words, ≤10 words):** Understand and Optimize Your AI Costs.
- **Subheadline (12 words, ≤25 words):** Compare model costs, discover savings opportunities, and generate actionable AI spending reports.
- **Primary CTA:** Analyze My AI Costs

## B. Product Benefits
- **Estimate AI workload costs:** Calculate deterministic monthly and annual USD spend from your request volumes and token averages.
- **Compare model pricing:** Inspect published per-million token rates across 18 models from 6 providers in one place.
- **Discover potential savings through optimization recommendations:** Identify non-double-counted opportunities from model downgrades, routing, prompt caching, and batch processing (savings are estimates, not guaranteed).
- **Understand baseline and optimized costs through charts:** Compare spend by workload, provider/model, input vs. output tokens, and optimization lever.
- **Download and share cost reports:** Export Markdown or JSON summaries, save reports, share public `/r/[publicId]` links, or email public report links.

## C. How TokenPilot Works
1. **Enter or describe an AI workload:** Add workload lines manually in `/analyze` (or use optional local dev-only Ollama extraction when enabled).
2. **Review the workload assumptions:** Check token averages, per-request max input tokens, quality requirements, caching prefix share, and latency sensitivity.
3. **Analyze estimated costs:** TokenPilot computes baseline USD spend deterministically in TypeScript using `decimal.js`.
4. **Compare optimization recommendations:** Review quality-eligible model options, stacking rules, and conditional pricing caveats.
5. **Review the results dashboard:** Inspect KPI totals, charts, and sequential savings breakdowns on `/results`.
6. **Download or share the report:** Export Markdown/JSON files, print, save a private snapshot, or share/email a public report link.

## D. Social Proof (Clearly Labeled Illustrative Example)
The landing page preview uses an **illustrative example (`Illustrative example · not live data`)** to demonstrate how baseline spend, sequential optimization, and projected savings appear in TokenPilot. It is **not** a real customer case study, verified testimonial, or adoption metric.

## E. Five FAQs
1. **What is TokenPilot?**  
   TokenPilot is an AI/LLM cost optimization web application that estimates monthly USD API spend from your workload assumptions and compares quality-eligible alternatives and optimization levers.
2. **How accurate are the cost estimates?**  
   Calculations are deterministic (`decimal.js`) against published USD rates (`PRICING_REGISTRY_VERSION = 2026-12-21-v4`), without AI-generated math. Results are planning estimates based on user-supplied volumes and assumptions—not verified provider invoices—and flag conditional pricing caveats (long-context thresholds, cache storage fees, regional premiums, and peak/off-peak schedules).
3. **Is my data stored?**  
   By default, workloads are stored only in your browser's `localStorage` draft. If you explicitly click **Save Report**, snapshots are stored in Supabase PostgreSQL as **private** by default (`HttpOnly` cookie ownership); public `/r/[publicId]` links strip private notes and management credentials.
4. **Does TokenPilot guarantee savings?**  
   No. Estimated savings depend on your actual traffic distribution, prompt cache hit rates, batch eligibility, and prompt-level quality validation on your own evaluation set.
5. **Which AI providers or models are supported?**  
   TokenPilot includes 18 registered models across 6 providers—OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and Groq (hosted open-weight)—plus custom USD price overrides for unlisted providers.
