import { expect, test } from "@playwright/test";

test.describe("public pages", () => {
  test("landing pages have unique metadata, a canonical URL and a working test", async ({
    page,
  }) => {
    const seen = new Set<string>();
    for (const path of ["/", "/typing-test/1-minute", "/typing-test/numeric-keypad"]) {
      await page.goto(path);
      const title = await page.title();
      expect(seen.has(title), `duplicate title on ${path}`).toBe(false);
      seen.add(title);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        path === "/" ? /^https?:\/\/[^/]+\/?$/ : new RegExp(`${path}$`),
      );
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{70,}/);
      await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByTestId("typing-surface")).toBeVisible();
    }
    await expect(page.locator("#test-rules")).toHaveText("Time 60 · Numeric keypad");
  });

  test("unknown pages are 404s, and retired paths redirect once", async ({ request }) => {
    for (const path of ["/typing-test/made-up", "/guides/made-up", "/made-up"])
      expect((await request.get(path)).status(), path).toBe(404);
    const moved = {
      "/test": "/",
      "/typing-test": "/",
      "/exams/clerk": "/typing-test/job",
      "/academy/beginner/home-row": "/typing-practice",
      "/typing-lessons": "/typing-practice",
      "/tournaments/saturday": "/competitions",
    };
    for (const [from, to] of Object.entries(moved)) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status(), from).toBe(308);
      expect(new URL(response.headers().location ?? "", response.url()).pathname, from).toBe(to);
      expect((await request.get(to, { maxRedirects: 0 })).status(), to).toBe(200);
    }
  });

  test("every sitemap page is live, canonical, indexable and has one h1", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1] ?? "");
    expect(urls.length).toBeGreaterThan(20);
    const titles = new Set<string>();
    for (const url of urls) {
      const response = await request.get(new URL(url).pathname, { maxRedirects: 0 });
      expect(response.status(), url).toBe(200);
      const html = await response.text();
      const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? "";
      expect(new URL(canonical).href, url).toBe(new URL(url).href);
      expect(html, url).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
      expect(html.match(/<h1[ >]/g), url).toHaveLength(1);
      const image = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1] ?? "";
      if (url.includes("/guides/")) {
        expect(new URL(image).pathname, url).toBe(`${new URL(url).pathname}/opengraph-image`);
        const picture = await request.get(new URL(image).pathname);
        expect(picture.headers()["content-type"], url).toBe("image/png");
      }
      titles.add(/<title>(.*?)<\/title>/.exec(html)?.[1] ?? "");
    }
    expect(titles.size).toBe(urls.length);
  });

  test("personal and in-game pages ask not to be indexed", async ({ request }) => {
    for (const path of ["/login", "/signup", "/practice", "/achievements", "/race/ABC123", "/u/x"])
      expect(await (await request.get(path)).text(), path).toMatch(
        /<meta name="robots" content="noindex/,
      );
  });

  test("serves robots.txt and a sitemap of public pages only", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toMatch(/Sitemap: http.*\/sitemap\.xml/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/typing-test/code</loc>");
    expect(sitemap).not.toContain("/academy");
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

  test("the footer leads to the site's own pages and switches light and dark", async ({ page }) => {
    await page.goto("/wpm-calculator");
    const footer = page.getByRole("contentinfo");
    for (const [name, path] of [
      ["About", "/about"],
      ["Contact", "/contact"],
      ["Privacy Policy", "/privacy"],
      ["Terms of Service", "/terms"],
    ] as const) {
      await footer.getByRole("link", { name, exact: true }).click();
      await page.waitForURL(`**${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }

    const html = page.locator("html");
    // Light by default, then the visitor's choice.
    await expect(html).toHaveAttribute("data-typing-theme", "light");
    await footer.getByRole("button", { name: "Switch between light and dark" }).click();
    await expect(html).toHaveClass(/dark/);
    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await page.goto("/");
    await expect(page.getByTestId("typing-surface")).toBeVisible();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Restore default settings" }).click();
    await page.getByRole("button", { name: "Restore", exact: true }).click();
    await expect(html).toHaveAttribute("data-typing-theme", "light");
  });
});
