import { getMongoTarget } from "../src/lib/mongodb";

function describeGeminiKey(key: string): void {
  if (key.startsWith("AIza") || key.startsWith("AQ.")) {
    return;
  }
  console.warn(
    `[seed] Warning: key does not look like AI Studio (expected AIza... or AQ....). See https://aistudio.google.com/apikey`,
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