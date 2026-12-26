// Optional browser test. Needs Node and Playwright, which the casebook itself does not.
//   npm install playwright && npx playwright install chromium   (somewhere outside this folder)
//   node tests/browser.cjs
// It starts its own server with a throwaway progress file, so your progress is never touched.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");

const PORT = 8390, URL_ = `http://localhost:${PORT}`;
const root = path.join(__dirname, "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "casebook-"));
const progress = path.join(dir, "progress.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

async function open(context, url) {
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(`${url}: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`${url}: ${e.message}`));
  await page.goto(URL_ + url);
  await page.waitForSelector("h1");
  return page;
}
const saved = () => JSON.parse(fs.readFileSync(progress, "utf8"));

const tests = {
  async "every page opens, fits the screen, and links only to pages that exist"(browser, lib) {
    const urls = ["/", "/cases", "/themes", "/labs", "/quiz", "/notebook", ...lib.cases.map((c) => `/cases/${c.slug}`),
      ...lib.themes.map((t) => `/themes/${t.slug}`), ...lib.labs.map((l) => `/labs/${l.case}`)];
    const links = new Set();
    await Promise.all([1360, 390].map(async (width) => {
      const context = await browser.newContext({ viewport: { width, height: 850 } });
      for (const url of urls) {
        const page = await open(context, url);
        const h1 = await page.textContent("h1");
        assert.ok(h1 && h1 !== "Page not found", url);
        if (width === 1360 && /^\/(cases|labs)\/./.test(url)) {
          await page.waitForFunction(() => [...document.querySelectorAll(".diagram-canvas")].every((d) => d.querySelector("svg")), null, { timeout: 15000 });
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 0, `${url} is ${overflow}px too wide at ${width}px`);
        for (const href of await page.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href")))) links.add(href);
        for (const id of await page.$$eval("a[href^='#']", (as) => as.map((a) => a.getAttribute("href").slice(1)))) {
          assert.ok(await page.evaluate((i) => Boolean(document.getElementById(i)), id), `${url}#${id}`);
        }
        await page.close();
      }
      await context.close();
    }));
    const known = new Set(urls);
    for (const href of links) {
      const { pathname } = new URL(href, URL_);
      assert.ok(known.has(pathname) || pathname === "/anki/casebook.tsv", `dead link: ${href}`);
    }
    return `${urls.length} pages at two widths, ${links.size} internal links`;
  },

  async "status, notes and checks survive a new browser session"(browser) {
    const slug = "stripe-api-versioning";
    let context = await browser.newContext();
    let page = await open(context, `/cases/${slug}`);
    await page.click("text=Start reading");
    await page.waitForFunction(() => document.querySelector("#status").value === "reading");
    await page.click("role=tab[name='My notes']");
    await page.fill(`#${slug}-notes`, "Keys are kept for 24 hours <b>&");
    await page.fill(`#${slug}-questions`, "What about v2?");
    await page.fill("#last-studied", "2026-01-15");
    await page.locator(".checklist input").first().check();
    await page.waitForFunction(() => document.querySelectorAll(".checklist input:checked").length === 1);
    await sleep(1000);
    await context.close();

    context = await browser.newContext();
    page = await open(context, `/cases/${slug}`);
    assert.equal(await page.inputValue("#status"), "reading");
    assert.equal(await page.locator(".checklist input").first().isChecked(), true);
    await page.click("role=tab[name='My notes']");
    assert.equal(await page.inputValue(`#${slug}-notes`), "Keys are kept for 24 hours <b>&");
    await page.click("nav >> text=Notebook");
    await page.waitForSelector("text=What about v2?");
    await page.click("nav >> text=Dashboard");
    await page.waitForSelector("text=Continue reading");
    assert.equal(saved().cases[slug].status, "reading");
    await context.close();
  },

  async "a note is saved even if you leave at once"(browser) {
    const context = await browser.newContext();
    const page = await open(context, "/cases/figma-postgres-sharding");
    await page.click("role=tab[name='My notes']");
    await page.type("#figma-postgres-sharding-takeaways", "Logic first, data second");
    await page.click("nav >> text=Themes");
    await page.waitForSelector("h1:has-text('Themes')");
    await sleep(300);
    assert.equal(saved().cases["figma-postgres-sharding"].takeaways, "Logic first, data second");
    await context.close();
  },

  async "search and filters work, and the address keeps them"(browser) {
    const context = await browser.newContext();
    const page = await open(context, "/");
    await page.keyboard.press("/");
    await page.keyboard.type("tombstones");
    await page.keyboard.press("Enter");
    await page.waitForSelector("text=1 case study");
    await page.waitForSelector(".matches");
    await page.click("text=Clear all filters");
    await page.waitForSelector("text=14 case studies");
    await page.selectOption("label:has-text('Topic') select", "databases");
    await page.selectOption("label:has-text('Difficulty') select", "advanced");
    await page.waitForSelector("text=2 case studies");
    await page.reload();
    await page.waitForSelector("text=2 case studies");
    await page.click(".case-card h2 a");
    await page.waitForSelector(".case-lead");
    await page.goBack();
    await page.waitForSelector("text=2 case studies");
    for (const label of ["Theme", "Technology", "Company", "Year", "Kind", "Status"]) {
      await page.click("text=Clear all filters");
      const select = page.locator(`label:has-text('${label}') select`).first();
      await select.selectOption({ index: 1 });
      await page.waitForFunction(() => /active|filters/.test(document.querySelector(".result-count").textContent));
    }
    await context.close();
  },

  async "a knowledge check hides answers, grades them, and collects what you missed"(browser, lib) {
    const context = await browser.newContext();
    const page = await open(context, "/quiz?case=latency-numbers");
    for (let i = 0; i < 5; i++) {
      await page.waitForSelector(`text=Question ${i + 1} of 5`);
      assert.equal(await page.locator(".why, .points").count(), 0);
      if (i < 3) {
        const right = { 0: "Reading 1 MB sequentially from an old spinning disk", 1: "The new region has slower CPUs", 2: "Batch the calls, or run them in parallel" }[i];
        await page.click(`.option:has-text("${right}")`);
        await page.click("text=Check my answer");
        await page.waitForSelector(".why");
        assert.equal(await page.locator(".after-answer .verdict").textContent(), i === 1 ? "Not quite. Compare the reasons above." : "Correct");
        await page.click(".after-answer button");
      } else {
        if (i === 3) { await page.fill("#answer", "No. One round trip is 150 ms, a TLS handshake needs several, so use a CDN edge in Europe. Physics."); await page.click("text=Check my answer"); }
        else await page.click("text=I don’t know");
        await page.waitForSelector(".points");
        if (i === 3) assert.ok(await page.locator(".points input:checked").count() >= 4);
        await page.click(".after-open .button.primary");
      }
    }
    await page.waitForSelector("h1:has-text('Finished')");
    assert.match(await page.textContent(".summary"), /Missed/);
    const quiz = saved().quiz;
    assert.deepEqual([quiz["lat-1"].result, quiz["lat-2"].result, quiz["lat-5"].result], ["correct", "missed", "missed"]);
    await page.click("text=Choose another check");
    await page.click("a:has-text('Questions to revise')");
    await page.waitForSelector("text=/Question 1 of [1-9]/");
    await context.close();
  },

  async "a completed lab counts, and the case shows it"(browser, lib) {
    const slug = lib.labs[0].case;
    const context = await browser.newContext();
    const page = await open(context, `/labs/${slug}`);
    await page.click("text=Mark as completed");
    await page.waitForSelector("text=Mark as pending again");
    await page.click("a:has-text('the case study')");
    await page.waitForSelector("#status");
    assert.equal(await page.inputValue("#status"), "lab-completed");
    await page.click("nav >> text=Dashboard");
    await page.waitForSelector("text=1 of 1");
    const options = async (s) => { await page.goto(`${URL_}/cases/${s}`); await page.waitForSelector("#status"); return page.locator("#status option").count(); };
    assert.deepEqual([await options(slug), await options("figma-postgres-sharding")], [6, 4]);
    await context.close();
  },

  async "the theme choice is remembered and diagrams can be enlarged"(browser) {
    const context = await browser.newContext({ colorScheme: "light" });
    let page = await open(context, "/cases/fastly-2021-customer-config");
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const light = await background();
    await page.click("text=Dark theme");
    assert.notEqual(await background(), light);
    await page.reload();
    await page.waitForSelector(".diagram svg");
    assert.notEqual(await background(), light);
    await page.click("text=Enlarge");
    await page.waitForSelector("dialog[open] svg");
    await page.keyboard.press("Escape");
    await page.waitForSelector("dialog", { state: "detached" });
    await context.close();
  },

  async "a wrong address is explained"(browser) {
    const context = await browser.newContext();
    for (const url of ["/nope", "/cases/nope", "/themes/nope", "/labs/nope"]) {
      const page = await open(context, url);
      assert.equal(await page.textContent("h1"), "Page not found");
    }
    await context.close();
  },
};

(async () => {
  const server = spawn("python3", ["tools/casebook.py", "serve", String(PORT)], { cwd: root, env: { ...process.env, CASEBOOK_PROGRESS: progress } });
  const browser = await chromium.launch();
  let failed = 0;
  try {
    let lib;
    for (let i = 0; !lib && i < 50; i++) { await sleep(100); lib = await fetch(`${URL_}/api/library`).then((r) => r.json(), () => null); }
    assert.ok(lib?.cases, lib?.error || "the server did not start");
    // The tests use different cases, so they can run at the same time.
    await Promise.all(Object.entries(tests).map(async ([name, run]) => {
      const started = Date.now();
      try { const note = await run(browser, lib); console.log(`ok    ${name}${note ? ` (${note})` : ""} ${Date.now() - started} ms`); }
      catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split("\n").slice(0, 6).join("\n      ")}`); }
    }));
    for (const e of new Set(errors)) { failed++; console.log(`FAIL  browser error: ${e}`); }
  } finally {
    await browser.close();
    server.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
})();
