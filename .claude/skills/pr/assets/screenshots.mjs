// Full-page desktop + mobile screenshots, and pixel diffs between two sets of them.
// Run from the repo root. Dependencies live in tmp/playwright (gitignored):
//   npm install --prefix tmp/playwright playwright pixelmatch pngjs
//   npx --prefix tmp/playwright playwright install chromium
//
//   node .claude/skills/pr/assets/screenshots.mjs shoot <base-url> <out-dir> <path>...
//   node .claude/skills/pr/assets/screenshots.mjs compare <dir-a> <dir-b> <diff-dir>
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(path.resolve("tmp/playwright/package.json"));
const [command, ...args] = process.argv.slice(2);
const VIEWPORTS = { desktop: { width: 1280, height: 900 }, mobile: { width: 390, height: 844 } };

// "/" -> "home", "/about.html" -> "about", "/wedding/" -> "wedding"
const slug = (p) => p.replace(/\.html$/, "").replace(/^\/|\/$/g, "").replace(/[^\w-]+/g, "_") || "home";

async function shoot(base, out, paths) {
  const { chromium } = require("playwright");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  let failed = false;
  for (const [viewportName, viewport] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
    for (const p of paths) {
      const response = await page.goto(base + p, { waitUntil: "networkidle", timeout: 60000 });
      // Scroll the page through so lazy-loaded images are in the full-page shot
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 50));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      // The navbar controller hides and reshows the navbar on scroll, polling every 250ms
      await page.waitForTimeout(600);
      const file = path.join(out, `${slug(p)}-${viewportName}.png`);
      await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
      const status = response?.status();
      if (status >= 400 && !p.startsWith("/404")) failed = true;
      console.log(`${status} ${file}`);
    }
    for (const e of new Set(errors)) console.log(`JS ERROR ${e}`);
    await context.close();
  }
  await browser.close();
  if (failed) process.exitCode = 1;
}

function compare(a, b, diffDir) {
  const { PNG } = require("pngjs");
  const pixelmatch = require("pixelmatch").default ?? require("pixelmatch");
  fs.mkdirSync(diffDir, { recursive: true });
  for (const f of fs.readdirSync(a).filter((f) => f.endsWith(".png")).sort()) {
    if (!fs.existsSync(path.join(b, f))) { console.log(`only in ${a}: ${f}`); continue; }
    const ia = PNG.sync.read(fs.readFileSync(path.join(a, f)));
    const ib = PNG.sync.read(fs.readFileSync(path.join(b, f)));
    if (ia.width !== ib.width || ia.height !== ib.height) {
      console.log(`size  ${f}: ${ia.width}x${ia.height} vs ${ib.width}x${ib.height}`);
      continue;
    }
    const diff = new PNG({ width: ia.width, height: ia.height });
    const n = pixelmatch(ia.data, ib.data, diff.data, ia.width, ia.height, { threshold: 0.1 });
    if (n) fs.writeFileSync(path.join(diffDir, f), PNG.sync.write(diff));
    console.log(`${n ? "diff " : "same "} ${f}: ${n}px`);
  }
}

if (command === "shoot" && args.length >= 3) await shoot(args[0].replace(/\/$/, ""), args[1], args.slice(2));
else if (command === "compare" && args.length === 3) compare(...args);
else {
  console.error("usage: screenshots.mjs shoot <base-url> <out-dir> <path>... | compare <dir-a> <dir-b> <diff-dir>");
  process.exitCode = 2;
}
