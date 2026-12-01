import { NextResponse } from "next/server";
import { getKmsCollection, getMongoTarget } from "@/lib/mongodb";

export const runtime = "nodejs";

export async function GET() {
  try {
    const target = getMongoTarget();
    const col = await getKmsCollection();
    const total = await col.countDocuments();
    const bySource = await col
      .aggregate<{ _id: string; n: number }>([
        { $group: { _id: "$source", n: { $sum: 1 } } },
      ])
      .toArray();
    const hasGeminiKey = Boolean(
      process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim(),
    );
    const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? "";
    const geminiKeyLooksValid = key.startsWith("AIza");
    const geminiKeyWrongPrefix = key.startsWith("AQ.");

    let hint: string | undefined;
    if (geminiKeyWrongPrefix) {
      hint =
        "Key starts with AQ. — replace with a full AIzaSy... key from AI Studio Create API key dialog.";
    } else if (total === 0) {
      hint =
        "No data yet — run npm run seed:taxonomy locally or enable Render preDeploy seed.";
    }

    return NextResponse.json({
      ok: true,
      database: target.database,
      collection: target.collection,
      documentCount: total,
      bySource: Object.fromEntries(bySource.map((r) => [r._id, r.n])),
      hasGeminiKey,
      geminiKeyLooksValid,
      geminiKeyWrongPrefix,
      hint,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Status failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}