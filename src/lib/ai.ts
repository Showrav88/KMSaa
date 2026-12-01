import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { embed, embedMany, generateObject } from "ai";
import {
  EMBEDDING_DIMENSIONS,
  EnrichmentSchema,
  type EnrichmentResult,
} from "@/types/taxonomy";
import { getChatModelId, getEmbeddingModelId } from "@/lib/model-config";

function geminiApiKey(): string | undefined {
  return (
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim()
  );
}

const google = createGoogleGenerativeAI({
  apiKey: geminiApiKey(),
});

const embeddingProviderOptions = {
  google: {
    outputDimensionality: EMBEDDING_DIMENSIONS,
    taskType: "SEMANTIC_SIMILARITY" as const,
  },
};

export async function embedText(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: google.textEmbeddingModel(getEmbeddingModelId()),
    value: text,
    providerOptions: embeddingProviderOptions,
  });
  return embedding;
}

export async function embedManyTexts(texts: string[]): Promise<number[][]> {
  const { embeddings } = await embedMany({
    model: google.textEmbeddingModel(getEmbeddingModelId()),
    values: texts,
    providerOptions: embeddingProviderOptions,
  });
  return embeddings;
}

export async function enrichClassification(params: {
  slugTokens: string[];
  title: string;
  description: string;
  siteProductType: string;
  kmsMatchCategory: string | null;
  kmsScore: number | null;
  slugGender: string | null;
}): Promise<EnrichmentResult> {
  const { object } = await generateObject({
    model: google(getChatModelId()),
    schema: EnrichmentSchema,
    prompt: `You classify apparel and accessories products into Google Product Taxonomy paths (must start with "Apparel & Accessories >").

PRIMARY SIGNAL: URL slug tokens (trust these most).

INPUT:
- URL slug tokens: ${params.slugTokens.join(", ")}
- Title: ${params.title || "(none)"}
- Description: ${params.description.slice(0, 400) || "(none)"}
- External site product type: ${params.siteProductType || "(none)"}
- KMS vector match category: ${params.kmsMatchCategory ?? "(no KMS hit)"}
- KMS similarity score: ${params.kmsScore ?? "N/A"}
- Gender hint from URL slug: ${params.slugGender ?? "none"}

RULES:
1. Reconciliation: Trust the KMS category over vague external tags like "New Arrivals", "Sale", "Featured". Only override KMS when external type is a specific garment noun that clearly contradicts KMS.
2. Gender: Prefer explicit slug tokens (women before men). Use title/description if slug is ambiguous.
3. Alignment: Rewrite alignedTitle and alignedDescription to sound natural but preserve exact garment/accessory nouns and key modifiers from the URL slug tokens.
4. Set confidence 0.0-1.0 based on certainty.`,
  });
  return object;
}

export function assertAiConfigured(): void {
  if (!geminiApiKey()) {
    throw new Error(
      "GOOGLE_GENERATIVE_AI_API_KEY or GEMINI_API_KEY is not set",
    );
  }
}

/** Default: skip Gemini chat when KMS vector score >= hit threshold */
export function shouldSkipLlmOnKmsHit(): boolean {
  return process.env.KMS_SKIP_LLM_ON_HIT !== "false";
}