import { NextResponse } from "next/server";
import { listModelConfig } from "@/lib/model-config";

export const runtime = "nodejs";

export async function GET() {
  const config = listModelConfig();
  return NextResponse.json({
    ...config,
    env: {
      GEMINI_CHAT_MODEL: "Optional override (default: gemini-3.5-flash-lite)",
      GEMINI_EMBEDDING_MODEL: "Optional override (default: gemini-embedding-001)",
    },
  });
}