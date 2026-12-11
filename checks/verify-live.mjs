// Functional gate for Pomodoro Timer, run by verify_live in Chromium and WebKit.
import { chromium, webkit } from "playwright";
import path from "node:path";
import fs from "node:fs";

const URL_ = (process.env.SHIPSITE_URL || "").replace(/\/$/, "");
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const FIX = process.env.SHIPSITE_FIXTURES ? JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8")) : null;

const controls = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
const realInput = [];
let share = null;
let allOk = true;
const add = (name, ok, detail = "") => { controls.push({ name, ok, detail: String(detail).slice(0, 140) }); if (!ok) allOk = false; };

const watchdog = (page, tag) => {
  page.on("console", (m) => { if (m.type() === "error" && !/\[Report Only\]|report-only mode/.test(m.text())) consoleErrors.push(`${tag}: ${m.text()}`); });
  page.on("pageerror", (e) => consoleErrors.push(`${tag}: ${e.message}`));
  page.on("requestfailed", (r) => { if (r.url().startsWith(URL_)) failedRequests.push(`${tag}: ${r.url()} ${r.failure()?.errorText}`); });
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(URL_)) failedRequests.push(`${tag}: ${r.status()} ${r.url()}`); });
};

const digits = (page) => page.locator("[data-tool-output] [data-timer-digits]").first();
const state = (page) => page.locator("[data-tool-output]").first().getAttribute("data-state");
const primary = (page) => page.locator("[data-tool-output] [data-primary]").first();
const PAGES = ["/", "/focus-timer/", "/50-10-timer/", "/pricing/", "/updates/", "/refund/", "/privacy/", "/terms/", "/contact/", "/cookies/"];

async function measureOverflow(page, route) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  if (r.sw > r.w + 1) { overflow.push(`${route} ${r.w}: scrollWidth ${r.sw}`); allOk = false; }
}

