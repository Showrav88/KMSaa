"use client";

import { useState } from "react";
import type { ClassifyResponseItem, Gender } from "@/types/taxonomy";
import {
  buildEmbeddingInput,
  buildNormalizedKey,
  extractSlugTokens,
} from "@/lib/url-parser";

function genderBadgeClass(gender: Gender): string {
  const map: Record<Gender, string> = {
    Men: "bg-blue-900/60 text-blue-200",
    Women: "bg-pink-900/60 text-pink-200",
    Unisex: "bg-purple-900/60 text-purple-200",
    Kids: "bg-amber-900/60 text-amber-200",
  };
  return map[gender];
}

export default function Home() {
  const [url, setUrl] = useState(
    "https://example.com/products/womens-cotton-crew-neck-t-shirt",
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [siteProductType, setSiteProductType] = useState("");
  const [autoFetchMetadata, setAutoFetchMetadata] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClassifyResponseItem | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  async function runClassify() {
    setLoading(true);
    setError(null);
    setVerifyMsg(null);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          title,
          description,
          siteProductType,
          autoFetchMetadata,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setResult(data.result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function verifyLock() {
    if (!result) return;
    setVerifyMsg(null);
    const slugTokens = extractSlugTokens(url);
    const normalizedKey = buildNormalizedKey(slugTokens, title);
    const embeddingText = buildEmbeddingInput({
      slugTokens,
      title,
      description,
      siteProductType,
    });
    try {
      const res = await fetch("/api/kms/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          normalizedKey,
          categoryPath: result.categoryPath,
          gender: result.gender,
          embeddingText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Verify failed");
      setVerifyMsg(`Locked to KMS (id: ${data.id})`);
    } catch (e) {
      setVerifyMsg(e instanceof Error ? e.message : "Verify error");
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <header className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight">
          Apparel KMS Portal
        </h1>
        <p className="mt-2 text-sm text-gray-400">
          Only the <strong className="font-medium text-gray-200">URL</strong> is
          required. Title, description, and shop category improve edge cases;
          slug tokens fill gaps or optional page fetch can run on the server.
        </p>
      </header>

      <section className="rounded-xl border border-white/10 bg-[var(--card)] p-6">
        <h2 className="mb-4 text-lg font-medium">Classify product</h2>
        <div className="grid gap-4">
          <label className="grid gap-1 text-sm">
            Product URL
            <input
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoFetchMetadata}
              onChange={(e) => setAutoFetchMetadata(e.target.checked)}
            />
            Fetch title &amp; description from product page when fields are empty
          </label>
          <label className="grid gap-1 text-sm text-gray-400">
            Title <span className="text-xs">(optional)</span>
            <input
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm text-gray-400">
            Description <span className="text-xs">(optional)</span>
            <textarea
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm text-gray-400">
            Site product type / category <span className="text-xs">(optional)</span>
            <input
              className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"
              value={siteProductType}
              onChange={(e) => setSiteProductType(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={loading}
            onClick={runClassify}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 font-medium text-black disabled:opacity-50"
          >
            {loading ? "Classifying…" : "Run classification"}
          </button>
        </div>
        {error && (
          <p className="mt-4 text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-sm ${genderBadgeClass(result.gender)}`}
            >
              {result.gender}
            </span>
            {result.kmsHit ? (
              <span className="rounded-full bg-green-900/50 px-3 py-1 text-sm text-green-200">
                KMS hit · {(result.kmsScore ?? 0).toFixed(3)}
              </span>
            ) : (
              <span className="rounded-full bg-gray-800 px-3 py-1 text-sm text-gray-300">
                No KMS hit
                {result.learned && " · learned"}
              </span>
            )}
            <span className="text-xs text-gray-500">{result.latencyMs} ms</span>
            {result.usedGemini ? (
              <span className="text-xs text-amber-400/90">Gemini used</span>
            ) : (
              <span className="text-xs text-green-400/90">KMS only (no chat)</span>
            )}
          </div>

          <InfoCard title="Input sources">
            <p className="text-sm text-gray-300">
              Title: {result.titleSource} · Description:{" "}
              {result.descriptionSource}
            </p>
          </InfoCard>

          <InfoCard title="Slug tokens">
            <p className="text-sm">{result.slugTokens.join(", ") || "—"}</p>
          </InfoCard>

          <InfoCard title="Category">
            <p className="text-sm">{result.categoryPath}</p>
            <p className="mt-1 text-xs text-gray-500">
              Confidence: {result.confidence.toFixed(2)} ·{" "}
              {result.reconciliationNote}
            </p>
          </InfoCard>

          <div className="grid gap-4 md:grid-cols-2">
            <InfoCard title="Original title">
              <p className="text-sm">{title}</p>
            </InfoCard>
            <InfoCard title="URL-aligned title">
              <p className="text-sm text-[var(--success)]">
                {result.alignedTitle}
              </p>
            </InfoCard>
            <InfoCard title="Original description">
              <p className="text-sm">{description}</p>
            </InfoCard>
            <InfoCard title="URL-aligned description">
              <p className="text-sm text-[var(--success)]">
                {result.alignedDescription}
              </p>
            </InfoCard>
          </div>

          <button
            type="button"
            onClick={verifyLock}
            className="rounded-lg border border-[var(--warning)] px-4 py-2 text-sm text-[var(--warning)]"
          >
            Verify &amp; lock to KMS
          </button>
          {verifyMsg && (
            <p className="text-sm text-gray-300">{verifyMsg}</p>
          )}
        </section>
      )}
    </main>
  );
}

function InfoCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-[var(--card)] p-4">
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
        {title}
      </h3>
      {children}
    </div>
  );
}