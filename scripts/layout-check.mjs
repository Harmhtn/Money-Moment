import puppeteer from "puppeteer-core";
import { existsSync } from "node:fs";

const chrome = [
  process.env.CHROME_PATH,
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path));

if (!chrome) {
  console.log("Layoutcheck overgeslagen: geen Chrome gevonden.");
  process.exit(0);
}

const base = process.env.LAYOUT_BASE_URL ?? "http://127.0.0.1:43123";
const widths = [320, 375, 390];
const paths = ["/", "/maand", "/budget", "/spaarpot", "/instellingen"];

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
const failures = [];

try {
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 20000 });
  const demo = await page.$("[data-testid='demo-harm']");
  if (demo) {
    await demo.click();
    await page.waitForSelector("[data-testid='save-expense']", { timeout: 15000 });
  }

  for (const width of widths) {
    await page.setViewport({ width, height: 844, isMobile: true, hasTouch: true });
    for (const path of paths) {
      await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForFunction(() => document.body.innerText.length > 20, { timeout: 15000 });
      const offenders = await page.evaluate(() => {
        const viewWidth = window.innerWidth;
        const bad = [];
        const insideScroll = (el) => {
          let node = el.parentElement;
          while (node) {
            const overflow = getComputedStyle(node).overflowX;
            if (overflow === "auto" || overflow === "scroll") return true;
            node = node.parentElement;
          }
          return false;
        };
        for (const el of document.body.querySelectorAll("*")) {
          const box = el.getBoundingClientRect();
          if (box.width < 2 || box.height < 2) continue;
          if (insideScroll(el)) continue;
          if (box.right > viewWidth + 1 || box.left < -1) {
            bad.push({
              text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60),
              right: Math.round(box.right),
              left: Math.round(box.left),
              width: Math.round(box.width),
            });
          }
        }
        return bad.slice(0, 8);
      });
      if (offenders.length > 0) {
        failures.push({ width, path, offenders });
      } else {
        console.log(`ok ${width}px ${path}`);
      }
    }
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
console.log("Layout blijft binnen het scherm.");