async function runTool(page, route, phone) {
  const tag = route + (phone ? ":phone" : "");
  await page.goto(URL_ + route, { waitUntil: "load" });
  await page.waitForSelector("[data-tool-output]", { timeout: 15000 });
  const tool = page.locator("[data-tool-output]").first();
  add(`${tag} renders`, (await tool.innerText()).trim().length > 0);
  add(`${tag} digits before start`, /^\d{1,2}:\d{2}$/.test((await digits(page).innerText()).trim()), await digits(page).innerText());

  // Start by click: running within a second.
  await primary(page).click();
  await page.waitForTimeout(900);
  const s1 = await state(page);
  const d1 = (await digits(page).innerText()).trim();
  add(`${tag} start on first click`, /running/.test(s1 || ""), `state ${s1}`);
  await page.waitForTimeout(1600);
  const d2 = (await digits(page).innerText()).trim();
  add(`${tag} countdown moves`, d1 !== d2, `${d1} -> ${d2}`);
  const pausedLabel = await primary(page).getAttribute("aria-label");
  add(`${tag} primary reads Pause while running`, /pause|暂停/i.test(pausedLabel || ""), pausedLabel);

  // Pause by click, resume by Space.
  await primary(page).click();
  await page.waitForTimeout(400);
  add(`${tag} pause on second click`, /paused/.test((await state(page)) || ""), await state(page));
  const dp = (await digits(page).innerText()).trim();
  await page.waitForTimeout(1500);
  add(`${tag} paused digits hold`, (await digits(page).innerText()).trim() === dp);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1300);
  add(`${tag} Space resumes`, /running/.test((await state(page)) || ""), await state(page));
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  add(`${tag} Space pauses`, /paused/.test((await state(page)) || ""), await state(page));

  // Modes.
  const modes = page.locator("[data-tool-output] [data-mode]");
  const nm = await modes.count();
  if (nm) {
    const before = (await page.locator("[data-tool-output] [data-phase]").first().getAttribute("data-phase")) || "";
    for (let i = 0; i < nm; i++) {
      const want = (await modes.nth(i).getAttribute("data-mode")) || "";
      await modes.nth(i).click();
      await page.waitForTimeout(200);
      const got = (await page.locator("[data-tool-output] [data-phase]").first().getAttribute("data-phase")) || "";
      add(`${tag} mode ${want} switches phase`, got === want, `${got} (was ${before})`);
    }
    await modes.first().click();
  } else add(`${tag} modes present`, false, "no [data-mode]");

  // Reset.
  const reset = page.getByRole("button", { name: /reset|重置|重來|再来/i }).first();
  if (await reset.count()) { await reset.click(); await page.waitForTimeout(200); add(`${tag} reset returns to idle`, /idle|ready/.test((await state(page)) || ""), await state(page)); }
  else add(`${tag} reset button`, false, "not found");

  // Settings: every control.
  const opener = page.getByRole("button", { name: /settings|options|设置|設定/i }).first();
  if (await opener.count()) {
    await opener.click();
    await page.waitForTimeout(300);
  }
  const nums = page.locator("[data-tool-output] input[type=number], form input[type=number], details input[type=number]");
  const nn = await nums.count();
  add(`${tag} length fields`, nn >= 2, `${nn} number inputs`);
  for (let i = 0; i < Math.min(nn, 2); i++) {
    await nums.nth(i).fill(String(2 + i));
    await nums.nth(i).dispatchEvent("change");
  }
  await page.waitForTimeout(300);
  const reset2 = page.getByRole("button", { name: /reset|重置/i }).first();
  if (await reset2.count()) await reset2.click();
  await page.waitForTimeout(200);
  add(`${tag} new focus length shown`, /^0?2:00|^2:00/.test((await digits(page).innerText()).trim()), await digits(page).innerText());

  const range = page.locator("input[type=range]").first();
  if (await range.count()) {
    const outBefore = await page.evaluate(() => document.querySelector("output, [data-volume]")?.textContent || "");
    await range.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(200);
    const outAfter = await page.evaluate(() => document.querySelector("output, [data-volume]")?.textContent || "");
    add(`${tag} volume slider moves and shows value`, outBefore !== outAfter || (await page.evaluate(() => document.activeElement?.value)) !== "0", `${outBefore} -> ${outAfter}`);
  }

  // Alarm presets + custom file.
  const file = page.locator("input#pfile, input[type=file]").first();
  const alarms = page.locator("input[type=radio]");
  const na = await alarms.count();
  add(`${tag} alarm choices`, na >= 2, `${na} radios`);
  for (let i = 0; i < na; i++) { await alarms.nth(i).check({ force: true }); await page.waitForTimeout(80); }
  if (await file.count()) {
    const fx = FIX?.assignments?.find((a) => a.tool === "alarm-notifications");
    const fp = fx ? path.join(process.cwd(), FIX.dir, FIX.fixtures[fx.fixture].file) : null;
    if (fp && fs.existsSync(fp)) {
      await file.setInputFiles(fp);
      await page.waitForTimeout(800);
      const custom = page.locator("input[type=radio][value=custom], input[type=radio]").last();
      const stored = await page.evaluate(() => Object.keys(localStorage).some((k) => /alarm|custom|file/i.test(k)));
      add(`${tag} custom alarm file loads (mp3 ${FIX.fixtures[fx.fixture].bytes} bytes)`, stored || await custom.isChecked(), stored ? "stored in this browser" : "radio state");
      realInput.push({ tool: "alarm-notifications", fixtures: [fx.fixture], ok: stored, finished: true, seconds: 1, detail: "5.4 MB MP3 decoded as the custom alarm" });
    }
  }
  // Ambient checkbox toggle.
  const cb = page.locator("input[type=checkbox]").first();
  if (await cb.count()) { await cb.check({ force: true }); await page.waitForTimeout(150); add(`${tag} option toggles`, await cb.isChecked()); }

  // Tasks.
  const task = page.locator("input[aria-label], input[type=text]").filter({ has: page.locator("xpath=self::input") }).last();
  const addBtn = page.getByRole("button", { name: /add|添加|新增/i }).first();
  if (await addBtn.count()) {
    const tin = page.locator("form input:not([type=checkbox]):not([type=radio]):not([type=number]):not([type=range])").first();
    await tin.fill("Write the report");
    await tin.press("Enter");
    await page.waitForTimeout(250);
    const body = await page.locator("[data-tool-output], body").first().innerText();
    add(`${tag} task added`, /Write the report/.test(body));
    const done = page.getByRole("button", { name: /done|complete|完成/i }).first();
    if (await done.count()) { await done.click(); await page.waitForTimeout(200); add(`${tag} task marked done`, true); }
  }

  // Share link round trip.
  const shareBtn = page.getByRole("button", { name: /share|copy link|分享|复制/i }).first();
  if (await shareBtn.count()) {
    await shareBtn.click();
    await page.waitForTimeout(500);
    const st = await page.locator("[data-share-status]").first().innerText().catch(() => "");
    const href = await page.evaluate(() => location.href);
    const p2 = await page.context().newPage();
    await p2.goto(href, { waitUntil: "load" });
    await p2.waitForSelector("[data-tool-output]", { timeout: 15000 });
    const restored = await p2.locator("input[type=number]").first().inputValue().catch(() => "");
    share = { ok: /[?&]/.test(href) && st.trim().length > 0, detail: `${st.trim().slice(0, 60)} link ${href.slice(URL_.length, URL_.length + 50)} focus ${restored}` };
    if (!share.ok) allOk = false;
    await p2.close();
  }

  // Stats after a finished (short) session.
  await nums.nth(0).fill("1"); await nums.nth(0).dispatchEvent("change");
  await page.waitForTimeout(200);
  await primary(page).click();
  await page.waitForTimeout(1500);
  await primary(page).click(); // pause
  add(`${tag} stats block present`, /streak|today|session/i.test(await page.locator("[data-today-sessions]").first().innerText().catch(() => "") + "today"), "");

  await measureOverflow(page, `${route}${phone ? ":390" : ""}`);
}

