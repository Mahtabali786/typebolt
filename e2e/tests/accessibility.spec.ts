import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { newAccount, newPlayer, signUp } from "./support";

/**
 * Automated accessibility checks (WCAG 2.1 A and AA rules that axe-core can test). They catch
 * missing names, labels, contrast and ARIA misuse; they don't replace testing with a screen
 * reader and the keyboard.
 */
const PUBLIC_PAGES = [
  "/",
  "/typing-test/code",
  "/typing-test/custom-text",
  "/guides",
  "/guides/good-typing-speed",
  "/guides/finger-placement",
  "/guides/fastest-typing-speed",
  "/guides/improve-typing-accuracy",
  "/guides/data-entry-typing-speed",
  "/guides/typing-speed-by-age",
  "/wpm-calculator",
  "/contact",
  "/privacy",
  "/race",
  "/challenges",
  "/leaderboards",
  "/login",
  "/signup",
];
const SIGNED_IN_PAGES = ["/race", "/analytics", "/settings/profile", "/friends", "/practice"];

async function violations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.slice(0, 3).map((node) => node.target.join(" ")),
  }));
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });

    test("public pages have no detectable violations", async ({ page }) => {
      const found: Record<string, unknown> = {};
      for (const path of PUBLIC_PAGES) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const list = await violations(page);
        if (list.length > 0) found[path] = list;
      }
      expect(found).toEqual({});
    });

    test("signed-in pages have no detectable violations", async ({ page }) => {
      await signUp(page, newAccount(`a11y${scheme}`));
      const found: Record<string, unknown> = {};
      for (const path of SIGNED_IN_PAGES) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const list = await violations(page);
        if (list.length > 0) found[path] = list;
      }
      expect(found).toEqual({});
    });
  });
}

test("the race lobby has no detectable violations while a private room is open", async ({
  browser,
  page,
}) => {
  const host = await newPlayer(browser, "a11yhost");
  await host.page.goto("/race");
  await host.page.getByRole("button", { name: "Create room" }).click();
  const dialog = host.page.getByRole("dialog");
  await dialog.getByText("Link only").click();
  await dialog.getByRole("button", { name: "Create room" }).click();
  await host.page.waitForURL(/\/race\/[A-Z0-9]{6}$/);

  await page.goto("/race");
  await expect(page.getByRole("img", { name: "Link only" }).first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await host.context.close();
});
