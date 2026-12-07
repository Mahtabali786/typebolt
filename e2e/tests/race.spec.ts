import { expect, test, type Page } from "@playwright/test";

import { newPlayer, typeTest } from "./support";

/**
 * Real-time races between two browsers (separate sessions), through the production web
 * build, Socket.IO and the API's race engine.
 */

/** The host creates a private room and the guest joins with its code; both get ready. */
async function openRace(host: Page, guest: Page): Promise<string> {
  await host.goto("/race");
  await host.getByRole("button", { name: "Create a room" }).click();
  await host.waitForURL(/\/race\/[A-Z0-9]{6}$/);
  const code = new URL(host.url()).pathname.split("/").pop() ?? "";

  await guest.goto(`/race/${code}`);
  const players = (page: Page) => page.getByRole("region", { name: "Players" });
  await expect(players(host)).toContainText(await username(guest));

  for (const page of [host, guest]) {
    await page.getByRole("button", { name: "I'm ready" }).click();
  }
  await host.getByRole("button", { name: "Start race" }).click();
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
      await expect(page.getByRole("heading", { name: "Results" })).toBeVisible({
        timeout: 30_000,
      });
      for (const player of [host, guest]) {
        await expect(page.getByRole("main")).toContainText(player.account.username);
      }
    }
    // The stored result page is available to both.
    await host.page.getByRole("link", { name: "Saved results" }).click();
    await expect(host.page).toHaveURL(/\/race\/results\//);
    await expect(host.page.getByRole("main")).toContainText(guest.account.username);

    await host.context.close();
    await guest.context.close();
  });

  test("a player whose connection drops reconnects and finishes the race", async ({ browser }) => {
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
    await expect(guest.page.getByRole("heading", { name: "Results" })).toBeVisible({
      timeout: 30_000,
    });
    const guestRow = guest.page.getByRole("main");
    await expect(guestRow).toContainText(guest.account.username);
    await expect(guestRow).not.toContainText("Progress not verified");

    await host.context.close();
    await guest.context.close();
  });
});
