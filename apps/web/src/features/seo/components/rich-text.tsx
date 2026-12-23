import Link from "next/link";

import { parseLinks } from "../rich-text";

const LINK_CLASS = "text-fg underline decoration-accent underline-offset-4 hover:text-accent";

/** Landing-page copy with its links (see ../rich-text.ts). */
export function RichText({ copy }: { copy: string }) {
  return parseLinks(copy).map((part, index) => {
    if (typeof part === "string") return part;
    return part.href.startsWith("/") ? (
      <Link key={index} href={part.href} prefetch={false} className={LINK_CLASS}>
        {part.text}
      </Link>
    ) : (
      <a key={index} href={part.href} rel="noopener" className={LINK_CLASS}>
        {part.text}
      </a>
    );
  });
}
