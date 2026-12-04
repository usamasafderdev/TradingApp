import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
const state = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("market-fusion-v1")!).state,
  );
const navigate = (page: Page, name: string) =>
  page
    .getByRole("navigation")
    .getByRole("button", { name, exact: true })
    .click();
const browserErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
});
test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page) || []).toEqual([]);
});

test("complete a live paper trade, close it, and reconcile the journal and account", async ({
  page,
}) => {
  await page.getByLabel("Order type", { exact: true }).selectOption("Market");
  await page.getByLabel("Order quantity").fill("2");
  await page.getByRole("button", { name: /Buy ES @/ }).click();
  await expect(
    page.getByRole("button", { name: "Close position", exact: true }),
  ).toBeVisible();
  const entry = (await state(page)).positions[0].avg;
  await page
    .getByRole("button", { name: "Simulated Live", exact: true })
    .click();
  await expect
    .poll(async () =>
      Number(
        (await page.locator(".instrument-price").innerText()).replace(/,/g, ""),
      ),
    )
    .not.toBe(entry);
  await page.getByRole("button", { name: "Paused", exact: true }).click();
  await page
    .getByRole("button", { name: "Close position", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Close position", exact: true }),
  ).toHaveCount(0);
  const account = await state(page),
    trade = account.journal[0];
  expect(trade.entry).toBe(entry);
  expect(trade.qty).toBe(2);
  expect(trade.pnl).toBe((trade.exit - entry) * 2 * 50);
  expect(account.realized).toBe(trade.pnl);
  await navigate(page, "Intelligence");
  await expect(page.locator(".journal-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".journal-table")).toContainText("Long");
  await page.locator(".journal-table tbody tr").first().click();
  await expect(page.locator(".trade-note")).toContainText("Manual close");
  await page.getByLabel("User preferences", { exact: true }).click();
  await expect(page.locator(".account-totals")).toContainText(
    (100000 + trade.pnl).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  );
  await page.getByLabel("Close dialog", { exact: true }).click();
  await page.reload();
  await expect(page.locator(".journal-table tbody tr")).toHaveCount(1);
});

test("live market is shared across all six pages; pausing stops ticks and resume advances", async ({
  page,
}) => {
  const changes = await page
    .locator(".watch-row>span:last-child")
    .allTextContents();
  expect(new Set(changes).size).toBeGreaterThan(4);
  await page
    .getByRole("button", { name: "Simulated Live", exact: true })
    .click();
  await expect
    .poll(async () => (await state(page)).cursor)
    .toBeGreaterThan(180);
  await page.getByRole("button", { name: "Paused", exact: true }).click();
  const snapshot = await state(page),
    quote = await page.locator(".instrument-price").innerText(),
    clock = await page.getByTestId("market-clock").textContent();
  for (const name of [
    "Gamma & Options",
    "Liquidity",
    "Order Flow",
    "Profile & DOM",
    "Intelligence",
    "Terminal",
  ]) {
    await navigate(page, name);
    await expect(page.locator(".instrument-price")).toHaveText(quote);
    await expect(page.getByTestId("market-clock")).toHaveText(clock!);
    const current = await state(page);
    expect(current.cursor).toBe(snapshot.cursor);
    expect(current.liveTick).toBe(snapshot.liveTick);
  }
  await page.waitForTimeout(750);
  expect((await state(page)).liveTick).toBe(snapshot.liveTick);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect
    .poll(async () =>
      JSON.stringify([
        (await state(page)).cursor,
        (await state(page)).liveTick,
      ]),
    )
    .not.toBe(JSON.stringify([snapshot.cursor, snapshot.liveTick]));
  await page.getByRole("button", { name: "Paused", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Paused", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("create, trigger, disable, persist and delete a price alert", async ({
  page,
}) => {
  const price = Number(
    (await page.locator(".instrument-price").innerText()).replace(/,/g, ""),
  );
  await page.getByLabel("Notifications", { exact: true }).click();
  await page.getByLabel("Alert threshold").fill(String(price + 0.25));
  await page.getByRole("button", { name: "Create alert", exact: true }).click();
  await expect(page.locator(".alert-row")).toHaveCount(1);
  await page.getByLabel("Close dialog", { exact: true }).click();
  await page
    .getByRole("button", { name: "Simulated Live", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await state(page)).notifications.filter(
          (n: { kind: string }) => n.kind === "alert",
        ).length,
      { timeout: 10000 },
    )
    .toBe(1);
  await page.getByRole("button", { name: "Paused", exact: true }).click();
  await page.getByLabel("Notifications", { exact: true }).click();
  await expect(page.locator(".alert-row")).toContainText("Triggered");
  await page
    .locator(".alert-row")
    .getByRole("button", { name: "ES · price", exact: true })
    .click();
  await page.getByRole("button", { name: /Activity \(/ }).click();
  await expect(page.locator(".activity-item")).toContainText("price crossed");
  await page.getByLabel("Close dialog", { exact: true }).click();
  await page.reload();
  await page.getByLabel("Notifications", { exact: true }).click();
  await expect(page.locator(".alert-row .toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.getByLabel("Delete ES price alert").click();
  await expect(page.locator(".alert-row")).toHaveCount(0);
});

test("bracket take-profit and stop-loss execute on actual live prices", async ({
  page,
}) => {
  const bracket = async (stop: number, target: number) => {
    await page.getByRole("button", { name: "Bracket", exact: true }).click();
    await page.getByLabel("Order type", { exact: true }).selectOption("Market");
    await page.getByLabel("Stop loss", { exact: true }).fill(String(stop));
    await page.getByLabel("Take profit", { exact: true }).fill(String(target));
    await page.getByRole("button", { name: /Buy ES @/ }).click();
    await expect(
      page.getByRole("button", { name: "Close position", exact: true }),
    ).toBeVisible();
  };
  let price = Number(
    (await page.locator(".instrument-price").innerText()).replace(/,/g, ""),
  );
  await bracket(price - 5, price + 0.25);
  await page
    .getByRole("button", { name: "Simulated Live", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await state(page)).journal.some(
          (e: { note: string }) => e.note === "Take profit",
        ),
      { timeout: 12000 },
    )
    .toBe(true);
  await page.getByRole("button", { name: "Paused", exact: true }).click();
  await page.getByLabel("Reset market", { exact: true }).click();
  price = Number(
    (await page.locator(".instrument-price").innerText()).replace(/,/g, ""),
  );
  await bracket(price - 0.25, price + 100);
  await page
    .getByRole("button", { name: "Simulated Live", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await state(page)).journal.some(
          (e: { note: string }) => e.note === "Stop loss",
        ),
      { timeout: 12000 },
    )
    .toBe(true);
  await page.getByRole("button", { name: "Paused", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Close position", exact: true }),
  ).toHaveCount(0);
  await navigate(page, "Intelligence");
  await expect(page.locator(".journal-table tbody tr")).toHaveCount(2);
});

test("DOM orders use the shared account; cancel working orders and flatten fills", async ({
  page,
}) => {
  await navigate(page, "Profile & DOM");
  await page.locator(".dom-row").last().click();
  await page.getByRole("button", { name: "Buy 1", exact: true }).click();
  expect((await state(page)).orders[0].status).toBe("Working");
  await page.getByRole("button", { name: "Cancel All", exact: true }).click();
  expect((await state(page)).orders[0].status).toBe("Cancelled");
  await page.locator(".dom-row").first().click();
  await page.getByRole("button", { name: "Buy 1", exact: true }).click();
  expect((await state(page)).positions[0].qty).toBe(1);
  await page.getByRole("button", { name: "Flatten", exact: true }).click();
  expect((await state(page)).positions).toHaveLength(0);
  await navigate(page, "Intelligence");
  await expect(page.locator(".journal-table tbody tr")).toHaveCount(1);
});

test("resize, collapse, save and restore a workspace; fullscreen chart and reset demo confirmation", async ({
  page,
}) => {
  const handle = page.getByRole("separator", {
    name: "Resize trading panel",
    exact: true,
  });
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  expect((await state(page)).layout.sideWidth).toBe(290);
  const rect = (await handle.boundingBox())!;
  await page.mouse.move(rect.x + 3, rect.y + rect.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(rect.x - 40, rect.y + rect.height * 0.5, { steps: 5 });
  await page.mouse.up();
  expect((await state(page)).layout.sideWidth).toBeGreaterThan(310);
  await page.getByLabel("Panel visibility").click();
  await page.getByRole("button", { name: "Watchlist", exact: true }).click();
  await expect(page.locator(".watchlist")).toHaveCount(0);
  await page.getByLabel("Panel visibility").click();
  await page.getByTitle("Workspace preferences").click();
  await page.getByLabel("Workspace name").fill("Client presentation");
  await page.getByRole("button", { name: "Save layout", exact: true }).click();
  await page
    .getByRole("button", { name: "Reset workspace", exact: true })
    .click();
  await expect(page.locator(".watchlist")).toBeVisible();
  await page.getByRole("button", { name: "Load", exact: true }).click();
  await expect(page.locator(".watchlist")).toHaveCount(0);
  await page.getByLabel("Close dialog", { exact: true }).click();
  await page.reload();
  await expect(page.locator(".watchlist")).toHaveCount(0);
  await page.getByLabel("Fullscreen chart", { exact: true }).click();
  await expect(page.locator(".chart-fullscreen")).toBeVisible();
  const full = (await page.locator(".chart-fullscreen").boundingBox())!;
  expect(full.width).toBeGreaterThan(1390);
  await page.keyboard.press("Escape");
  await expect(page.locator(".chart-fullscreen")).toHaveCount(0);
  await page.getByLabel("Settings", { exact: true }).click();
  await page
    .getByRole("button", { name: "Reset Demo Data", exact: true })
    .click();
  expect((await state(page)).savedLayouts).toHaveLength(1);
  await page
    .getByRole("button", { name: "Confirm demo reset", exact: true })
    .click();
  expect((await state(page)).savedLayouts).toHaveLength(0);
  await page.getByLabel("Close dialog", { exact: true }).click();
  await expect(page.locator(".watchlist")).toBeVisible();
});

test("guided demo completes all steps, exits and restarts without touching private history", async ({
  page,
}) => {
  await navigate(page, "Intelligence");
  await page.getByRole("button", { name: "New Note", exact: true }).click();
  await page.getByLabel(/Session note/).fill("Private client thesis");
  await page
    .getByRole("button", { name: "Save journal note", exact: true })
    .click();
  const privateJournal = (await state(page)).journal;
  await page
    .getByRole("button", { name: "Start Guided Demo", exact: true })
    .click();
  await expect(page.locator(".guided-banner")).toBeVisible();
  await expect(page.locator(".account-mode")).toHaveText(
    "ISOLATED SAMPLE ACCOUNT",
  );
  const starting = await state(page);
  await expect
    .poll(async () =>
      JSON.stringify([
        (await state(page)).cursor,
        (await state(page)).liveTick,
      ]),
    )
    .not.toBe(JSON.stringify([starting.cursor, starting.liveTick]));
  for (let step = 1; step <= 10; step++) {
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    expect((await state(page)).guideStep).toBe(step);
    await expect(page.locator(".guide-progress>span")).toHaveText(
      String(step + 1),
    );
  }
  const sample = await state(page);
  expect(
    sample.journal.some((e: { note: string }) => e.note === "Take profit"),
  ).toBe(true);
  expect(
    sample.journal.some((e: { note: string }) => e.note === "Stop loss"),
  ).toBe(true);
  await expect(page.locator(".journal-table")).toContainText("Sample");
  await page.getByRole("button", { name: "Finish demo", exact: true }).click();
  expect((await state(page)).journal).toEqual(privateJournal);
  await page
    .getByRole("button", { name: "Sample History", exact: true })
    .click();
  await expect(page.locator(".journal-table")).toContainText("Sample");
  await page
    .getByRole("button", { name: "Start Guided Demo", exact: true })
    .click();
  await page.getByRole("button", { name: "Next step", exact: true }).click();
  await page.getByLabel("Restart guided demo").click();
  expect((await state(page)).guideStep).toBe(0);
  await page.getByRole("button", { name: "Exit demo", exact: true }).click();
  expect((await state(page)).journal).toEqual(privateJournal);
});

test("chart zoom and pan change the actual viewport; profile anchor and TPO render", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const chart = page.locator(".chart-host");
  const before = await chart.evaluate((el) => ({
    from: Number((el as HTMLElement).dataset.visibleFrom),
    to: Number((el as HTMLElement).dataset.visibleTo),
  }));
  expect(before.from).toBeGreaterThan(-2);
  expect(before.from).toBeLessThan(1);
  const rect = (await chart.boundingBox())!;
  await page.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.3);
  await page.mouse.wheel(0, -500);
  await page.waitForTimeout(200);
  const zoom = await chart.evaluate((el) => ({
    from: Number((el as HTMLElement).dataset.visibleFrom),
    to: Number((el as HTMLElement).dataset.visibleTo),
  }));
  expect(zoom.to - zoom.from).toBeLessThan(before.to - before.from);
  await page.mouse.move(rect.x + rect.width * 0.55, rect.y + rect.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(
    rect.x + rect.width * 0.75,
    rect.y + rect.height * 0.3,
    { steps: 10 },
  );
  await page.mouse.up();
  await page.waitForTimeout(200);
  expect(await chart.getAttribute("data-visible-from")).not.toBe(
    String(zoom.from),
  );
  await page.getByTitle("Reset chart zoom and drawings").click();
  await expect
    .poll(async () => Number(await chart.getAttribute("data-visible-from")))
    .toBeCloseTo(-0.5);
  await navigate(page, "Profile & DOM");
  const previous = await page.locator(".profile-stats").innerText();
  await page.getByLabel("Profile session").selectOption("Anchored");
  await page.getByLabel("Profile anchor start").selectOption({ index: 2 });
  expect(await page.locator(".profile-stats").innerText()).not.toBe(previous);
  await page.getByRole("button", { name: "TPO", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "TPO", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("static hash routes and self-hosted assets work without external requests", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (
      !request.url().startsWith("http://127.0.0.1:5173") &&
      !request.url().startsWith("data:")
    )
      external.push(request.url());
  });
  await page.goto("/#liquidity");
  await expect(
    page
      .getByRole("navigation")
      .getByRole("button", { name: "Liquidity", exact: true }),
  ).toHaveClass(/active/);
  await page.evaluate(() => document.fonts.ready);
  await navigate(page, "Gamma & Options");
  await expect(page).toHaveURL(/#gamma-options$/);
  await page.reload();
  await expect(page.locator(".options-table")).toBeVisible();
  expect(external).toEqual([]);
});
