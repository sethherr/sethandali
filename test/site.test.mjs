// Builds the site, checks the output, then loads it in a browser.
// Run with `npm test` (Chromium for Playwright: `npx playwright install chromium`)
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const SITE = path.resolve("tmp/test-site");

// Every URL the site has had; links to them are out in the world
const PAGES = [
  "/", "/about.html", "/categories.html", "/contact.html", "/privacy-policy.html", "/404.html",
  "/get-to-know-each-other/", "/engagement-ceremony/", "/wedding/", "/honeymoon/",
  "/cedar-higgins-joins-the-family/", "/happy-valentines/", "/valentines-2025/", "/valentines-2026/", "/beatrix-joins-the-family/",
  "/feed.xml", "/sitemap.xml", "/robots.txt",
];

const fileFor = (url) => path.join(SITE, decodeURIComponent(url).replace(/\/$/, "/index.html"));
const read = (url) => fs.readFileSync(fileFor(url), "utf8");

before(() => {
  execFileSync("hugo", ["--minify", "--cleanDestinationDir", "--destination", SITE], { stdio: "pipe" });
});

describe("build", () => {
  test("every page is where it has always been", () => {
    for (const url of PAGES) assert.ok(fs.existsSync(fileFor(url)), `${url} is missing`);
  });

  test("internal links and images point at files that exist, including card backgrounds", () => {
    const htmlFiles = fs.globSync("**/*.html", { cwd: SITE });
    for (const file of htmlFiles) {
      const html = fs.readFileSync(path.join(SITE, file), "utf8");
      const urls = [
        ...html.matchAll(/(?:href|src)="?(\/[^"\s>#?]*)/g),
        ...html.matchAll(/url\(['"]?(\/[^)"'#?]+)/g),
      ].map((m) => m[1]);
      for (const url of urls) {
        if (url.startsWith("//")) continue;
        const target = url.endsWith("/") || !path.extname(url) ? fileFor(url.replace(/\/?$/, "/")) : fileFor(url);
        assert.ok(fs.existsSync(target), `${file} links to ${url}, which doesn't exist`);
      }
    }
  });

  test("category links point at a heading on the categories page", () => {
    const ids = [...read("/categories.html").matchAll(/id="?([\w-]+)/g)].map((m) => m[1]);
    for (const url of PAGES.filter((u) => u.endsWith("/"))) {
      for (const [, anchor] of read(url).matchAll(/\/categories\.html#([\w-]+)/g)) {
        assert.ok(ids.includes(anchor), `${url} links to #${anchor}, which isn't on /categories.html`);
      }
    }
  });

  test("the home page lists every post, newest first", () => {
    const posts = [...read("/").matchAll(/<h2[^>]*>\s*<a[^>]*href="?([^"\s>]+)/g)].map((m) => m[1]);
    assert.deepEqual(posts, [
      "/beatrix-joins-the-family/", "/valentines-2026/", "/valentines-2025/", "/happy-valentines/", "/cedar-higgins-joins-the-family/", "/honeymoon/",
      "/wedding/", "/engagement-ceremony/", "/get-to-know-each-other/",
    ]);
  });

  test("excerpts are each post's first paragraph", () => {
    const home = read("/");
    assert.match(home, /We got married on April 30th, 2022 in Fort Bragg, CA\.\s*</);
    assert.match(home, /You bring a smile to our hearts\s*</);
    assert.match(read("/wedding/"), /<meta name="?description"? content="We got married on April 30th, 2022 in Fort Bragg, CA\."/);
  });
});

describe("in a browser", () => {
  let server, browser, base;

  before(async () => {
    server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://localhost").pathname;
      let file = fileFor(url);
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
      const found = fs.existsSync(file);
      const type = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" }[path.extname(file)];
      res.writeHead(found ? 200 : 404, type ? { "Content-Type": type } : {});
      res.end(found ? fs.readFileSync(file) : "");
    });
    await new Promise((resolve) => server.listen(0, resolve));
    base = `http://localhost:${server.address().port}`;
    browser = await chromium.launch();
  });

  const newPage = async (options) => {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(5000);
    return page;
  };

  after(async () => {
    await browser?.close();
    server?.close();
  });

  test("pages load styled, with no JavaScript errors", async () => {
    const page = await newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const url of PAGES.filter((u) => !/\.(xml|txt)$/.test(u))) {
      await page.goto(base + url);
      const nav = await page.locator("nav").evaluate((el) => getComputedStyle(el).position);
      assert.equal(nav, "fixed", `${url} isn't styled`);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("the menu opens and closes on a phone", async () => {
    const page = await newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base + "/wedding/");
    const about = page.getByRole("link", { name: "About" });
    const toggle = page.getByRole("button", { name: "Toggle navigation" });

    await assert.rejects(about.waitFor({ state: "visible", timeout: 200 }));
    await toggle.click();
    await about.waitFor({ state: "visible" });
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    await about.waitFor({ state: "hidden" });
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    await page.close();
  });

  test("the navbar hides while scrolling down and comes back scrolling up", async () => {
    const page = await newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(base + "/cedar-higgins-joins-the-family/");

    await page.mouse.wheel(0, 800);
    await page.waitForFunction(() => document.querySelector("nav").getBoundingClientRect().top < 0);
    await page.mouse.wheel(0, -300);
    await page.waitForFunction(() => document.querySelector("nav").getBoundingClientRect().top === 0);
    await page.close();
  });

  test("a category link scrolls to that category", async () => {
    const page = await newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(base + "/categories.html#family");
    await page.waitForFunction(() => Math.abs(document.getElementById("family").getBoundingClientRect().top) < 2);
    await page.close();
  });
});
