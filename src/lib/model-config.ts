/**
 * Gemini model IDs — override via env on Render / .env.local.
 * See https://aistudio.google.com/docs/models
 */
const CHAT_FALLBACKS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
] as const;

const EMBEDDING_FALLBACKS = ["gemini-embedding-001"] as const;

export function getChatModelId(): string {
  const explicit = process.env.GEMINI_CHAT_MODEL?.trim();
  if (explicit) return explicit;
  return CHAT_FALLBACKS[0];
}

export function getEmbeddingModelId(): string {
  const explicit = process.env.GEMINI_EMBEDDING_MODEL?.trim();
  if (explicit) return explicit;
  return EMBEDDING_FALLBACKS[0];
}

export function listModelConfig(): {
  chatModel: string;
  embeddingModel: string;
  chatFallbacks: readonly string[];
} {
  return {
    chatModel: getChatModelId(),
    embeddingModel: getEmbeddingModelId(),
    chatFallbacks: CHAT_FALLBACKS,
  };
}