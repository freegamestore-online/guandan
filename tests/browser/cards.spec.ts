import { expect, type FrameLocator, type Page, test } from "@playwright/test";

async function prepare(page: Page, embedded = false) {
  const forbidden: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:4173") {
      if (url.pathname === "/embedded-check")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><title>Embedded game check</title><style>html,body{margin:0;width:100%;height:100%}iframe{display:block;width:100%;height:100%;border:0}</style><iframe title="Embedded cards" src="/"></iframe>',
        });
      if (url.pathname === "/version.json")
        return route.fulfill({ json: { sha: "fixture", builtAt: "2026-12-12T00:00:00Z" } });
      return route.continue();
    }
    if (url.origin === "https://auth.freegamestore.online" && route.request().method() === "GET")
      return route.fulfill({
        status: 401,
        json: { error: "Signed-out fixture" },
        headers: {
          "Access-Control-Allow-Origin": "http://127.0.0.1:4173",
          "Access-Control-Allow-Credentials": "true",
        },
      });
    if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com")
      return route.fulfill({ contentType: "text/css", body: "" });
    if (url.origin === "https://api.freegamestore.online" && url.pathname === "/v1/analytics.js")
      return route.fulfill({ contentType: "text/javascript", body: "" });
    forbidden.push(`${route.request().method()} ${url.origin}${url.pathname}`);
    return route.abort();
  });
  await page.addInitScript(() => {
    // A deterministic Fisher-Yates deck makes the real pair interactions repeatable.
    // No game state, rendering or match logic is replaced.
    Math.random = () => 0;
  });
  await page.goto(embedded ? "/embedded-check" : "/");
  const game = embedded ? page.frameLocator('iframe[title="Embedded cards"]') : page;
  await game.getByRole("button", { name: "Play", exact: true }).click(); // start screen
  await expect(game.getByRole("group", { name: "Memory cards", exact: true })).toBeVisible();
  await page.clock.install();
  return { game, forbidden, errors };
}

async function assertBoard(page: Page, game: Page | FrameLocator, count: number, columns: number) {
  const grid = game.getByRole("group", { name: "Memory cards", exact: true });
  await expect(grid).toHaveCSS("display", "grid");
  await expect
    .poll(() =>
      grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length),
    )
    .toBe(columns);
  const cards = grid.getByRole("button");
  await expect(cards).toHaveCount(count);
  const viewport = page.viewportSize()!;
  for (const card of await cards.all()) {
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
  }
  await expect(cards.first().locator('[data-face="back"]')).toHaveCSS(
    "backface-visibility",
    "hidden",
  );
  await expect(cards.first().locator('[data-face="front"]')).toHaveCSS(
    "backface-visibility",
    "hidden",
  );
}

for (const embedded of [false, true]) {
  test(`card layout, flips and reset ${embedded ? "embedded" : "standalone"}`, async ({ page }) => {
    const { game, forbidden, errors } = await prepare(page, embedded);
    await assertBoard(page, game, 16, 4);
    const grid = game.getByRole("group", { name: "Memory cards", exact: true });
    const cards = grid.getByRole("button");
    const inner = cards.first().locator("[data-card-inner]");
    const before = await inner.evaluate(
      (element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m11,
    );
    expect(before).toBeGreaterThan(0.99);
    await cards.first().focus();
    await page.keyboard.press("Space");
    await expect(cards.first()).toHaveAttribute("aria-pressed", "true");
    await expect(cards.first()).toHaveAttribute("data-state", "face-up");
    await page.clock.runFor(350);
    // The fake clock controls game timers, not the browser's CSS compositor.
    // Wait for the actual face rotation rather than assuming virtual time painted it.
    await expect
      .poll(
        () =>
          inner.evaluate(
            (element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m11,
          ),
        {
          message: "The card must visibly finish rotating to its front face",
          timeout: 5000,
        },
      )
      .toBeLessThan(-0.99);
    await cards.nth(8).click();
    await page.clock.runFor(450);
    await expect(grid.locator('[data-state="matched"]')).toHaveCount(2);
    await expect(game.getByRole("status")).toHaveText("Pairs: 1 / 8");

    await game.getByRole("button", { name: "Easy, 4 by 3", exact: true }).click();
    await assertBoard(page, game, 12, 4);
    await cards.first().click();
    await cards.nth(6).click();
    // Reset while a real matching callback is pending; it must not match the new deck.
    await game.getByRole("button", { name: "New game", exact: true }).click();
    await page.clock.runFor(1000);
    await expect(grid.locator('[data-state="face-down"]')).toHaveCount(12);
    await expect(grid.locator('[data-state="matched"]')).toHaveCount(0);
    await cards.first().click();
    await cards.nth(1).click();
    await page.clock.runFor(850);
    await expect(grid.locator('[data-state="face-down"]')).toHaveCount(12);

    await game.getByRole("button", { name: "Hard, 6 by 4", exact: true }).click();
    await assertBoard(page, game, 24, 6);
    await expect(game.getByRole("button", { name: "Hard, 6 by 4", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.screenshot({
      path: test.info().outputPath(`cards-${embedded ? "embedded" : "standalone"}.png`),
    });
    expect(errors).toEqual([]);
    expect(forbidden).toEqual([]);
  });
}

test("a complete game keeps its best score and Play Again resets it", async ({ page }) => {
  const { game, forbidden, errors } = await prepare(page);
  await game.getByRole("button", { name: "Easy, 4 by 3", exact: true }).click();
  const grid = game.getByRole("group", { name: "Memory cards", exact: true });
  const cards = grid.getByRole("button");
  for (let pair = 0; pair < 6; pair++) {
    await cards.nth(pair).click();
    await cards.nth(pair + 6).click();
    await page.clock.runFor(450);
    await expect(grid.locator('[data-state="matched"]')).toHaveCount((pair + 1) * 2);
  }
  const result = game.getByRole("dialog", { name: "You win!", exact: true });
  await expect(result).toBeVisible();
  await expect(result).toContainText("Moves");
  await expect(result).toContainText("6");
  await expect(result).toContainText("New best score!");
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("memory-match-highscores") ?? "{}").easy?.moves,
      ),
    )
    .toBe(6);
  await result.getByRole("button", { name: "Play again", exact: true }).click();
  await expect(result).toHaveCount(0);
  await expect(grid.locator('[data-state="face-down"]')).toHaveCount(12);
  await expect(game.getByText(/^Best: 6 moves in /)).toBeVisible();
  await page.reload();
  await game.getByRole("button", { name: "Play", exact: true }).click();
  await expect(game.getByText(/^Best: /)).toHaveCount(0); // Default difficulty remains medium.
  await game.getByRole("button", { name: "Easy, 4 by 3", exact: true }).click();
  await expect(game.getByText(/^Best: 6 moves in /)).toBeVisible();
  expect(errors).toEqual([]);
  expect(forbidden).toEqual([]);
});
