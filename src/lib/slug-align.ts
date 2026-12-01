import { titleFromSlugTokens } from "@/lib/url-parser";

export function buildFastAlignedCopy(params: {
  slugTokens: string[];
  title: string;
  description: string;
  categoryPath: string;
}): { alignedTitle: string; alignedDescription: string } {
  const fromSlug = titleFromSlugTokens(params.slugTokens);
  const alignedTitle =
    params.title.trim() || fromSlug || "Apparel product";

  const leaf =
    params.categoryPath.split(">").pop()?.trim() ?? "apparel";
  const alignedDescription =
    params.description.trim() ||
    `${alignedTitle} — ${leaf.toLowerCase()} (category from KMS match).`;

  return { alignedTitle, alignedDescription };
}