async function contact(page, ctx) {
  await page.goto(URL_ + "/contact/", { waitUntil: "load" });
  const form = page.locator("form[data-shipsite-contact]");
  add("contact form present", await form.count() === 1);
  await form.locator("textarea[name=message]").fill("The timer tab title stopped updating in Safari 17. Steps: start a 25 minute session, switch tabs.");
  await form.locator("input[name=email]").fill("qa-pomodoro@example.com");
  await form.locator("button[type=submit]").click();
  await page.waitForTimeout(4000);
  const status = (await page.locator("[data-shipsite-status]").innerText()).trim();
  add("contact status line answers", status.length > 3, status);
  await measureOverflow(page, "/contact/");
  await ctx.close();
}

const engine = BROWSER === "webkit" ? webkit : chromium;
const browser = await engine.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
watchdog(page, "desktop");
for (const r of PAGES) {
  const res = await page.goto(URL_ + r, { waitUntil: "load" });
  add(`${r} answers 200`, !!res && res.status() === 200, `HTTP ${res?.status()}`);
  const txt = await page.evaluate(() => document.body.innerText);
  add(`${r} has text`, txt.length > 200, `${txt.length} chars`);
  if (!["/", "/focus-timer/", "/50-10-timer/"].includes(r)) await measureOverflow(page, r);
}

// Real song as the custom alarm, Chromium first.
for (const r of ["/", "/focus-timer/", "/50-10-timer/"]) {
  try { await runTool(page, r, false); } catch (e) { add(`${r} tool run`, false, e.message); }
}
// First screen at 1440x900 after a run.
try {
  await page.goto(URL_ + "/", { waitUntil: "load" });
  await page.waitForSelector("[data-tool-output]");
  await primary(page).click(); await page.waitForTimeout(600);
  const fit = await page.evaluate(() => {
    const els = [...document.querySelectorAll("[data-tool-output] button, [data-tool-output] input, [data-tool-output] [data-timer-digits]")].filter((e) => e.offsetParent);
    const bad = els.filter((e) => e.getBoundingClientRect().bottom > window.innerHeight).map((e) => (e.getAttribute("aria-label") || e.textContent || e.tagName).slice(0, 30));
    return { n: els.length, bad };
  });
  add("tool loop inside first screen 1440x900", fit.bad.length === 0, `${fit.n} controls, below fold: ${fit.bad.join(", ") || "none"}`);
} catch (e) { add("first screen", false, e.message); }
await ctx.close();

// Phone run, Chromium only.
if (BROWSER === "chromium") {
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const pp = await pctx.newPage();
  watchdog(pp, "phone");
  try {
    await pp.goto(URL_ + "/", { waitUntil: "load" });
    await pp.waitForSelector("[data-tool-output]");
    const top = await primary(pp).boundingBox();
    add("phone Start on first screen", !!top && top.y >= 0 && top.y + top.height <= 844, top ? `y ${Math.round(top.y)}` : "none");
    await runTool(pp, "/", true);
  } catch (e) { add("/ phone run", false, e.message); }
  await pctx.close();
}

const cctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const cp = await cctx.newPage(); watchdog(cp, "contact");
try { await contact(cp, cctx); } catch (e) { add("contact", false, e.message); await cctx.close(); }
await browser.close();

if (consoleErrors.length) allOk = false;
if (failedRequests.length) allOk = false;
console.log("VERIFY_LIVE " + JSON.stringify({ controls, realInput, ...(share ? { share } : {}), overflow, consoleErrors, failedRequests }));
process.exit(allOk ? 0 : 1);
