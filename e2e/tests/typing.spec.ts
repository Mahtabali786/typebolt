import { expect, test, type Page } from "@playwright/test";

import { newAccount, signUp, typeTest } from "./support";

test.describe("typing test", () => {
  test("a visitor completes a test and sees the result", async ({ page }) => {
    await page.goto("/typing-practice"); // a 50-word test
    await typeTest(page);
    await expect(page.getByRole("heading", { name: "Words per minute" })).toBeVisible();
    await expect(page.getByTestId("typing-surface")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  });

  test("a signed-up player's result is saved to their account", async ({ page }) => {
    const account = newAccount("solo");
    await signUp(page, account, "/typing-practice");
    await typeTest(page);

    // The result is scored by the server and appears in the account's history.
    await expect
      .poll(async () => {
        const response = await page.request.get("/api/v1/typing/attempts?pageSize=5");
        const body = (await response.json()) as { data?: { status: string }[] };
        return body.data?.map((attempt) => attempt.status) ?? [];
      })
      .toContain("COMPLETED");
    await expect(page.getByText(/^Not saved/)).toHaveCount(0);
  });
});

test.describe("accounts", () => {
  test("sign up, sign out and sign in again", async ({ page }) => {
    const account = newAccount("auth");
    await signUp(page, account);
    await page.goto("/settings/profile");
    await expect(page).toHaveURL(/\/settings\/profile/);

    await page.request.post("/api/v1/auth/logout", {
      headers: { "x-csrf-token": await csrf(page) },
    });
    await page.goto("/settings/profile");
    await expect(page).toHaveURL(/\/login\?next=/);

    await page.getByLabel("Email or username").fill(account.username);
    await page.getByLabel("Password", { exact: true }).fill(account.password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/settings\/profile/);
  });

  test("players can't reach the admin area or its API", async ({ page }) => {
    await signUp(page, newAccount("noadmin"));
    expect((await page.request.get("/api/v1/admin/dashboard")).status()).toBe(403);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Staff only" })).toBeVisible();
  });
});

/** The CSRF token the API set as a cookie (double-submit pattern). */
async function csrf(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  return cookies.find((cookie) => cookie.name.endsWith("tl_csrf"))?.value ?? "";
}
