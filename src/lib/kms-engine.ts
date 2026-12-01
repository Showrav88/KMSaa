import { ObjectId, type Document } from "mongodb";
import type { KmsNodeDocument, ClassifyItem, ClassifyResponseItem, Gender } from "@/types/taxonomy";
import {
  KMS_HIT_THRESHOLD,
  KMS_LEARN_THRESHOLD,
  VECTOR_INDEX_NAME,
} from "@/types/taxonomy";
import { getKmsCollection } from "@/lib/mongodb";
import {
  buildEmbeddingInput,
  buildNormalizedKey,
  detectGenderFromTokens,
  extractSlugTokens,
} from "@/lib/url-parser";
import {
  categoryFromSlugTokens,
  slugOnlyEmbeddingText,
} from "@/lib/slug-taxonomy";
import { embedText, enrichClassification, shouldSkipLlmOnKmsHit } from "@/lib/ai";
import { buildFastAlignedCopy } from "@/lib/slug-align";
import {
  resolveClassifyInput,
  type InputProvenance,
  type ResolvedClassifyItem,
} from "@/lib/resolve-input";

interface VectorSearchResult {
  doc: KmsNodeDocument;
  score: number;
}

async function vectorSearch(
  embedding: number[],
): Promise<VectorSearchResult[]> {
  const col = await getKmsCollection();
  const pipeline: Document[] = [
    {
      $vectorSearch: {
        index: VECTOR_INDEX_NAME,
        path: "embedding",
        queryVector: embedding,
        numCandidates: 50,
        limit: 3,
      },
    },
    {
      $addFields: {
        score: { $meta: "vectorSearchScore" },
      },
    },
  ];

  try {
    const results = await col.aggregate<KmsNodeDocument & { score: number }>(
      pipeline,
    ).toArray();

    return results.map((r) => ({
      doc: r,
      score: r.score ?? 0,
    }));
  } catch (err) {
    console.warn(
      "[kms] $vectorSearch failed (create Atlas index vector_index?):",
      err instanceof Error ? err.message : err,
    );
    return [];
  }
}

async function incrementHitCount(id: string): Promise<void> {
  const col = await getKmsCollection();
  await col.updateOne(
    { _id: new ObjectId(id) },
    { $inc: { hitCount: 1 }, $set: { updatedAt: new Date() } },
  );
}

async function upsertLearnedNode(params: {
  normalizedKey: string;
  categoryPath: string;
  gender: Gender;
  confidence: number;
  embedding: number[];
}): Promise<void> {
  const col = await getKmsCollection();
  const now = new Date();
  await col.updateOne(
    { normalizedKey: params.normalizedKey },
    {
      $set: {
        categoryPath: params.categoryPath,
        gender: params.gender,
        source: "ai_learned",
        confidence: params.confidence,
        embedding: params.embedding,
        updatedAt: now,
      },
      $setOnInsert: {
        hitCount: 0,
        createdAt: now,
      },
    },
    { upsert: true },
  );
}

