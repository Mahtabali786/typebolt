import { expect, test, type Page } from "@playwright/test";

import { newPlayer, typeTest } from "./support";

/**
 * Real-time races between two browsers (separate sessions), through the production web
 * build, Socket.IO and the API's race engine.
 */

/** The host creates a link-only room that starts by itself, and the guest joins with its code. */
async function openRace(host: Page, guest: Page): Promise<string> {
  await host.goto("/race");
  await host.getByRole("button", { name: "Create room" }).click();
  const dialog = host.getByRole("dialog");
  await dialog.getByText("Link only").click();
  await dialog.locator('input[value="auto"]').check();
  await dialog.getByRole("button", { name: "Create room" }).click();
  await host.waitForURL(/\/race\/[A-Z0-9]{6}$/);
  const code = new URL(host.url()).pathname.split("/").pop() ?? "";

  await guest.goto(`/race/${code}`);
  const players = (page: Page) => page.getByRole("region", { name: "Racers" });
  await expect(players(host)).toContainText(await username(guest));
  return code;
}

async function username(page: Page): Promise<string> {
  const response = await page.request.get("/api/v1/auth/session");
  const body = (await response.json()) as { data: { user: { username: string } } };
  return body.data.user.username;
}

test.describe("multiplayer races", () => {
  test("two players race and both see the final ranking", async ({ browser }) => {
    const host = await newPlayer(browser, "host");
    const guest = await newPlayer(browser, "guest");
    await openRace(host.page, guest.page);

    await Promise.all([typeTest(host.page), typeTest(guest.page)]);

    for (const { page } of [host, guest]) {
      await expect(page.getByRole("link", { name: "Saved results" })).toBeVisible({
        timeout: 30_000,
      });
      // The results call the player themselves "You", and the other one by name.
      const other = page === host.page ? guest : host;
      await expect(page.getByRole("main")).toContainText("You");
      await expect(page.getByRole("main")).toContainText(other.account.username);
      // On to a new race, never the same one again.
      await expect(page.getByRole("button", { name: "Quick Join" })).toBeVisible();
      await expect(page.getByText(/rematch/i)).toHaveCount(0);
    }
    // The stored result page is available to both.
    await host.page.getByRole("link", { name: "Saved results" }).click();
    await expect(host.page).toHaveURL(/\/race\/results\//);
    await expect(host.page.getByRole("main")).toContainText(guest.account.username);

    await host.context.close();
    await guest.context.close();
  });

  test("a spectator sees the whole text, with names above the carets", async ({ browser }) => {
    const host = await newPlayer(browser, "whost");
    const guest = await newPlayer(browser, "wguest");
    const code = await openRace(host.page, guest.page);
    const runs = [typeTest(host.page, { maxWords: 25 }), typeTest(guest.page, { maxWords: 12 })];
    await host.page.waitForTimeout(6000);

    // A racer sees the others' names right above their carets, too.
    const gaps = await host.page.evaluate(() => {
      const carets = [...document.querySelectorAll("[data-racer-caret]")];
      const names = [...document.querySelectorAll("[data-racer-name]")];
      return names.map((name, index) => {
        const caret = carets[index]?.getBoundingClientRect();
        return caret ? caret.top - name.getBoundingClientRect().bottom : NaN;
      });
    });
    expect(gaps).toHaveLength(1);
    for (const gap of gaps) expect(Math.abs(gap)).toBeLessThan(2);

    // Opened in the middle of the race.
    const watcher = await browser.newPage();
    await watcher.goto(`/race/${code}?watch=1`);
    const box = watcher.getByRole("region", { name: "Race text" });
    await expect(box.locator("[data-caret]")).toHaveCount(2);
    const layout = await box.evaluate((element) => {
      const frame = element.getBoundingClientRect();
      const chars = [...element.querySelectorAll("[data-i]")].map((char) =>
        char.getBoundingClientRect(),
      );
      return {
        lines: new Set(chars.map((char) => Math.round(char.top))).size,
        inside: chars.every((char) => char.top >= frame.top && char.bottom <= frame.bottom),
        names: [...element.querySelectorAll("[data-caret]")].map((caret) => {
          const name = caret.querySelector("[data-name]")?.getBoundingClientRect();
          return name ? caret.getBoundingClientRect().top - name.bottom : NaN;
        }),
      };
    });
    expect(layout.lines).toBeGreaterThan(1);
    expect(layout.inside).toBe(true);
    for (const gap of layout.names) {
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(8);
    }

    await Promise.all(runs);
    await watcher.close();
    await host.context.close();
    await guest.context.close();
  });

  test("a player whose connection drops reconnects and finishes the race", async ({ browser }) => {
    test.slow(); // a whole race with a lost connection in it
    const host = await newPlayer(browser, "rchost");
    const guest = await newPlayer(browser, "rcguest");
    await openRace(host.page, guest.page);

    const hostRun = typeTest(host.page);
    await typeTest(guest.page, { maxWords: 6 });

    // Lose the network mid-race: the client notices and shows that it is reconnecting.
    await guest.context.setOffline(true);
    await expect(guest.page.getByText("Reconnecting…").first()).toBeVisible({ timeout: 25_000 });
    await guest.context.setOffline(false);
    await expect(guest.page.getByText("Reconnecting…")).toHaveCount(0, { timeout: 25_000 });

    // Typing continues where it left off, and the run is scored normally.
    await typeTest(guest.page);
    await hostRun;
    await expect(guest.page.getByRole("link", { name: "Saved results" })).toBeVisible({
      timeout: 30_000,
    });
    const guestRow = guest.page.getByRole("main");
    await expect(guestRow).toContainText(host.account.username);
    await expect(guestRow).not.toContainText("Progress not verified");

    await host.context.close();
    await guest.context.close();
  });

  test("a player races someone else's ghost from their profile", async ({ browser }) => {
    const rival = await newPlayer(browser, "ghost");
    await rival.page.goto("/typing-test/no-punctuation"); // 50 words: enough for a ghost
    await typeTest(rival.page);
    await expect(rival.page.getByRole("heading", { name: "wpm" })).toBeVisible();
    await rival.context.close(); // Nobody needs to be online.

    const racer = await newPlayer(browser, "ghracer");
    await racer.page.goto(`/u/${rival.account.username}`);
    await racer.page.getByRole("link", { name: "Race their ghost" }).click();
    const dialog = racer.page.getByRole("dialog", { name: "Race a ghost" });
    await expect(dialog.getByLabel("Player's username")).toHaveValue(rival.account.username);
    await dialog.getByRole("button", { name: "Race", exact: true }).click();

    await racer.page.waitForURL(/\/race\/[A-Z0-9]+$/);
    await expect(racer.page.getByTitle(/^Ghost of /)).toHaveText("Ghost");
    await racer.context.close();
  });
});
