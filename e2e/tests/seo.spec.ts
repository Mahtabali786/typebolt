import { expect, test } from "@playwright/test";

test.describe("public pages", () => {
  test("landing pages have unique metadata, a canonical URL and a working test", async ({
    page,
  }) => {
    const seen = new Set<string>();
    for (const path of ["/typing-test", "/typing-test/1-minute", "/typing-test/numeric-keypad"]) {
      await page.goto(path);
      const title = await page.title();
      expect(seen.has(title), `duplicate title on ${path}`).toBe(false);
      seen.add(title);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${path}$`),
      );
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{70,}/);
      await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByTestId("typing-surface")).toBeVisible();
    }
    await expect(page.locator("#test-rules")).toHaveText("Time 60 · Numeric keypad");
  });

  test("unknown test pages are 404s, and the old /test path redirects", async ({ page }) => {
    expect((await page.goto("/typing-test/made-up"))?.status()).toBe(404);
    await page.goto("/test");
    await expect(page).toHaveURL(/\/typing-test$/);
  });

  test("serves robots.txt and a sitemap of public pages only", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toMatch(/Sitemap: http.*\/sitemap\.xml/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/typing-test/code</loc>");
    expect(sitemap).toContain("/typing-lessons</loc>");
    expect(sitemap).not.toContain("/admin");
    expect(sitemap).not.toContain("/u/");
  });

  test("sends security headers", async ({ request }) => {
    const response = await request.get("/typing-test");
    const headers = response.headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
    expect(headers["x-frame-options"]).toBe("DENY");
    // HSTS is only sent when NEXT_PUBLIC_SITE_URL is https (not on this local run).
    expect(headers["strict-transport-security"]).toBeUndefined();
    expect(headers["x-powered-by"]).toBeUndefined();
  });
});
