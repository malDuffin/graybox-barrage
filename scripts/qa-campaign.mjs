import { chromium } from "playwright";

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONERR", m.text());
});
await page.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await page.waitForTimeout(900);
await page.screenshot({ path: "/workspace/screenshots/hangar-campaign.png" });
const texts = await page.locator("button").evaluateAll((els) =>
  els.map((e) => (e.textContent || "").replace(/\s+/g, " ").trim()).filter(Boolean),
);
console.log("has easy", texts.some((t) => t.includes("Easy")));
console.log("has expert", texts.some((t) => t.includes("Expert")));
console.log("has homing", texts.some((t) => t.includes("Homing Swarm")));
console.log("has max", texts.some((t) => t.includes("Max loadout")));
console.log("chips", await page.locator("button:text-is('1')").count());
await page.getByRole("button", { name: /^Expert/ }).click();
await page.waitForTimeout(200);
await page.screenshot({ path: "/workspace/screenshots/hangar-expert.png" });
await page.getByRole("button", { name: /^Easy/ }).click();
await page.getByRole("button", { name: /Homing Swarm/ }).click();
await page.waitForTimeout(1400);
await page.screenshot({ path: "/workspace/screenshots/stage-play.png" });
const hud = await page.locator("text=Warm Guns").count();
console.log("stage name", hud);
await page.keyboard.down("KeyZ");
await page.waitForTimeout(2500);
await page.screenshot({ path: "/workspace/screenshots/stage-fire.png" });
await page.keyboard.up("KeyZ");
const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mob.goto("http://127.0.0.1:8080/", { waitUntil: "networkidle" });
await mob.waitForTimeout(800);
await mob.screenshot({ path: "/workspace/screenshots/hangar-mobile-campaign.png" });
console.log("mobile easy", await mob.getByText("Easy").count());
await browser.close();
