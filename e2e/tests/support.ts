import { randomBytes, randomUUID } from "node:crypto";

import { expect, type Browser, type Page } from "@playwright/test";

/** Every account the suite creates matches `e2e_…@example.test`; teardown deletes them. */
export const E2E_PREFIX = "e2e_";
export const E2E_EMAIL_DOMAIN = "example.test";

export interface TestAccount {
  username: string;
  email: string;
  password: string;
}

export function newAccount(label: string): TestAccount {
  const username = `${E2E_PREFIX}${label}_${randomUUID().slice(0, 6)}`;
  return {
    username,
    email: `${username}@${E2E_EMAIL_DOMAIN}`,
    // Generated per run and never stored: only this process knows it.
    password: `${randomBytes(12).toString("base64url")}-Aa1`,
  };
}

/** Signs up through the real form and waits until the session is established. */
export async function signUp(page: Page, account: TestAccount, next = "/typing-test") {
  await page.goto(`/signup?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Username").fill(account.username);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL((url) => url.pathname === next);
}

/** A fresh browser context (its own cookies) with a signed-up player in it. */
export async function newPlayer(browser: Browser, label: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const account = newAccount(label);
  await signUp(page, account);
  return { context, page, account };
}

const surface = (page: Page) => page.getByTestId("typing-surface");

/**
 * Types the test's text the way a person does: word by word, reading the highlighted
 * word, at roughly 40–60 wpm with uneven key intervals. Stops when the test finishes.
 */
export async function typeTest(page: Page, { maxWords = 500 } = {}) {
  const textbox = surface(page);
  await expect(textbox).toBeVisible();
  await textbox.click();
  for (let typed = 0; typed < maxWords; typed++) {
    // count() and isVisible() don't wait: the surface disappears when the result shows.
    if ((await textbox.count()) === 0) return;
    if ((await textbox.getAttribute("data-status", { timeout: 1000 })) === "finished") return;
    const current = textbox.locator("[data-current]");
    if ((await current.count()) === 0) return;
    const word = (await current.textContent({ timeout: 1000 })) ?? "";
    await page.keyboard.type(word, { delay: 35 + Math.random() * 30 });
    // The separator after the word; ignored by the engine after the last one.
    if (await textbox.isVisible()) await page.keyboard.press("Space");
  }
}
