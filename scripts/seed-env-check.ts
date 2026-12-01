import { getMongoTarget } from "../src/lib/mongodb";

function describeGeminiKey(key: string): void {
  if (key.startsWith("AIza")) {
    return;
  }
  if (key.startsWith("AQ.")) {
    throw new Error(
      [
        'Your GOOGLE_GENERATIVE_AI_API_KEY starts with "AQ." — that is not the Generative Language API secret.',
        "",
        "In Google AI Studio (https://aistudio.google.com/apikey):",
        '  1. Click "Create API key" (or use the ⋮ menu on an existing key → "Copy API key" if offered).',
        "  2. Copy the full key from the create dialog — it must start with AIzaSy",
        "  3. The keys table only shows a suffix (...gMBg); you cannot recover the full secret from the list.",
        "  4. Put that AIzaSy value in .env.local and Render (no quotes, no spaces).",
      ].join("\n"),
    );
  }
  console.warn(
    `[seed] Warning: GEMINI key does not start with AIza — if seed fails, create a new key at https://aistudio.google.com/apikey`,
  );
}

export function assertSeedEnv(): void {
  if (!process.env.MONGODB_URI?.trim()) {
    throw new Error("MONGODB_URI is not set");
  }
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!key) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set");
  }
  describeGeminiKey(key);
  const target = getMongoTarget();
  console.log(
    `[seed] MongoDB target: ${target.database}.${target.collection}`,
  );
}