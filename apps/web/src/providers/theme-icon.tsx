"use client";

import { useEffect } from "react";

/** The TypeBolt mark (as in `components/logo.tsx`), drawn in the given colours. */
function iconSvg(bg: string, ink: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><path d="M14 10H33L29 20H10Z" fill="${ink}"/><path d="M36 10H56L52 20H45L40 31H49L25 58L31 38H22L32 20Z" fill="${accent}"/></svg>`;
}

/**
 * Keeps the browser tab's icon in the theme's colours: the page's background, ink and
 * accent, like the logo in the header. Whatever sets the theme (the site theme, the typing
 * theme, a custom accent) changes the root element's attributes or style, so watching those
 * catches every switch.
 */
export function ThemeIcon() {
  useEffect(() => {
    const root = document.documentElement;
    let last = "";
    const update = () => {
      const style = getComputedStyle(root);
      const read = (name: string, fallback: string) =>
        style.getPropertyValue(name).trim() || fallback;
      const svg = iconSvg(
        read("--tl-bg", "#0c0c10"),
        read("--tl-fg", "#f8f8f4"),
        read("--tl-accent", "#facc15"),
      );
      if (svg === last) return;
      last = svg;
      const href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
      if (links.length === 0) {
        const link = document.createElement("link");
        link.rel = "icon";
        document.head.append(link);
        link.href = href;
        return;
      }
      for (const link of links) {
        link.type = "image/svg+xml";
        link.href = href;
      }
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true });
    // Next.js may re-render the head's icon link on navigation: put the themed one back.
    const head = new MutationObserver(() => {
      last = "";
      update();
    });
    head.observe(document.head, { childList: true });
    return () => {
      observer.disconnect();
      head.disconnect();
    };
  }, []);
  return null;
}
