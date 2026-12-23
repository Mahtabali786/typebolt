import { testSetupSchema } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { guideCover } from "./components/guide-covers";
import { GUIDES } from "./guides";
import { LANDING_PAGES, landingPage, TEST_VARIANT_SLUGS, type LandingPage } from "./landing-pages";
import { internalLinks } from "./rich-text";
import { SITE_PAGES } from "./site-pages";

/** Indexable or useful pages that aren't landing pages, which copy may link to. */
const OTHER_PAGES = ["/race", "/competitions", "/challenges", "/leaderboards", "/practice"];

const copyOf = (page: LandingPage) =>
  page.sections.flatMap((section) => [...section.paragraphs, ...(section.points ?? [])]);

describe("landing pages", () => {
  it("have unique paths, titles, descriptions and headings", () => {
    for (const key of ["path", "title", "description", "heading"] as const) {
      const values = LANDING_PAGES.map((page) => page[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("keep titles and descriptions within search-result lengths", () => {
    for (const page of LANDING_PAGES) {
      expect(page.title.length, page.path).toBeLessThanOrEqual(60);
      expect(page.description.length, page.path).toBeGreaterThanOrEqual(70);
      expect(page.description.length, page.path).toBeLessThanOrEqual(170);
    }
  });

  it("use clean lowercase paths", () => {
    for (const page of LANDING_PAGES) expect(page.path).toMatch(/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/);
    expect(TEST_VARIANT_SLUGS).toContain("1-minute");
  });

  it("are substantial, not thin keyword pages", () => {
    // The home page is the typing test alone.
    for (const page of LANDING_PAGES.filter(({ path }) => path !== "/")) {
      const words = copyOf(page).join(" ").split(/\s+/).length;
      expect(words, page.path).toBeGreaterThanOrEqual(120);
    }
  });

  it("link in their text only to pages that exist, never to themselves", () => {
    for (const page of LANDING_PAGES) {
      for (const copy of copyOf(page)) {
        for (const path of internalLinks(copy)) {
          expect(path, page.path).not.toBe(page.path);
          const known = landingPage(path) !== undefined || OTHER_PAGES.includes(path);
          expect(known, `${page.path} → ${path}`).toBe(true);
        }
        // A mistyped link would show its brackets on the page.
        expect(copy.replace(/\[[^\]]+\]\([^)\s]+\)/g, ""), page.path).not.toMatch(/\]\(|\[/);
      }
    }
  });

  it("carry real dates for the sitemap", () => {
    for (const page of LANDING_PAGES) {
      expect(page.updated, page.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(page.updated >= (page.published ?? ""), page.path).toBe(true);
    }
  });

  it("link only to pages that exist, never to themselves", () => {
    for (const page of LANDING_PAGES) {
      expect(page.related.length).toBeGreaterThan(0);
      for (const path of page.related) {
        expect(landingPage(path), `${page.path} → ${path}`).toBeDefined();
        expect(path).not.toBe(page.path);
      }
    }
  });

  it("open valid test setups", () => {
    for (const page of LANDING_PAGES) {
      if (page.preset) expect(() => testSetupSchema.parse(page.preset), page.path).not.toThrow();
    }
  });
});

describe("guides", () => {
  it("each have a drawing of their own", () => {
    for (const page of GUIDES) expect(guideCover(page.path), page.path).not.toBeNull();
  });

  it("show at least one picture in the text", () => {
    for (const page of GUIDES)
      expect(
        page.sections.some((section) => section.figure),
        page.path,
      ).toBe(true);
  });
});

describe("pages about the site", () => {
  it("have titles and descriptions of their own, within search-result lengths", () => {
    const all = [...LANDING_PAGES, ...SITE_PAGES];
    for (const key of ["path", "title", "description"] as const)
      expect(new Set(all.map((page) => page[key])).size, key).toBe(all.length);
    for (const page of SITE_PAGES) {
      expect(page.title.length, page.path).toBeLessThanOrEqual(60);
      expect(page.description.length, page.path).toBeGreaterThanOrEqual(70);
      expect(page.description.length, page.path).toBeLessThanOrEqual(170);
    }
  });

  it("link only to pages that exist", () => {
    const known = new Set([
      ...[...LANDING_PAGES, ...SITE_PAGES].map((page) => page.path),
      ...OTHER_PAGES,
      "/guides",
      "/forgot-password",
      "/settings/privacy",
    ]);
    for (const page of SITE_PAGES)
      for (const copy of copyOf(page))
        for (const path of internalLinks(copy))
          expect(known, `${page.path} → ${path}`).toContain(path);
  });
});
