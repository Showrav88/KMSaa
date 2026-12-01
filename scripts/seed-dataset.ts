/**
 * Ingests sample-products.jsonl in batches of 250 with simple retry.
 */
import "./load-env";
import { assertSeedEnv } from "./seed-env-check";
import { createReadStream } from "fs";
import { createInterface } from "readline";
import { join } from "path";
import { getKmsCollection } from "../src/lib/mongodb";
import { embedManyTexts } from "../src/lib/ai";
import type { Gender, KmsNodeDocument } from "../src/types/taxonomy";
import { buildEmbeddingInput, extractSlugTokens } from "../src/lib/url-parser";

const BATCH_SIZE = 250;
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
      console.warn(`Retry in ${delay}ms…`, e);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

async function main() {
  assertSeedEnv();
  const filePath = join(process.cwd(), "data", "sample-products.jsonl");
  const rl = createInterface({ input: createReadStream(filePath) });

  const buffer: JsonlRow[] = [];
  let total = 0;
  const col = await getKmsCollection();
  const now = new Date();

  async function flush(rows: JsonlRow[]) {
    if (rows.length === 0) return;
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

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const url = row.url ?? `dataset-${total}-${i}`;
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
        embedding: embeddings[i],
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
    console.log(`Ingested ${total} rows`);
  }

  for await (const line of rl) {
    if (!line.trim()) continue;
    const row = JSON.parse(line) as JsonlRow;
    buffer.push(row);
    if (buffer.length >= BATCH_SIZE) {
      const chunk = buffer.splice(0, BATCH_SIZE);
      await flush(chunk);
    }
  }
  await flush(buffer);
  console.log("Dataset seed complete.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});