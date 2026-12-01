import { NextResponse } from "next/server";
import { VerifyRequestSchema } from "@/types/taxonomy";
import { verifyAndLock } from "@/lib/kms-engine";
import { assertAiConfigured } from "@/lib/ai";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertAiConfigured();
    const body: unknown = await request.json();
    const parsed = VerifyRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { normalizedKey, categoryPath, gender, embeddingText } = parsed.data;
    if (!embeddingText) {
      return NextResponse.json(
        { error: "embeddingText is required for verify" },
        { status: 400 },
      );
    }

    const outcome = await verifyAndLock({
      normalizedKey,
      categoryPath,
      gender,
      embeddingText,
    });
    return NextResponse.json(outcome);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verify failed";
    console.error("[kms/verify]", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}