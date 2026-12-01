/**
 * Runs taxonomy + dataset seeds only when taxonomy_nodes is empty.
 * Used on Render preDeploy so cluster gets baseline KMS without manual local seeds.
 */
import "./load-env";
import { execSync } from "child_process";
import { getKmsCollection } from "../src/lib/mongodb";
import { assertSeedEnv } from "./seed-env-check";

async function main() {
  assertSeedEnv();
  const col = await getKmsCollection();
  const count = await col.countDocuments();
  if (count > 0) {
    console.log(`[seed:if-empty] Skipping — ${count} documents already present.`);
    return;
  }
  console.log("[seed:if-empty] Collection empty — running seeds…");
  const cwd = process.cwd();
  const opts = { stdio: "inherit" as const, cwd, env: process.env };
  execSync("npx tsx scripts/seed-taxonomy.ts", opts);
  execSync("npx tsx scripts/seed-dataset.ts", opts);
  const after = await col.countDocuments();
  console.log(`[seed:if-empty] Done. Document count: ${after}`);
}

main().catch((e) => {
  console.error("[seed:if-empty] FAILED:", e);
  process.exit(1);
});