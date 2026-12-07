import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { newAccount, signUp } from "./support";

/**
 * Automated accessibility checks (WCAG 2.1 A and AA rules that axe-core can test). They catch
 * missing names, labels, contrast and ARIA misuse; they don't replace testing with a screen
 * reader and the keyboard.
 */
const PUBLIC_PAGES = [
  "/",
  "/typing-test",
  "/typing-test/code",
  "/typing-lessons",
  "/academy",
  "/exams",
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
