import { testSetupSchema } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { LANDING_PAGES, landingPage, TEST_VARIANT_SLUGS } from "./landing-pages";

describe("landing pages", () => {
  it("have unique paths, titles, descriptions and headings", () => {
    for (const key of ["path", "title", "description", "heading"] as const) {
      const values = LANDING_PAGES.map((page) => page[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("keep titles and descriptions within search-result lengths", () => {
    for (const page of LANDING_PAGES) {
      expect(page.title.length, page.path).toBeLessThanOrEqual(70);
      expect(page.description.length, page.path).toBeGreaterThanOrEqual(70);
      expect(page.description.length, page.path).toBeLessThanOrEqual(170);
    }
  });

  it("use clean lowercase paths", () => {
    for (const page of LANDING_PAGES) expect(page.path).toMatch(/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/);
    expect(TEST_VARIANT_SLUGS).toContain("1-minute");
  });

  it("are substantial, not thin keyword pages", () => {
    for (const page of LANDING_PAGES) {
      const words = page.sections
        .flatMap((section) => [...section.paragraphs, ...(section.points ?? [])])
        .join(" ")
        .split(/\s+/).length;
      expect(words, page.path).toBeGreaterThanOrEqual(120);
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
