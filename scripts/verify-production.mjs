import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "@playwright/test";

const base = "http://127.0.0.1:4173/client-demo/";
let server, browser;
try {
  const existing = await fetch(base).catch(() => null);
  if (!existing?.ok) {
    server = spawn(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "preview",
        "--host",
        "127.0.0.1",
        "--port",
        "4173",
        "--strictPort",
        "--base",
        "/client-demo/",
      ],
      { stdio: "ignore", windowsHide: true },
    );
  }
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if ((await fetch(base).catch(() => null))?.ok) {
      ready = true;
      break;
    }
    await delay(250);
  }
  assert(ready, "Production preview did not start. Run npm run build first.");
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
    headless: true,
  });
  const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    }),
    errors = [],
    requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("request", (request) => {
    if (!request.url().startsWith(base) && !request.url().startsWith("data:"))
      requests.push(request.url());
  });
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(`${base}#liquidity`);
  await page.locator(".chart-host").waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.match(
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Liquidity", exact: true })
      .getAttribute("class"),
    /active/,
  );
  for (const name of [
    "Terminal",
    "Gamma & Options",
    "Liquidity",
    "Order Flow",
    "Profile & DOM",
    "Intelligence",
  ]) {
    await page
      .getByRole("navigation")
      .getByRole("button", { name, exact: true })
      .click();
    assert(await page.locator(".screen-content").isVisible());
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.reload();
  await page
    .getByRole("button", { name: "Start Guided Demo", exact: true })
    .click();
  await page.locator(".guided-banner").waitFor();
  assert.equal(
    await page.locator(".account-mode").innerText(),
    "ISOLATED SAMPLE ACCOUNT",
  );
  const initial = await page.locator(".instrument-price").innerText();
  await page.waitForFunction(
    (price) =>
      document.querySelector(".instrument-price")?.textContent !== price,
    initial,
    { timeout: 10000 },
  );
  await page.getByRole("button", { name: "Exit demo", exact: true }).click();
  assert.equal(
    await page.locator(".account-mode").innerText(),
    "PAPER ACCOUNT",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log(
    "Production verification passed: all six routes under /client-demo/, local assets/fonts, persisted hash reload, guided live movement and account restoration. No external requests or browser errors.",
  );
} finally {
  await browser?.close();
  server?.kill();
}
