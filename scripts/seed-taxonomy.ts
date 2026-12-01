/**
 * Seeds Google Apparel taxonomy paths into MongoDB with embeddings.
 * Requires Atlas Vector Search index `vector_index` on `embedding` (768 dims, gemini-embedding-001).
 */
import "./load-env";
import { assertSeedEnv } from "./seed-env-check";
import { readFileSync } from "fs";
import { join } from "path";
import { getKmsCollection } from "../src/lib/mongodb";
import { embedManyTexts } from "../src/lib/ai";
import type { KmsNodeDocument } from "../src/types/taxonomy";

const BATCH = 32;
const APPAREL_PREFIX = "Apparel & Accessories";

function parseTaxonomyLines(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith(APPAREL_PREFIX))
    .filter((line) => line.length > 0);
}

async function main() {
  assertSeedEnv();
  const filePath = join(process.cwd(), "data", "google-taxonomy.txt");
  const lines = parseTaxonomyLines(readFileSync(filePath, "utf-8"));
  console.log(`Seeding ${lines.length} taxonomy paths…`);

  const col = await getKmsCollection();
  const now = new Date();

  for (let i = 0; i < lines.length; i += BATCH) {
    const chunk = lines.slice(i, i + BATCH);
    console.log(
      `  Embedding batch ${Math.floor(i / BATCH) + 1}/${Math.ceil(lines.length / BATCH)} (${chunk.length} paths)…`,
    );
    const embeddings = await embedManyTexts(
      chunk.map((p) => `taxonomy category: ${p}`),
    );

    const docs: KmsNodeDocument[] = chunk.map((categoryPath, idx) => ({
      normalizedKey: `taxonomy|${categoryPath.toLowerCase().replace(/\s*>\s*/g, ">")}`,
      categoryPath,
      gender: "Unisex",
      source: "seed_taxonomy",
      confidence: 1.0,
      hitCount: 0,
      embedding: embeddings[idx],
      createdAt: now,
      updatedAt: now,
    }));

    for (const doc of docs) {
      await col.updateOne(
        { normalizedKey: doc.normalizedKey },
        { $set: doc },
        { upsert: true },
      );
    }
    console.log(`  ${Math.min(i + BATCH, lines.length)} / ${lines.length}`);
  }

  console.log("Done.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});