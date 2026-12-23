import { expect, test, type Page } from "@playwright/test";

import { newAccount, signUp, typeTest } from "./support";

test.describe("typing test", () => {
  test("a visitor completes a test and sees the result", async ({ page }) => {
    await page.goto("/typing-test/no-punctuation"); // a 50-word test
    await typeTest(page);
    await expect(page.getByRole("heading", { name: "wpm" })).toBeVisible();
    await expect(page.getByTestId("typing-surface")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();

    // What the keys cost: the measured speed plus the estimate, shown so that it adds up.
    const figure = async (label: string) =>
      Number(await page.locator("dl > div").filter({ hasText: label }).locator("dd").textContent());
    const current = await figure("Current WPM");
    expect(current).toBeGreaterThan(0);
    expect(await figure("Potential WPM")).toBeCloseTo(
      current + (await figure("Recoverable WPM")),
      5,
    );
  });

  test("typing says so while Caps Lock is on", async ({ page }) => {
    await page.goto("/");
    const surface = page.getByTestId("typing-surface");
    await surface.click();
    // Test browsers have no Caps Lock to turn on: send the key as a real one arrives.
    const press = (on: boolean) =>
      page.locator("[data-typing-input]").evaluate((input, modifierCapsLock) => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "CapsLock", bubbles: true, modifierCapsLock }),
        );
      }, on);
    const notice = page.getByText("Caps Lock is on");
    await expect(notice).toHaveCount(0);
    const before = await surface.boundingBox();
    await press(true);
    await expect(notice).toBeVisible();
    expect(await surface.boundingBox()).toEqual(before);
    await press(false);
    await expect(notice).toHaveCount(0);
  });

  test("a signed-up player's result is saved to their account", async ({ page }) => {
    const account = newAccount("solo");
    await signUp(page, account, "/typing-test/no-punctuation");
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

test("a visitor's tests show on the practice page and move to the account they make", async ({
  page,
}) => {
  await page.goto("/typing-test/no-punctuation"); // 50 words
  await typeTest(page);
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();

  const speed = page.getByRole("region", { name: "Your speed" });
  await page.goto("/practice");
  await expect(speed.getByText("Latest")).toBeVisible();

  await signUp(page, newAccount("moved"), "/practice");
  await expect
    .poll(async () => {
      const response = await page.request.get("/api/v1/analytics/overview?range=30d");
      return ((await response.json()) as { data?: { current: { tests: number } } }).data?.current
        .tests;
    })
    .toBe(1);
  await expect(speed.getByText("Latest")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("typinglab:guest-tests"))).toBeNull();
});

test("practice rates each key against a chosen speed and runs its drills", async ({ page }) => {
  test.slow(); // two whole texts typed
  await page.goto("/typing-test/no-punctuation"); // 50 words
  await typeTest(page);
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  await page.goto("/practice");

  const keys = page.getByRole("region", { name: "Key performance" });
  await expect(keys.getByRole("row")).not.toHaveCount(0);
  await keys.getByRole("radio", { name: "Target" }).click();
  await keys.getByRole("button", { name: "100", exact: true }).click();
  await expect(keys).toContainText("ready for 100 wpm");
  await page.reload();
  await expect(keys).toContainText("ready for 100 wpm"); // remembered

  // The browser types without mistakes: a drill on one key, then another kind of drill.
  await keys.getByRole("button", { name: "Details for E" }).click();
  await keys.getByRole("button", { name: "Single key", exact: true }).click();
  await expect(page.getByTestId("typing-surface")).toContainText("eee");
  await page.getByRole("button", { name: "← Back to practice" }).click();

  await page.goto("/practice?keys=bq");
  const drills = page.getByRole("region", { name: "Drills for B and Q" });
  await drills.getByRole("button", { name: "Start Sentences" }).click();
  await expect(page.getByRole("heading", { name: "Sentences" })).toBeVisible();
  await typeTest(page);
  await expect(page.getByText("Drill passed")).toBeVisible();
});

test("lowercase turns a paragraph into small letters", async ({ page }) => {
  const surface = page.getByTestId("typing-surface");
  const lowercase = page.getByRole("button", { name: "Lowercase", exact: true });
  await page.goto("/");
  await page.getByRole("button", { name: "Paragraph", exact: true }).click();
  await expect(surface).toContainText(/[A-Z]/);
  const usual = (await surface.innerText()).toLowerCase();
  await lowercase.click();
  await expect(lowercase).toHaveAttribute("aria-pressed", "true");
  await expect(surface).not.toContainText(/[A-Z]/);
  expect(await surface.innerText()).toBe(usual); // the same paragraph, not a new one

  // Capitals and lowercase are opposites.
  await page.getByRole("button", { name: "Time", exact: true }).click();
  await page.getByRole("button", { name: "Capitals", exact: true }).click();
  await expect(lowercase).toHaveAttribute("aria-pressed", "false");

  // Not for code, where capitals matter.
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(lowercase).toHaveCount(0);
});

test("a page's own test comes first, and leaves the home page's test alone", async ({ page }) => {
  const surface = page.getByTestId("typing-surface");
  const rules = page.locator("#test-rules");
  await page.goto("/");
  await expect(rules).toHaveText("English · Time 60 · Random words");
  // The visitor's own choice, remembered.
  await page.getByRole("button", { name: "15", exact: true }).click();
  await expect(rules).toHaveText("English · Time 15 · Random words");

  await page.goto("/typing-test/english");
  await expect(rules).toHaveText("English · Time 60 · Random words");
  const screen = page.viewportSize()?.height ?? 0;
  expect((await surface.boundingBox())?.y).toBeLessThan(screen / 2);
  // The title and the article start below the first screen.
  const heading = page.getByRole("heading", { level: 1 });
  expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(screen);

  await page.goto("/typing-test/urdu");
  await expect(surface).toContainText(/[\u0600-\u06ff]/);
  await page.goto("/");
  await expect(rules).toHaveText("English · Time 15 · Random words");
});

test("no main page scrolls sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const paths = ["/", "/race", "/competitions", "/practice", "/leaderboards", "/challenges"];
  for (const path of [...paths, "/achievements", "/guides", "/typing-test/urdu", "/signup"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    if (path === "/competitions") {
      // The whole table fits: nothing is cut off inside its card either.
      const table = page.getByRole("table");
      await expect(table).toBeVisible();
      const box = await table.boundingBox();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(360);
  }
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

test("a first visit shows the words before the code loads, and types those same words", async ({
  page,
}) => {
  const scripts: { release?: () => void } = {};
  const held = new Promise<void>((resolve) => {
    scripts.release = resolve;
  });
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const preview = page.locator('[data-test-preview="shown"]');
  await expect(preview.locator("button", { hasText: "New test" })).toBeVisible();
  const words = (
    await page.getByTestId("preview-text").locator("span.whitespace-nowrap").allTextContents()
  ).slice(0, 12);
  expect(words.join("")).toMatch(/[a-z]/);
  // The default theme from the first paint, not once the code runs.
  await expect(page.locator("html")).toHaveAttribute("data-typing-theme", "light");

  scripts.release?.();
  const surface = page.getByTestId("typing-surface");
  await expect(surface).toBeVisible();
  expect((await surface.locator("[data-w]").allTextContents()).slice(0, 12)).toEqual(words);

  // The language menu holds one language until someone reaches for it.
  const language = page.getByRole("combobox", { name: "Language" });
  await expect(language.locator("option")).toHaveCount(1);
  await language.focus();
  expect(await language.locator("option").count()).toBeGreaterThan(5);
});
