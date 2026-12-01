const MAX_HTML_BYTES = 120_000;
const FETCH_TIMEOUT_MS = 8_000;

function matchMetaContent(html: string, key: string): string {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']*)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${key}["']`,
      "i",
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

export async function fetchPageMetadata(url: string): Promise<{
  title: string;
  description: string;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        Accept: "text/html",
        "User-Agent": "ApparelKMS/1.0 (metadata; classify)",
      },
    });
    if (!res.ok) {
      return { title: "", description: "" };
    }
    const buf = await res.arrayBuffer();
    const html = new TextDecoder("utf-8", { fatal: false }).decode(
      buf.slice(0, MAX_HTML_BYTES),
    );
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
    const ogTitle = matchMetaContent(html, "og:title");
    const description =
      matchMetaContent(html, "og:description") ||
      matchMetaContent(html, "description");
    return {
      title: ogTitle || titleTag || "",
      description,
    };
  } catch {
    return { title: "", description: "" };
  } finally {
    clearTimeout(timeout);
  }
}