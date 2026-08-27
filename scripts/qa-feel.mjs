import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);

await page.getByRole("button", { name: "Max loadout Start fully powered — extra options, bits, seekers, and beams for that genre" }).click();
await page.getByRole("button", { name: /Power Line Horizontal/ }).click();
await page.waitForTimeout(400);
await page.evaluate(() => window.__controlsTest.setKeys(["Space"]));
await page.waitForTimeout(700);
await page.screenshot({ path: "/workspace/screenshots/green-bullets.png" });
await page.evaluate(() => window.__controlsTest.setKeys(["KeyX"]));
await page.waitForTimeout(80);
await page.evaluate(() => window.__controlsTest.setKeys([]));
await page.waitForTimeout(250);
await page.screenshot({ path: "/workspace/screenshots/bomb-blast.png" });

await page.getByRole("button", { name: "Back to menu" }).click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: /Twin Stick/ }).click();
await page.waitForTimeout(500);
const start = await page.evaluate(() => ({ x: window.__controlsTest.getX(), y: window.__controlsTest.getY() }));
await page.evaluate(() => window.__controlsTest.setKeys(["ArrowRight"]));
await page.waitForTimeout(500);
const afterArrow = await page.evaluate(() => ({ x: window.__controlsTest.getX(), y: window.__controlsTest.getY() }));
await page.evaluate(() => window.__controlsTest.setKeys(["KeyD"]));
await page.waitForTimeout(900);
const afterD = await page.evaluate(() => ({ x: window.__controlsTest.getX(), y: window.__controlsTest.getY() }));
await page.evaluate(() => window.__controlsTest.setKeys([]));
await page.screenshot({ path: "/workspace/screenshots/twin-stick.png" });
console.log(JSON.stringify({ start, afterArrow, afterD }));
await browser.close();
