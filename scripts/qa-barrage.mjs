import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });

async function shot(page, name) {
  await page.screenshot({ path: `/workspace/screenshots/${name}`, fullPage: false });
}

// desktop play
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => { if (m.type() === "error") console.log("CONERR", m.text()); });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const power = page.getByRole("button", { name: /Power Line/i }).first();
await power.click();
await page.waitForTimeout(600);
await shot(page, "playing-desktop.png");
const hud = await page.locator("text=POWER LINE").count();
console.log("hudPowerLine", hud);

const x0 = await page.evaluate(() => window.__controlsTest?.getX());
await page.evaluate(() => window.__controlsTest?.setKeys(["KeyA"]));
await page.waitForTimeout(400);
const xA = await page.evaluate(() => window.__controlsTest?.getX());
await page.evaluate(() => window.__controlsTest?.setKeys(["KeyD"]));
await page.waitForTimeout(400);
const xD = await page.evaluate(() => window.__controlsTest?.getX());
await page.evaluate(() => window.__controlsTest?.setKeys([]));
console.log(JSON.stringify({ x0, xA, xD, aLeft: xA < x0, dRight: xD > xA }));

// mobile
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
mobile.on("pageerror", (e) => console.log("MOBILE_ERR", e.message));
await mobile.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await mobile.waitForTimeout(700);
const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
console.log("mobileOverflow", overflow);
await shot(mobile, "menu-mobile.png");
await mobile.getByRole("button", { name: /Danmaku/i }).click();
await mobile.waitForTimeout(700);
await shot(mobile, "playing-mobile.png");

await browser.close();
