import type { Gender } from "@/types/taxonomy";

/** URL-slug keyword → Google taxonomy path (no LLM). */
const SLUG_CATEGORY: { pattern: RegExp; path: string }[] = [
  {
    pattern: /\b(tshirt|tee|shirt|blouse|polo|oxford)\b/i,
    path: "Apparel & Accessories > Clothing > Shirts & Tops",
  },
  {
    pattern: /\b(dress|gown|frock)\b/i,
    path: "Apparel & Accessories > Clothing > Dresses",
  },
  {
    pattern: /\b(jean|denim|pants|trouser|chino|legging)\b/i,
    path: "Apparel & Accessories > Clothing > Pants",
  },
  {
    pattern: /\b(shorts)\b/i,
    path: "Apparel & Accessories > Clothing > Shorts",
  },
  {
    pattern: /\b(skirt)\b/i,
    path: "Apparel & Accessories > Clothing > Skirts",
  },
  {
    pattern: /\b(jacket|coat|parka|peacoat|blazer|vest)\b/i,
    path: "Apparel & Accessories > Clothing > Outerwear > Coats & Jackets",
  },
  {
    pattern: /\b(sneaker|shoe|boot|sandal|heel|loafer|footwear)\b/i,
    path: "Apparel & Accessories > Shoes",
  },
  {
    pattern: /\b(handbag|purse|crossbody|tote|wallet)\b/i,
    path: "Apparel & Accessories > Handbags, Wallets & Cases > Handbags",
  },
  {
    pattern: /\b(earring|necklace|bracelet|ring|jewelry)\b/i,
    path: "Apparel & Accessories > Jewelry",
  },
  {
    pattern: /\b(hat|cap|beanie)\b/i,
    path: "Apparel & Accessories > Clothing Accessories > Hats",
  },
  {
    pattern: /\b(bra|underwear|sock|lingerie)\b/i,
    path: "Apparel & Accessories > Clothing > Underwear & Socks",
  },
  {
    pattern: /\b(swim|bikini|swimsuit)\b/i,
    path: "Apparel & Accessories > Clothing > Swimwear",
  },
];

export function categoryFromSlugTokens(tokens: string[]): string | null {
  const text = tokens.join(" ");
  for (const { pattern, path } of SLUG_CATEGORY) {
    if (pattern.test(text)) return path;
  }
  return null;
}

export function slugOnlyEmbeddingText(tokens: string[]): string {
  return `apparel product slug: ${tokens.join(" ")}`;
}