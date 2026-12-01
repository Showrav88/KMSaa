import type { ObjectId } from "mongodb";
import { z } from "zod";

export const GenderSchema = z.enum(["Men", "Women", "Unisex", "Kids"]);
export type Gender = z.infer<typeof GenderSchema>;

export const KmsSourceSchema = z.enum([
  "seed_taxonomy",
  "seed_dataset",
  "ai_learned",
  "human_verified",
]);
export type KmsSource = z.infer<typeof KmsSourceSchema>;

export interface KmsNodeDocument {
  _id?: ObjectId;
  normalizedKey: string;
  categoryPath: string;
  gender: Gender;
  source: KmsSource;
  confidence: number;
  hitCount: number;
  embedding: number[];
  createdAt: Date;
  updatedAt: Date;
}

export const ClassifyItemSchema = z.object({
  url: z.string().url(),
  title: z.string().optional().default(""),
  description: z.string().optional().default(""),
  siteProductType: z.string().optional().default(""),
  /** When true, server fetches HTML for title/description only if those fields are empty */
  autoFetchMetadata: z.boolean().optional().default(false),
});

export const ClassifyRequestSchema = z.union([
  ClassifyItemSchema,
  z.object({ items: z.array(ClassifyItemSchema).min(1).max(50) }),
]);

export type ClassifyItem = z.input<typeof ClassifyItemSchema>;

export const EnrichmentSchema = z.object({
  categoryPath: z
    .string()
    .describe("Canonical Google Product Taxonomy path under Apparel & Accessories"),
  gender: GenderSchema,
  confidence: z.number().min(0).max(1),
  alignedTitle: z.string(),
  alignedDescription: z.string(),
  reconciliationNote: z
    .string()
    .describe("Brief note on KMS vs external site category resolution"),
});

export type EnrichmentResult = z.infer<typeof EnrichmentSchema>;

export const VerifyRequestSchema = z.object({
  normalizedKey: z.string().min(1),
  categoryPath: z.string().min(1),
  gender: GenderSchema,
  embeddingText: z.string().optional(),
});

export type VerifyRequest = z.infer<typeof VerifyRequestSchema>;

export interface ClassifyResponseItem {
  url: string;
  slugTokens: string[];
  detectedGenderFromSlug: Gender | null;
  kmsHit: boolean;
  kmsScore: number | null;
  kmsMatchKey: string | null;
  kmsMatchCategory: string | null;
  categoryPath: string;
  gender: Gender;
  confidence: number;
  alignedTitle: string;
  alignedDescription: string;
  reconciliationNote: string;
  learned: boolean;
  latencyMs: number;
  usedGemini: boolean;
  titleSource: "provided" | "fetched" | "slug";
  descriptionSource: "provided" | "fetched" | "empty";
}

export const KMS_HIT_THRESHOLD = 0.85;
export const KMS_LEARN_THRESHOLD = 0.88;
export const VECTOR_INDEX_NAME = "vector_index";
export const EMBEDDING_DIMENSIONS = 768;