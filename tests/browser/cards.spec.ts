import { expect, test } from "@playwright/test";

test("a new match deals 27 cards that all stay on the screen", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("[data-card]");
  await expect(cards).toHaveCount(27);
  const view = page.viewportSize()!;
  for (const card of await cards.all()) {
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
  }
});
