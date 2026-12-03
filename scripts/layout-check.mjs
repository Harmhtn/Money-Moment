import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

function commandPath(command) {
  try {
    return execSync(`command -v ${command}`, { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

const chrome = [
  process.env.CHROME_PATH,
  commandPath("google-chrome"),
  commandPath("google-chrome-stable"),
  commandPath("chromium"),
  commandPath("chromium-browser"),
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path));

if (!chrome) {
  if (process.env.CI) {
    console.error("Chrome ontbreekt. De layouttest mag in CI niet worden overgeslagen.");
    process.exit(1);
  }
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
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.waitForFunction(
    () => document.querySelector("[data-testid='demo-harm']") || document.querySelector("[data-testid='save-expense']"),
    { timeout: 20000 },
  );
  const demo = await page.$("[data-testid='demo-harm']");
  if (demo) {
    await demo.click();
    await page.waitForSelector("[data-testid='save-expense']", { timeout: 15000 });
  }

  const blocked = await page.$eval("[data-testid='save-expense']", (button) => button.disabled);
  if (!blocked) failures.push({ path: "/", check: "opslaan zonder categorie moet uit staan" });
  await page.click("[data-testid='amount']");
  await page.type("[data-testid='amount']", "12,50");
  const stillBlocked = await page.$eval("[data-testid='save-expense']", (button) => button.disabled);
  if (!stillBlocked) failures.push({ path: "/", check: "bedrag zonder categorie mag niet opgeslagen worden" });
  await page.type("[data-testid='note']", "Weekboodschappen");
  await page.click("[data-testid='category-boodschappen']");
  await page.click("[data-testid='save-expense']");
  await page.waitForFunction(() => document.body.innerText.includes("Weekboodschappen") && document.body.innerText.includes("12,50"), {
    timeout: 15000,
  });
  console.log("ok boeking met notitie");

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
        if (document.documentElement.scrollWidth > viewWidth + 1) {
          bad.push({
            text: "pagina breder dan het scherm",
            right: document.documentElement.scrollWidth,
            left: 0,
            width: document.documentElement.scrollWidth,
          });
        }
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
            continue;
          }
          if (el === document.body || el === document.documentElement) continue;
          const style = getComputedStyle(el);
          const clips = style.overflowX === "hidden" || style.overflowX === "clip";
          if (clips && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 4) {
            bad.push({
              text: `afgekapt: ${(el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60)}`,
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
