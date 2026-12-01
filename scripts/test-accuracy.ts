/**
 * Runs holdout URLs through classifyProduct and reports KMS hit rate.
 */
import "dotenv/config";
import { readFileSync } from "fs";
import { join } from "path";
import { classifyProduct } from "../src/lib/kms-engine";

const SAMPLES = [
  {
    url: "https://shop.example.com/products/mens-slim-fit-dress-shirt-blue",
    title: "Slim Fit Dress Shirt",
    description: "Business casual shirt",
    siteProductType: "Shirts",
  },
  {
    url: "https://shop.example.com/products/womens-high-waist-yoga-leggings",
    title: "High Waist Yoga Leggings",
    description: "Stretchy leggings",
    siteProductType: "New Arrivals",
  },
  {
    url: "https://shop.example.com/products/kids-unisex-running-sneakers",
    title: "Kids Running Shoes",
    description: "Lightweight sneakers",
    siteProductType: "Footwear",
  },
];

async function main() {
  let hits = 0;
  let totalMs = 0;
  const limit = Number(process.env.TEST_LIMIT ?? 50);
  const items = SAMPLES.slice(0, Math.min(limit, SAMPLES.length));

  for (const item of items) {
    const result = await classifyProduct(item);
    if (result.kmsHit) hits++;
    totalMs += result.latencyMs;
    console.log(
      JSON.stringify({
        url: item.url,
        kmsHit: result.kmsHit,
        score: result.kmsScore,
        category: result.categoryPath,
        gender: result.gender,
        ms: result.latencyMs,
      }),
    );
  }

  const optional = join(process.cwd(), "data", "test-urls.json");
  try {
    const extra = JSON.parse(readFileSync(optional, "utf-8")) as typeof SAMPLES;
    for (const item of extra.slice(0, limit - items.length)) {
      const result = await classifyProduct(item);
      if (result.kmsHit) hits++;
      totalMs += result.latencyMs;
    }
  } catch {
    // optional file
  }

  const n = items.length;
  console.log("\n--- Summary ---");
  console.log(`KMS hit rate: ${((hits / n) * 100).toFixed(1)}% (${hits}/${n})`);
  console.log(`Avg latency: ${(totalMs / n).toFixed(0)} ms`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});