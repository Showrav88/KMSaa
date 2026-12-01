/**
 * Ingests sample-products.jsonl in batches with simple retry.
 */
import "./load-env";
import { assertSeedEnv } from "./seed-env-check";
import { readFileSync } from "fs";
import { join } from "path";
import { getKmsCollection } from "../src/lib/mongodb";
import { embedManyTexts } from "../src/lib/ai";
import type { Gender, KmsNodeDocument } from "../src/types/taxonomy";
import { buildEmbeddingInput, extractSlugTokens } from "../src/lib/url-parser";

const BATCH_SIZE = 8;
const MAX_RETRIES = 4;

interface JsonlRow {
  url?: string;
  title?: string;
  description?: string;
  category?: string;
  product_type?: string;
  gender?: string;
}

function mapGender(raw?: string): Gender {
  const g = (raw ?? "").toLowerCase();
  if (/\bwomen|\bfemale|\bgirl/.test(g)) return "Women";
  if (/\bmen|\bmale|\bboy/.test(g) && !/\bwomen/.test(g)) return "Men";
  if (/\bkid|\bchild/.test(g)) return "Kids";
  if (/\bunisex/.test(g)) return "Unisex";
  return "Unisex";
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      const delay = 1000 * 2 ** attempt;
      console.warn(`[seed:dataset] Retry in ${delay}ms…`, e);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

function loadRows(filePath: string): JsonlRow[] {
  const raw = readFileSync(filePath, "utf-8");
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as JsonlRow);
}

async function main() {
  assertSeedEnv();
  const filePath = join(process.cwd(), "data", "sample-products.jsonl");
  console.log(`[seed:dataset] Reading ${filePath}…`);
  const allRows = loadRows(filePath);
  console.log(
    `[seed:dataset] ${allRows.length} rows — calling Gemini embeddings (often 15–60s, not frozen)…`,
  );

  const col = await getKmsCollection();
  const now = new Date();
  let total = 0;

  for (let i = 0; i < allRows.length; i += BATCH_SIZE) {
    const rows = allRows.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const batchTotal = Math.ceil(allRows.length / BATCH_SIZE);
    console.log(
      `[seed:dataset] Batch ${batchNum}/${batchTotal}: embedding ${rows.length} products…`,
    );

    const texts = rows.map((row) => {
      const url = row.url ?? "";
      const slugTokens = url ? extractSlugTokens(url) : [];
      return buildEmbeddingInput({
        slugTokens,
        title: row.title ?? "",
        description: row.description ?? "",
        siteProductType: row.product_type ?? row.category ?? "",
      });
    });

    const embeddings = await withRetry(() => embedManyTexts(texts));
    console.log(`[seed:dataset] Batch ${batchNum}: writing to MongoDB…`);

    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      const url = row.url ?? `dataset-${total}-${j}`;
      const slugTokens = extractSlugTokens(url);
      const categoryPath =
        row.category?.startsWith("Apparel")
          ? row.category
          : `Apparel & Accessories > Clothing > ${row.product_type ?? "General"}`;

      const doc: KmsNodeDocument = {
        normalizedKey: `${slugTokens.join("-")}|${(row.title ?? "").toLowerCase().slice(0, 60)}`,
        categoryPath,
        gender: mapGender(row.gender),
        source: "seed_dataset",
        confidence: 0.95,
        hitCount: 0,
        embedding: embeddings[j],
        createdAt: now,
        updatedAt: now,
      };

      await col.updateOne(
        { normalizedKey: doc.normalizedKey },
        { $set: doc },
        { upsert: true },
      );
    }
    total += rows.length;
    console.log(`[seed:dataset] Ingested ${total} / ${allRows.length}`);
  }

  console.log("[seed:dataset] Dataset seed complete.");
  process.exit(0);
}

main().catch((e) => {
  console.error("[seed:dataset] FAILED:", e);
  process.exit(1);
});