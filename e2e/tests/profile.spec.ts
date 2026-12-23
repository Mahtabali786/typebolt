import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { newAccount, signUp } from "./support";

/** A tall photo: a light face near the top, a dark band at the bottom. */
async function tallPhoto(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1800;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.fillStyle = "#3b6ea5";
    context.fillRect(0, 0, 900, 1800);
    context.fillStyle = "#f2c9a0";
    context.beginPath();
    context.ellipse(450, 420, 200, 260, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#222222";
    context.fillRect(355, 370, 50, 40);
    context.fillRect(495, 370, 50, 40);
    context.fillRect(370, 540, 160, 20);
    context.fillRect(0, 1200, 900, 600);
    return canvas.toDataURL("image/jpeg", 0.95);
  });
  return Buffer.from(url.split(",")[1] ?? "", "base64");
}

test("a tall photo is positioned, saved as a sharp square and removed", async ({ page }) => {
  await signUp(page, newAccount("photo"), "/settings/profile");
  await page.getByLabel("Upload a profile photo").setInputFiles({
    name: "me.jpg",
    mimeType: "image/jpeg",
    buffer: await tallPhoto(page),
  });

  const dialog = page.getByRole("dialog", { name: "Position your photo" });
  await expect(dialog).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  // Moving works by keyboard and by dragging, and never past the photo's edge.
  const area = dialog.getByRole("group", { name: /Photo position/ });
  const top = async () => (await area.locator("img").boundingBox())?.y ?? NaN;
  const edge = (await area.boundingBox())?.y ?? NaN;
  const before = await top();
  await area.press("ArrowDown");
  expect(await top()).toBeGreaterThan(before);
  await area.hover();
  await page.mouse.down();
  await page.mouse.move(640, 1200, { steps: 4 });
  await page.mouse.up();
  expect(await top()).toBeCloseTo(edge, 0);

  await dialog.getByRole("button", { name: "Save photo" }).click();
  await expect(dialog).toBeHidden();
  const shown = page.locator('header img[src*="/avatars/"]');
  await expect(shown).toBeVisible();
  const saved = await shown.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  expect(saved).toEqual([512, 512]);

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(shown).toHaveCount(0);
});
