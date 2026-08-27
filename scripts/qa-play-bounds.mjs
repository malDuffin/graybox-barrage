import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);

await page.getByRole("button", { name: /Megablast/ }).click();
await page.waitForTimeout(700);
const vert = await page.evaluate(() => {
  const w = window;
  const g = w.__controlsTest;
  return {
    x: g.getX(),
    y: g.getY(),
  };
});
console.log("vertical start", JSON.stringify(vert));
await page.screenshot({ path: "/workspace/screenshots/bounds-vertical.png" });

await page.getByRole("button", { name: "Back to menu" }).click();
await page.waitForTimeout(400);
await page.locator("button").filter({ hasText: "Option cubes trail the hull" }).click();
await page.waitForTimeout(700);
const horiz = await page.evaluate(() => {
  const g = window.__controlsTest;
  return { x: g.getX(), y: g.getY() };
});
console.log("horizontal start", JSON.stringify(horiz));
await page.screenshot({ path: "/workspace/screenshots/bounds-horizontal.png" });

await page.evaluate(() => window.__controlsTest.setKeys(["KeyD"]));
await page.waitForTimeout(1600);
const afterRight = await page.evaluate(() => window.__controlsTest.getX());
await page.evaluate(() => window.__controlsTest.setKeys([]));
console.log("horizontal after D", afterRight);

await page.evaluate(() => window.__controlsTest.setKeys(["KeyA"]));
await page.waitForTimeout(2200);
const afterLeft = await page.evaluate(() => window.__controlsTest.getX());
await page.evaluate(() => window.__controlsTest.setKeys([]));
console.log("horizontal after A", afterLeft);

await browser.close();
