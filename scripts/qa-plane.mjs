import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONERR", m.text());
});
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await page.getByRole("button", { name: /Power Line Horizontal/i }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: "/workspace/screenshots/plane-play.png" });

const probe = await page.evaluate(() => {
  const w = window;
  return {
    hasTest: !!w.__controlsTest,
    px: w.__controlsTest?.getX(),
    py: w.__controlsTest?.getY(),
  };
});
console.log("probe", probe);

await page.evaluate(() => window.__controlsTest?.setKeys(["KeyZ"]));
await page.waitForTimeout(1800);
const after = await page.evaluate(() => window.__controlsTest?.getX());
console.log("stillAlive x", after);
await page.screenshot({ path: "/workspace/screenshots/plane-firing.png" });

await page.mouse.wheel(0, 800);
await page.waitForTimeout(200);
await page.screenshot({ path: "/workspace/screenshots/plane-zoomed.png" });

await browser.close();
