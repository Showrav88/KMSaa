# Project Master Plan: Self-Learning Apparel & Accessories KMS Engine

See repository implementation under `src/` — this file mirrors the architectural spec provided for Cursor agents.

## Implemented paths

| Planned path | Status |
|--------------|--------|
| `src/types/taxonomy.ts` | Done |
| `src/lib/mongodb.ts` | Done |
| `src/lib/url-parser.ts` | Done |
| `src/lib/kms-engine.ts` | Done (+ `src/lib/ai.ts` for Gemini) |
| `scripts/seed-taxonomy.ts` | Done |
| `scripts/seed-dataset.ts` | Done |
| `scripts/test-accuracy.ts` | Done |
| `src/app/api/classify/route.ts` | Done |
| `src/app/api/kms/verify/route.ts` | Done |
| `src/app/page.tsx` | Done |

## AI provider

Default: **Gemini** via `GOOGLE_GENERATIVE_AI_API_KEY`, not OpenAI.

## Thresholds

- KMS hit: `>= 0.85`
- Continuous learn upsert: `>= 0.88`