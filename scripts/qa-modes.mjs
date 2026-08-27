import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(700);
await page.getByRole("button", { name: "Max loadout Start fully" }).click();
await page.getByRole("button", { name: /Homing Swarm/ }).click();
await page.waitForTimeout(1000);
await page.screenshot({ path: "/workspace/screenshots/homing-max.png" });
await page.keyboard.down("KeyZ");
await page.waitForTimeout(800);
await page.screenshot({ path: "/workspace/screenshots/homing-fire.png" });
await page.keyboard.up("KeyZ");
console.log("score", await page.locator(".tabular").first().textContent());
console.log("badge", await page.getByText("Max loadout").count());
await browser.close();
