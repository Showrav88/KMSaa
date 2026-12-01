import type { Gender } from "@/types/taxonomy";

const ECOMMERCE_PREFIXES = [
  "products",
  "product",
  "collections",
  "collection",
  "p",
  "item",
  "shop",
  "catalog",
  "category",
  "categories",
];

const GENDER_PATTERNS: { pattern: RegExp; gender: Gender }[] = [
  { pattern: /\bwomens?\b/i, gender: "Women" },
  { pattern: /\bwomen\b/i, gender: "Women" },
  { pattern: /\bgirls?\b/i, gender: "Kids" },
  { pattern: /\bmens?\b/i, gender: "Men" },
  { pattern: /\bmen\b/i, gender: "Men" },
  { pattern: /\bboys?\b/i, gender: "Kids" },
  { pattern: /\bkids?\b/i, gender: "Kids" },
  { pattern: /\bchildren\b/i, gender: "Kids" },
  { pattern: /\bunisex\b/i, gender: "Unisex" },
];

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "for",
  "with",
  "new",
  "sale",
  "best",
  "buy",
  "online",
  "free",
  "shipping",
]);

export function extractSlugTokens(url: string): string[] {
  let pathname: string;
  try {
    const parsed = new URL(url);
    pathname = parsed.pathname;
  } catch {
    pathname = url;
  }

  const segments = pathname
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  const filtered = segments.filter(
    (seg) => !ECOMMERCE_PREFIXES.includes(seg.toLowerCase()),
  );

  const tokens: string[] = [];
  for (const seg of filtered) {
    const cleaned = seg
      .replace(/\.html?$/i, "")
      .replace(/[_+]/g, "-")
      .split("-")
      .map((t) => t.replace(/[^\w]/g, "").toLowerCase())
      .filter((t) => t.length > 0 && !/^\d+$/.test(t) && !STOP_WORDS.has(t));

    tokens.push(...cleaned);
  }

  return [...new Set(tokens)];
}

export function detectGenderFromTokens(tokens: string[]): Gender | null {
  const text = tokens.join(" ");
  for (const { pattern, gender } of GENDER_PATTERNS) {
    if (pattern.test(text)) {
      return gender;
    }
  }
  return null;
}

export function buildNormalizedKey(
  slugTokens: string[],
  title: string,
): string {
  const slugPart = slugTokens.join("-");
  const titlePart = title
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return [slugPart, titlePart].filter(Boolean).join("|");
}

export function titleFromSlugTokens(tokens: string[]): string {
  return tokens
    .map((w) => (w.length > 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function buildEmbeddingInput(params: {
  slugTokens: string[];
  title: string;
  description: string;
  siteProductType: string;
}): string {
  const parts = [
    `slug: ${params.slugTokens.join(" ")}`,
    params.title ? `title: ${params.title}` : "",
    params.siteProductType ? `type: ${params.siteProductType}` : "",
    params.description ? `desc: ${params.description.slice(0, 500)}` : "",
  ].filter(Boolean);
  return parts.join("\n");
}