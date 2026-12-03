import { test, expect } from "@playwright/test";
const screens = [
  "Terminal",
  "Gamma & Options",
  "Liquidity",
  "Order Flow",
  "Profile & DOM",
  "Intelligence",
];
test("all instruments and single-candle replay render without errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  for (const symbol of [
    "ES",
    "NQ",
    "YM",
    "RTY",
    "MES",
    "MNQ",
    "GC",
    "CL",
    "SPX",
  ]) {
    await page.getByLabel("Instrument", { exact: true }).selectOption(symbol);
    await expect(page.locator(".instrument-picker>b")).toHaveText(symbol);
  }
  await page.getByLabel("Instrument", { exact: true }).selectOption("ES");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Intelligence", exact: true })
    .click();
  await page.getByLabel("Replay start", { exact: true }).click();
  for (const screen of screens) {
    await page
      .getByRole("navigation")
      .getByRole("button", { name: screen, exact: true })
      .click();
    await page.waitForTimeout(150);
  }
  expect(errors).toEqual([]);
});
for (const width of [1920, 1440])
  test(`six screens, layout and screenshots at ${width}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 900 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    for (const screen of screens) {
      await page
        .getByRole("navigation")
        .getByRole("button", { name: screen, exact: true })
        .click();
      await page.waitForTimeout(650);
      await expect(page.locator(".screen-content")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        await page.locator(".screen-content").evaluate((el) => {
          const bounds = el.getBoundingClientRect();
          return [...el.children].every(
            (child) =>
              child.getBoundingClientRect().bottom <= bounds.bottom + 2,
          );
        }),
      ).toBe(true);
      await page.screenshot({
        path: `screenshots/${width}-${screen.toLowerCase().replace(/[^a-z]+/g, "-")}.png`,
        fullPage: true,
      });
    }
    expect(errors).toEqual([]);
  });
test("instrument, chart layers, orders, replay, planner and persistence", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByLabel("Instrument", { exact: true }).selectOption("NQ");
  await expect(page.locator(".instrument-picker>b")).toHaveText("NQ");
  await page.getByRole("button", { name: "5m", exact: true }).click();
  await page.getByRole("button", { name: "VWAP", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "VWAP", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Order type").selectOption("Market");
  await page.getByLabel("Order quantity").fill("2");
  await page.getByRole("button", { name: /Buy NQ @/ }).click();
  await expect(
    page.getByRole("button", { name: "Close position", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Close position", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close position", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Close position", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Intelligence", exact: true })
    .click();
  await page.getByLabel("Plan Entry", { exact: true }).fill("100");
  await page.getByLabel("Plan Stop", { exact: true }).fill("90");
  await page.getByLabel("Plan Target", { exact: true }).fill("120");
  await expect(page.locator(".risk-results")).toContainText("2.00");
  await page.getByLabel("Replay start", { exact: true }).click();
  await page.getByLabel("Next candle", { exact: true }).click();
  await expect(page.getByLabel("Replay timeline")).toHaveValue("2");
  await page.getByLabel("Play replay", { exact: true }).click();
  await page.waitForTimeout(500);
  await page.getByLabel("Pause replay", { exact: true }).click();
  expect(
    Number(await page.getByLabel("Replay timeline").inputValue()),
  ).toBeGreaterThan(2);
  await page.getByLabel("Replay end", { exact: true }).click();
  await page.getByRole("button", { name: "New Note", exact: true }).click();
  await page
    .getByLabel(/Session note/)
    .fill("Review gamma support before entering.");
  await page.getByRole("button", { name: "Save journal note" }).click();
  await expect(page.locator(".journal-table")).toContainText("Note");
  await page.reload();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Intelligence", exact: true })
    .click();
  await expect(page.locator(".journal-table")).toContainText("Note");
});
test("analytics filters and specialized chart controls update", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Gamma & Options", exact: true })
    .click();
  const first = await page
    .locator(".options-table tbody tr")
    .first()
    .innerText();
  await page.getByLabel("Options expiration").selectOption("2");
  expect(
    await page.locator(".options-table tbody tr").first().innerText(),
  ).not.toBe(first);
  await page.getByRole("button", { name: "Calls", exact: true }).click();
  await expect(page.locator(".options-table thead")).not.toContainText("Puts");
  await page.getByLabel("Options data view").selectOption("Greeks");
  await expect(page.locator(".options-table thead")).toContainText("Gamma");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Liquidity", exact: true })
    .click();
  await page.getByLabel("Heatmap opacity").fill("0.3");
  await page
    .getByRole("button", { name: "Show Trade Bubbles", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Show Trade Bubbles", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Order Flow", exact: true })
    .click();
  await page.getByLabel("Minimum volume").fill("100000");
  await expect(page.locator(".footprint-cell")).toHaveCount(0);
  await page.getByLabel("Minimum volume").fill("0");
  await expect(page.locator(".footprint-cell").first()).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Profile & DOM", exact: true })
    .click();
  await page.locator(".dom-row").first().click();
  await expect(page.locator(".dom-action")).toContainText("Limit @");
  await page.getByLabel("Instrument", { exact: true }).selectOption("YM");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Gamma & Options", exact: true })
    .click();
  await expect(
    page.getByText("Options analytics unavailable for YM"),
  ).toBeVisible();
});

test("chart drawings, hover, settings and instrument search", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.getByTitle("Reset chart zoom and drawings").click();
  const canvas = page.locator(".chart-overlay");
  await page.waitForTimeout(250);
  const before = await canvas.evaluate((el) =>
    (el as HTMLCanvasElement).toDataURL(),
  );
  await page.getByRole("button", { name: "Drawing", exact: true }).click();
  const box = (await page.locator(".chart-container").boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.3);
  await expect(
    page.getByRole("button", { name: "Drawing", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(250);
  const drawn = await canvas.evaluate((el) =>
    (el as HTMLCanvasElement).toDataURL(),
  );
  expect(drawn !== before).toBe(true);
  await page.getByRole("button", { name: "VWAP", exact: true }).click();
  await page.waitForTimeout(250);
  expect(
    (await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())) ===
      drawn,
  ).toBe(true);
  await page.getByRole("button", { name: "VWAP", exact: true }).click();
  await page.getByTitle("Reset chart zoom and drawings").click();
  await page.waitForTimeout(250);
  expect(
    (await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())) ===
      before,
  ).toBe(true);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Volume pane", exact: true }).click();
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(page.locator(".volume-label")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".volume-label")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Search instruments", exact: true })
    .click();
  await page.getByPlaceholder("Search symbol or instrument name…").fill("Gold");
  await page.locator(".search-results").getByRole("button").click();
  await expect(page.locator(".instrument-picker>b")).toHaveText("GC");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Liquidity", exact: true })
    .click();
  const heat = (await page.locator(".chart-container").boundingBox())!;
  await page.mouse.move(heat.x + heat.width * 0.5, heat.y + heat.height * 0.4);
  await expect(page.locator(".heat-tooltip")).toBeVisible();
  expect(errors).toEqual([]);
});
