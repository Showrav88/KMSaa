import { getMongoTarget } from "../src/lib/mongodb";

export function assertSeedEnv(): void {
  if (!process.env.MONGODB_URI?.trim()) {
    throw new Error("MONGODB_URI is not set");
  }
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (!key) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set");
  }
  if (!key.startsWith("AIza")) {
    throw new Error(
      'GOOGLE_GENERATIVE_AI_API_KEY should be a Google AI Studio key starting with "AIzaSy" (create at https://aistudio.google.com/apikey). Keys starting with "AQ." or other prefixes will not work with @ai-sdk/google.',
    );
  }
  const target = getMongoTarget();
  console.log(
    `[seed] MongoDB target: ${target.database}.${target.collection}`,
  );
}