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
import { embedText, enrichClassification } from "@/lib/ai";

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

  const results = await col.aggregate<KmsNodeDocument & { score: number }>(
    pipeline,
  ).toArray();

  return results.map((r) => ({
    doc: r,
    score: r.score ?? 0,
  }));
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
): Promise<ClassifyResponseItem> {
  const start = Date.now();
  const slugTokens = extractSlugTokens(item.url);
  const slugGender = detectGenderFromTokens(slugTokens);
  const embeddingInput = buildEmbeddingInput({
    slugTokens,
    title: item.title,
    description: item.description,
    siteProductType: item.siteProductType,
  });

  const embedding = await embedText(embeddingInput);
  const matches = await vectorSearch(embedding);
  const top = matches[0];
  const kmsHit = top !== undefined && top.score >= KMS_HIT_THRESHOLD;

  if (kmsHit && top.doc._id) {
    await incrementHitCount(String(top.doc._id));
  }

  const enrichment = await enrichClassification({
    slugTokens,
    title: item.title,
    description: item.description,
    siteProductType: item.siteProductType,
    kmsMatchCategory: top?.doc.categoryPath ?? null,
    kmsScore: top?.score ?? null,
    slugGender,
  });

  let categoryPath = enrichment.categoryPath;
  let gender = enrichment.gender;
  let confidence = enrichment.confidence;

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

  const learned =
    !kmsHit &&
    enrichment.confidence >= KMS_LEARN_THRESHOLD;

  if (learned) {
    const normalizedKey = buildNormalizedKey(slugTokens, item.title);
    await upsertLearnedNode({
      normalizedKey,
      categoryPath,
      gender,
      confidence: enrichment.confidence,
      embedding,
    });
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
    alignedTitle: enrichment.alignedTitle,
    alignedDescription: enrichment.alignedDescription,
    reconciliationNote: enrichment.reconciliationNote,
    learned,
    latencyMs: Date.now() - start,
  };
}

export async function classifyBatch(
  items: ClassifyItem[],
): Promise<ClassifyResponseItem[]> {
  const results: ClassifyResponseItem[] = [];
  for (const item of items) {
    results.push(await classifyProduct(item));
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