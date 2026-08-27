import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.screenshot({ path: "/workspace/screenshots/boot-panel.png" });
const text = await page.locator(".boot-log").innerText().catch(() => "NO LOG");
console.log(text.slice(0, 600));
await page.waitForTimeout(4000);
const hangar = await page.getByText("Graybox museum").count();
console.log("hangar", hangar);
await page.screenshot({ path: "/workspace/screenshots/boot-done.png" });
await browser.close();