export async function classifyProduct(
  item: ClassifyItem,
  provenance?: InputProvenance,
): Promise<ClassifyResponseItem> {
  const start = Date.now();
  const slugTokens = extractSlugTokens(item.url);
  const slugGender = detectGenderFromTokens(slugTokens);
  const title = item.title ?? "";
  const description = item.description ?? "";
  const siteProductType = item.siteProductType ?? "";
  const slugFirst =
    process.env.KMS_EMBED_SLUG_ONLY === "true" ||
    (!title.trim() && !description.trim() && !siteProductType.trim());

  const embeddingInput = slugFirst
    ? slugOnlyEmbeddingText(slugTokens)
    : buildEmbeddingInput({
        slugTokens,
        title,
        description,
        siteProductType,
      });

  const embedding = await embedText(embeddingInput);
  const matches = await vectorSearch(embedding);
  const top = matches[0];
  const kmsHit = top !== undefined && top.score >= KMS_HIT_THRESHOLD;

  if (kmsHit && top.doc._id) {
    await incrementHitCount(String(top.doc._id));
  }

  const titleSource = provenance?.titleSource ?? (item.title ? "provided" : "slug");
  const descriptionSource =
    provenance?.descriptionSource ?? (item.description ? "provided" : "empty");

  const fastPath = kmsHit && top && shouldSkipLlmOnKmsHit();
  let usedGemini = true;

  let categoryPath: string;
  let gender: Gender;
  let confidence: number;
  let alignedTitle: string;
  let alignedDescription: string;
  let reconciliationNote: string;
  let learned = false;

  if (fastPath) {
    usedGemini = false;
    categoryPath = top.doc.categoryPath;
    gender = slugGender ?? top.doc.gender;
    confidence = Math.max(top.score, top.doc.confidence);
    const aligned = buildFastAlignedCopy({
      slugTokens,
      title,
      description,
      categoryPath,
    });
    alignedTitle = aligned.alignedTitle;
    alignedDescription = aligned.alignedDescription;
    reconciliationNote =
      "KMS vector hit (≥0.85); classification from dataset — Gemini chat skipped.";
  } else if (!kmsHit && categoryFromSlugTokens(slugTokens)) {
    const slugCategory = categoryFromSlugTokens(slugTokens)!;
    usedGemini = false;
    categoryPath = slugCategory;
    gender = slugGender ?? "Unisex";
    confidence = top?.score ?? 0.72;
    const aligned = buildFastAlignedCopy({
      slugTokens,
      title,
      description,
      categoryPath,
    });
    alignedTitle = aligned.alignedTitle;
    alignedDescription = aligned.alignedDescription;
    reconciliationNote =
      top?.score
        ? `URL slug rules; weak KMS score ${top.score.toFixed(3)} — category from slug keywords.`
        : "URL slug keyword rules (vector index missing or no strong match).";
  } else {
    const enrichment = await enrichClassification({
      slugTokens,
      title,
      description,
      siteProductType,
      kmsMatchCategory: top?.doc.categoryPath ?? null,
      kmsScore: top?.score ?? null,
      slugGender,
    });

    categoryPath = enrichment.categoryPath;
    gender = enrichment.gender;
    confidence = enrichment.confidence;
    alignedTitle = enrichment.alignedTitle;
    alignedDescription = enrichment.alignedDescription;
    reconciliationNote = enrichment.reconciliationNote;

    if (kmsHit && top) {
      if (enrichment.confidence < top.doc.confidence) {
        categoryPath = top.doc.categoryPath;
        gender = top.doc.gender;
        confidence = Math.max(enrichment.confidence, top.score);
      }
    }

    if (slugGender && !kmsHit) {
      gender = slugGender;
    }

    learned =
      !kmsHit &&
      enrichment.confidence >= KMS_LEARN_THRESHOLD;

    if (learned) {
      const normalizedKey = buildNormalizedKey(slugTokens, title);
      await upsertLearnedNode({
        normalizedKey,
        categoryPath,
        gender,
        confidence: enrichment.confidence,
        embedding,
      });
    }
  }

  return {
    url: item.url,
    slugTokens,
    detectedGenderFromSlug: slugGender,
    kmsHit,
    kmsScore: top?.score ?? null,
    kmsMatchKey: top?.doc.normalizedKey ?? null,
    kmsMatchCategory: top?.doc.categoryPath ?? null,
    categoryPath,
    gender,
    confidence,
    alignedTitle,
    alignedDescription,
    reconciliationNote,
    learned,
    latencyMs: Date.now() - start,
    usedGemini,
    titleSource,
    descriptionSource,
  };
}

export async function classifyBatch(
  items: ResolvedClassifyItem[],
): Promise<ClassifyResponseItem[]> {
  const results: ClassifyResponseItem[] = [];
  for (const raw of items) {
    const { item, provenance } = await resolveClassifyInput(raw);
    results.push(await classifyProduct(item, provenance));
  }
  return results;
}

export async function verifyAndLock(params: {
  normalizedKey: string;
  categoryPath: string;
  gender: Gender;
  embeddingText: string;
}): Promise<{ ok: true; id: string }> {
  const embedding = await embedText(params.embeddingText);
  const col = await getKmsCollection();
  const now = new Date();
  const result = await col.updateOne(
    { normalizedKey: params.normalizedKey },
    {
      $set: {
        categoryPath: params.categoryPath,
        gender: params.gender,
        source: "human_verified",
        confidence: 1.0,
        embedding,
        updatedAt: now,
      },
      $setOnInsert: {
        hitCount: 0,
        createdAt: now,
      },
    },
    { upsert: true },
  );
  const id =
    result.upsertedId?.toString() ??
    (
      await col.findOne({ normalizedKey: params.normalizedKey }, { projection: { _id: 1 } })
    )?._id?.toString() ??
    "";
  return { ok: true, id };
}