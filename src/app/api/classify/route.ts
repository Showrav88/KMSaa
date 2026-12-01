import { NextResponse } from "next/server";
import { ClassifyRequestSchema, ClassifyItemSchema } from "@/types/taxonomy";
import { classifyBatch, classifyProduct } from "@/lib/kms-engine";
import { assertAiConfigured } from "@/lib/ai";
import { resolveClassifyInput } from "@/lib/resolve-input";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertAiConfigured();
    const body: unknown = await request.json();
    const parsed = ClassifyRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const data = parsed.data;
    if ("items" in data) {
      const results = await classifyBatch(data.items);
      return NextResponse.json({ results });
    }

    const item = ClassifyItemSchema.parse(data);
    const resolved = await resolveClassifyInput(item);
    const result = await classifyProduct(resolved.item, resolved.provenance);
    return NextResponse.json({ result, provenance: resolved.provenance });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Classification failed";
    console.error("[classify]", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}