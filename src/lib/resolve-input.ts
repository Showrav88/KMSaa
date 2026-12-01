import type { ClassifyItem } from "@/types/taxonomy";
import { fetchPageMetadata } from "@/lib/page-meta";
import { extractSlugTokens, titleFromSlugTokens } from "@/lib/url-parser";

export type ResolvedClassifyItem = ClassifyItem & {
  autoFetchMetadata?: boolean;
};

export type InputProvenance = {
  titleSource: "provided" | "fetched" | "slug";
  descriptionSource: "provided" | "fetched" | "empty";
};

export async function resolveClassifyInput(
  item: ResolvedClassifyItem,
): Promise<{ item: ClassifyItem; provenance: InputProvenance }> {
  let title = item.title ?? "";
  let description = item.description ?? "";
  const siteProductType = item.siteProductType ?? "";

  let titleSource: InputProvenance["titleSource"] = title ? "provided" : "slug";
  let descriptionSource: InputProvenance["descriptionSource"] = description
    ? "provided"
    : "empty";

  if (
    item.autoFetchMetadata &&
    (!title.trim() || !description.trim())
  ) {
    const meta = await fetchPageMetadata(item.url);
    if (!title.trim() && meta.title) {
      title = meta.title;
      titleSource = "fetched";
    }
    if (!description.trim() && meta.description) {
      description = meta.description;
      descriptionSource = "fetched";
    }
  }

  if (!title.trim()) {
    title = titleFromSlugTokens(extractSlugTokens(item.url));
    titleSource = "slug";
  }

  return {
    item: {
      url: item.url,
      title,
      description,
      siteProductType,
    },
    provenance: { titleSource, descriptionSource },
  };
}