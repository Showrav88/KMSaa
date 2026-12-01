# Apparel KMS Portal

Self-learning **Category** (Google Product Taxonomy) and **Gender** classification for global apparel and accessories, using URL slugs, MongoDB Atlas Vector Search, and **Google Gemini** (free-tier friendly).

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind
- MongoDB Atlas — one **cluster URI** can hold many databases; KMS defaults to `apparel_kms.taxonomy_nodes`, or set `MONGODB_DB_NAME=test` to use your existing `test` database on the same cluster
- Vercel AI SDK + `@ai-sdk/google` (`gemini-embedding-001`, `gemini-2.0-flash`)

## Setup

1. In the **repo root** (same folder as `package.json`), copy `.env.example` → `.env.local` and set:

   On Windows (`D:\KMSaa\.env.local` — not inside `src\`). If the file is missing, older scripts failed with `node: .env.local: not found`.
   - `MONGODB_URI` — from Atlas: **Connect → Drivers** → copy `mongodb+srv://...` (cluster-wide; not tied to one database)
   - Optional `MONGODB_DB_NAME=test` if you want KMS data beside `notes` / `posts` / `users`
   - `GOOGLE_GENERATIVE_AI_API_KEY` ([Google AI Studio](https://aistudio.google.com/apikey))

2. Create the vector index — see [docs/atlas-vector-index.md](docs/atlas-vector-index.md).

3. Install and seed (seeds **do not run** from `next start` alone):

```bash
npm install
npm run seed:taxonomy
npm run seed:dataset
```

   Or one shot: `npm run seed:all`. On Render, `preDeployCommand` runs `seed:if-empty` when the collection has zero documents.

4. Check data: open `GET /api/kms/status` on your deploy (shows DB name, document count).

4. Dev server:

```bash
npm run dev
```

## Deploy on Render

1. Connect this repo as a **Web Service**.
2. Render reads `render.yaml` (build: `npm run build`, start: `npm start`).
3. Set environment variables in the Render dashboard:
   - `MONGODB_URI`
   - `GOOGLE_GENERATIVE_AI_API_KEY`

## Classify inputs

**Required:** `url` only. The engine derives title from URL slug tokens, optionally fetches page `<title>` / meta (`autoFetchMetadata: true`), and uses title, description, and site category when you supply them for harder cases.

**Gemini usage:** Every request still uses **embeddings** for vector search. When `KMS_SKIP_LLM_ON_HIT=true` (default), a KMS hit (≥0.85) skips Gemini **chat** — category comes from MongoDB.

## API

- `POST /api/classify` — `{ url, title?, description?, siteProductType?, autoFetchMetadata? }` or `{ items: [...] }`
- `POST /api/kms/verify` — human verify lock: `{ normalizedKey, categoryPath, gender, embeddingText }`

## Architecture

See [PLAN.md](PLAN.md) for the full master plan.