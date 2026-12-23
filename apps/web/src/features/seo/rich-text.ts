/** A piece of landing-page copy: plain text, or a link to a site path or an https source. */
export type TextPart = string | { text: string; href: string };

const LINK = /\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g;

/** Splits copy written with `[text](/path)` links into text and links. */
export function parseLinks(copy: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of copy.matchAll(LINK)) {
    const [whole, text = "", href = ""] = match;
    if (match.index > end) parts.push(copy.slice(end, match.index));
    parts.push({ text, href });
    end = match.index + whole.length;
  }
  if (end < copy.length) parts.push(copy.slice(end));
  return parts;
}

/** The site paths a piece of copy links to. */
export function internalLinks(copy: string): string[] {
  return parseLinks(copy).flatMap((part) =>
    typeof part !== "string" && part.href.startsWith("/") ? [part.href] : [],
  );
}
