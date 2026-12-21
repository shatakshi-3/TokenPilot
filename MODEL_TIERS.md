# TokenPilot — Model Quality Tiers by Task Type

**Last Updated:** `2026-12-21`  
**Synced with:** [src/lib/pricing/catalog.ts](file:///Users/shatakshidubey/Documents/TokenPilot/src/lib/pricing/catalog.ts)  
**Primary External Leaderboard Reference:** Arena AI / LMArena Leaderboard — https://lmarena.ai/leaderboard (human-preference Bradley-Terry/Elo ratings across text, coding, and reasoning).

> **Important Caveat:** Quality tiers (`frontier`, `balanced`, `budget`) are **heuristic eligibility filters**, **not** claims that two models perform identically on your private prompts. Always validate a candidate model against a representative eval set before migrating production traffic.

---

## 1. Eligibility Rules Used by the Cost Engine

- **`"must stay frontier"`** → only models classified as `frontier` for that task type are eligible (and default routing easy-split is `0%`).
- **`"good enough is fine"`** → `frontier` and `balanced` models are eligible.
- **`"cheapest that works"`** → `frontier`, `balanced`, and `budget` models are eligible.

---

## 2. Per-Model Tier Placements & Evidence Links

| Model (`catalog.ts` ID) | Provider Tier | `chat` | `classification/extraction` | `summarisation` | `code generation` | `RAG/Q&A` | `agentic/multi-step` | Source Reference |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `openai/gpt-6.2-astra` | Flagship | frontier | frontier | frontier | frontier | frontier | frontier | https://openai.com/api/pricing/ & https://lmarena.ai/leaderboard |
| `openai/gpt-6.2-sol` | Mid | balanced | frontier | frontier | balanced | balanced | balanced | https://openai.com/api/pricing/ |
| `openai/gpt-6-luna` | Small | budget | balanced | budget | budget | budget | budget | https://openai.com/api/pricing/ |
| `anthropic/claude-opus-5.5` | Flagship | frontier | frontier | frontier | frontier | frontier | frontier | https://docs.anthropic.com/en/docs/about-claude/pricing & https://lmarena.ai/leaderboard |
| `anthropic/claude-sonnet-5.5` | Mid | balanced | frontier | frontier | frontier | balanced | balanced | https://docs.anthropic.com/en/docs/about-claude/pricing |
| `anthropic/claude-haiku-5.5` | Small | budget | balanced | balanced | budget | budget | budget | https://docs.anthropic.com/en/docs/about-claude/pricing |
| `google/gemini-4-carbon` | Flagship | frontier | frontier | frontier | frontier | frontier | frontier | https://ai.google.dev/gemini-api/docs/pricing & https://lmarena.ai/leaderboard |
| `google/gemini-4-hydrogen` | Mid | balanced | frontier | frontier | balanced | balanced | balanced | https://ai.google.dev/gemini-api/docs/pricing |
| `google/gemini-3.5-flash-lite` | Small | budget | balanced | budget | budget | budget | budget | https://ai.google.dev/gemini-api/docs/pricing |
| `mistral/mistral-large-4` | Flagship | frontier | frontier | frontier | balanced | frontier | balanced | https://mistral.ai/pricing/ |
| `mistral/mistral-small-4` | Mid | balanced | balanced | balanced | budget | balanced | budget | https://mistral.ai/pricing/ |
| `mistral/ministral-3-3b` | Small | budget | budget | budget | budget | budget | budget | https://mistral.ai/pricing/ |
| `deepseek/deepseek-v4-pro-peak` | Flagship | frontier | frontier | frontier | frontier | frontier | frontier | https://api-docs.deepseek.com/quick_start/pricing |
| `deepseek/deepseek-v4-pro-offpeak` | Mid (same weights, off-peak) | frontier | frontier | frontier | frontier | frontier | frontier | https://api-docs.deepseek.com/quick_start/pricing |
| `deepseek/deepseek-flash` | Small | balanced | frontier | balanced | balanced | balanced | budget | https://api-docs.deepseek.com/quick_start/pricing |
| `groq/qwen3.8-27b` | Flagship (preview) | balanced | balanced | balanced | balanced | balanced | budget | https://console.groq.com/docs/models |
| `groq/gpt-oss-120b` | Mid | balanced | balanced | balanced | budget | balanced | budget | https://console.groq.com/docs/models |
| `groq/gpt-oss-20b` | Small | budget | budget | budget | budget | budget | budget | https://console.groq.com/docs/models |

---

## 3. Where We Had to Use Judgment (Honest Notes)

1. **Simple tasks promote mid-tier models:** Classification/extraction and summarisation are less sensitive to frontier reasoning depth than multi-step agentic tool loops or complex refactors, so mid-tier models (`gpt-6.2-sol`, `claude-sonnet-5.5`, `gemini-4-hydrogen`) are marked `frontier`-eligible for those specific tasks. This is an architectural judgment call and should be validated on domain-specific edge cases (e.g., legal or medical extraction).
2. **DeepSeek Peak vs. Off-Peak entries:** Because DeepSeek's official API lists only 2 active models (`deepseek-v4-pro` and `deepseek-flash`), `deepseek-v4-pro-offpeak` shares the exact same weights and quality tier as `deepseek-v4-pro-peak` — the only difference is scheduling flexibility outside UTC peak hours. Note that latency-sensitive global traffic cannot always restrict itself to off-peak hours.
3. **Open-weight hosted models (Groq):** Classic Meta Llama endpoints shifted to Enterprise/Contact Sales on Groq's self-serve tier, so we mapped `gpt-oss-120b`, `gpt-oss-20b`, and `qwen3.8-27b`. We conservatively capped `qwen3.8-27b` at `balanced` (not `frontier`) because it is labeled Preview and has a smaller parameter count than flagship closed models.
4. **Mistral Large 4 on `code generation` / `agentic/multi-step`:** Marked `balanced` rather than `frontier` conservatively until task-specific coding/agentic eval comparisons are independently reviewed.
5. **No universal equivalence claim:** Users requiring strict JSON conformance, multilingual nuance, safety filters, or zero hallucination tolerance must test top candidate recommendations using their own golden evaluation set.
6. **Phase 6 Provisional Status:** No numeric third-party benchmark scores are invented or hardcoded in this repo. Every tier placement combines official provider positioning with Arena AI / LMArena leaderboard context (`https://lmarena.ai/leaderboard`) and should be treated as a **provisional eligibility filter** — explainable to engineers, subject to change as models evolve.
