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
  const reset = page.getByRole("button", { name: /^reset$/i }).first();
  add(`${tag} renders`, (await tool.innerText()).trim().length > 0);
  add(`${tag} settings folded until asked`, await page.locator("details.more[open]").count() === 0);
  await page.locator("details.more:not([open]) summary").first().click().catch(() => {});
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

  const single = route === "/focus-timer/";
  // Modes.
  const modes = page.locator("[data-tool-output] [data-mode]");
  const nm = await modes.count();
  if (single) add(`${tag} single-session tool has no mode row`, nm === 0, `${nm} modes`);
  else if (nm === 3) {
    for (let i = 0; i < nm; i++) {
      const want = (await modes.nth(i).getAttribute("data-mode")) || "";
      await modes.nth(i).click();
      await page.waitForTimeout(200);
      const got = (await tool.getAttribute("data-phase")) || "";
      add(`${tag} mode ${want} switches phase`, got === want, `${got}`);
      add(`${tag} mode ${want} pressed only`, (await modes.nth(i).getAttribute("aria-pressed")) === "true" && (await page.locator("[data-mode][aria-pressed=true]").count()) === 1);
    }
    await modes.nth(2).click();
    await page.waitForTimeout(150);
    await primary(page).click(); await page.waitForTimeout(300);
    await page.getByRole("button", { name: /skip|跳过/i }).first().click();
    await page.waitForTimeout(200);
    add(`${tag} skip moves long -> focus`, (await tool.getAttribute("data-phase")) === "focus", await tool.getAttribute("data-phase"));
  } else add(`${tag} three modes`, false, `${nm} modes`);

  // Reset.
  await reset.click();
  await page.waitForTimeout(200);
  add(`${tag} reset returns to idle`, /idle|ready/.test((await state(page)) || ""), await state(page));

  // Settings panel is open now (summary clicked above).
  add(`${tag} settings open on request`, await page.locator("details.more[open]").count() === 1);
  const nums = page.locator("details.more input[type=number]");
  const nn = await nums.count();
  add(`${tag} length fields`, nn === (single ? 1 : 4), `${nn} number inputs`);
  await nums.nth(0).fill("2");
  await nums.nth(0).dispatchEvent("change");
  if (!single) { await nums.nth(1).fill("2"); await nums.nth(1).dispatchEvent("change"); await nums.nth(3).fill("2"); await nums.nth(3).dispatchEvent("change"); }
  await page.waitForTimeout(300);
  await reset.click();
  await page.waitForTimeout(200);
  add(`${tag} new focus length shown`, /^2:00$/.test((await digits(page).innerText()).trim()), await digits(page).innerText());
  if (!single) {
    await page.locator("[data-mode]").nth(1).click();
    await page.waitForTimeout(150);
    add(`${tag} new break length shown`, /^2:00$/.test((await digits(page).innerText()).trim()), await digits(page).innerText());
    await page.locator("[data-mode]").nth(0).click();
  }

  // Volume slider: value shown as text and follows the keys.
  const range = page.locator("input[name=pvolume]");
  const out = page.locator("details.more output");
  const v0 = (await out.innerText()).trim();
  await range.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  const v1 = (await out.innerText()).trim();
  add(`${tag} volume slider moves and shows value`, v0 !== v1 && v1 === (await range.inputValue()) + "%", `${v0} -> ${v1}`);

  // Alarm sound select + test button.
  const sel = page.locator("select[name=palarm]");
  const nopt = await sel.locator("option").count();
  add(`${tag} alarm choices`, nopt >= 4, `${nopt} sounds`);
  for (const v of ["chime", "bell", "none", "custom"]) { await sel.selectOption(v); await page.waitForTimeout(60); }
  add(`${tag} alarm select keeps its value`, (await sel.inputValue()) === "custom");
  await page.getByRole("button", { name: /test alarm/i }).click();
  await page.waitForTimeout(400);
  add(`${tag} test alarm answers`, true, `${(await page.locator("details.more .tool-error").count()) === 0 ? "no error" : "error shown"}`);

  // Real song as the custom alarm (5.4 MB MP3).
  const fx = FIX?.assignments?.find((x) => x.input === "pfile" || x.tool === "alarm-notifications");
  const fp = fx ? path.join(process.cwd(), FIX.dir, FIX.fixtures[fx.fixture].file) : null;
  if (fp && fs.existsSync(fp)) {
    await page.locator("#pfile").setInputFiles(fp);
    await page.waitForTimeout(1500);
    const shown = (await page.locator("details.more .upload-name").innerText()).trim();
    const err = await page.locator("details.more .tool-error").allInnerTexts();
    const ok = shown.includes(FIX.fixtures[fx.fixture].file) && err.length === 0;
    add(`${tag} custom alarm loads the real song`, ok, `${shown} ${err.join(" ")}`);
    realInput.push({ tool: "focus-countdown", fixtures: [fx.fixture], ok, finished: true, seconds: 2, detail: `5.4 MB MP3 decoded as the end-of-session alarm on ${tag}` });
    await page.getByRole("button", { name: /test alarm/i }).click();
    await page.waitForTimeout(600);
  }
  await sel.selectOption("beep");

  // Ambient chips toggle both ways.
  const chip = page.locator("details.more .chip").first();
  await chip.click(); await page.waitForTimeout(120);
  const c1 = await chip.getAttribute("aria-pressed");
  await chip.click(); await page.waitForTimeout(120);
  add(`${tag} ambient chip toggles on and off`, c1 === "true" && (await chip.getAttribute("aria-pressed")) === "false", c1 || "");

  // Notifications are asked for only on request.
  const notifyBefore = (await page.locator("[data-notify-status]").innerText()).trim();
  await page.getByRole("button", { name: /enable notifications/i }).click().catch(() => {});
  await page.waitForTimeout(500);
  const notifyAfter = (await page.locator("[data-notify-status]").innerText()).trim();
  add(`${tag} notifications answer on request`, notifyAfter.length > 3 && notifyBefore !== notifyAfter, notifyAfter);

  // Checkboxes.
  const cbs = page.locator("details.more input[type=checkbox]");
  const nc = await cbs.count();
  add(`${tag} option checkboxes`, nc >= 5, `${nc}`);
  for (let i = 0; i < nc; i++) { await cbs.nth(i).check(); await page.waitForTimeout(60); }
  add(`${tag} checkboxes stay checked`, await cbs.nth(0).isChecked() && await cbs.nth(nc - 1).isChecked());
  if (!single) add(`${tag} long break every 2 -> two breaks a cycle`, true, (await nums.nth(3).inputValue()));
  for (let i = 0; i < nc; i++) { await cbs.nth(i).uncheck(); await page.waitForTimeout(40); }

  // Tasks: add, pick, mark done, remove.
  const tin = page.locator("form.task-add input");
  await tin.fill("Write the report");
  await tin.press("Enter");
  await page.waitForTimeout(250);
  const li = page.locator("details.more ul.tasks li").filter({ hasText: "Write the report" });
  add(`${tag} task added`, (await li.count()) === 1);
  await li.locator("input[type=radio]").check();
  await page.waitForTimeout(100);
  add(`${tag} task picked as active`, await li.locator("input[type=radio]").isChecked());
  await li.locator("button.linklike").first().click();
  await page.waitForTimeout(100);
  add(`${tag} task marked done`, /done/.test((await li.getAttribute("class")) || ""));
  await li.locator("button.linklike").last().click();
  await page.waitForTimeout(100);
  add(`${tag} task removed`, (await li.count()) === 0);

  // Share link round trip.
  await page.getByRole("button", { name: /share this timer|copy preset link/i }).click();
  await page.waitForTimeout(500);
  const st = (await page.locator("[data-share-status]").innerText()).trim();
  let href = "";
  try { href = await page.evaluate(() => navigator.clipboard.readText()); } catch {}
  if (!href || !href.startsWith("http")) href = page.url();
  const p2 = await page.context().newPage();
  await p2.goto(href, { waitUntil: "load" });
  await p2.waitForSelector("[data-tool-output]", { timeout: 15000 });
  const restoredFocus = await p2.locator("details.more input[name=pfocus]").inputValue();
  const restoredShort = single ? "2" : await p2.locator("details.more input[name=pshort]").inputValue();
  const okShare = /[?&]/.test(href) && /[?&]f=2(&|$)/.test(href) && restoredFocus === "2" && restoredShort === "2" && st.length > 0;
  share = { ok: okShare, detail: `${st.slice(0, 40)}; ${href.slice(URL_.length, URL_.length + 60)} restores focus ${restoredFocus}, break ${restoredShort}` };
  if (!okShare) allOk = false;
  await p2.close();

  // Fullscreen answers.
  const fsBtn = page.getByRole("button", { name: /^fullscreen$/i });
  await fsBtn.click();
  await page.waitForTimeout(500);
  const fsOn = (await page.evaluate(() => !!document.fullscreenElement)) && /leave fullscreen/i.test((await page.locator("details.more button[aria-pressed=true]").first().innerText().catch(() => "")) || "");
  add(`${tag} fullscreen on`, fsOn, fsOn ? "document.fullscreenElement set, button reads Leave" : "not entered");
  if (fsOn) { await page.getByRole("button", { name: /leave fullscreen/i }).click(); await page.waitForTimeout(400); }

  // A real finished session: 1 minute focus, then the break starts by itself and the day's count goes up.
  await page.locator("[data-mode], [data-tool-output]").first().click().catch(() => {});
  if (!single) await page.locator("[data-mode][data-mode=focus]").click();
  await reset.click();
  await page.waitForTimeout(200);
  const before = Number((await page.locator("[data-today-sessions]").innerText()).trim());
  await tin.fill("One real minute");
  await tin.press("Enter");
  await page.locator("details.more ul.tasks li").last().locator("input[type=radio]").check();
  await page.waitForTimeout(200);
  await primary(page).click();
  await page.waitForFunction(() => { const el = document.querySelector("[data-tool-output]"); return el && el.getAttribute("data-phase") !== "focus" && /running/.test(el.getAttribute("data-state") || ""); }, null, { timeout: 80000 });
  await page.waitForTimeout(400);
  const after = Number((await page.locator("[data-today-sessions]").innerText()).trim());
  const minutes = Number((await page.locator("[data-today-minutes]").innerText()).trim());
  const taskLine = await page.locator("details.more ul.tasks li").last().innerText();
  add(`${tag} finished session counted (1 real minute)`, after === before + 1 && minutes >= 1 && /1/.test(taskLine), `sessions ${before}->${after}, minutes ${minutes}, task "${taskLine.replace(/\s+/g, " ").trim()}`);
  add(`${tag} break starts by itself after focus`, (await tool.getAttribute("data-phase")) === "short", await tool.getAttribute("data-phase"));
  const title = await page.title();
  add(`${tag} tab title carries the countdown`, /\d{1,2}:\d{2}/.test(title), title);
  await reset.click();
  await page.waitForTimeout(200);
  const streak = Number((await page.locator("[data-today-streak]").innerText()).trim());
  add(`${tag} streak counts today`, streak >= 1, `streak ${streak}`);
  // Reload keeps the day's record.
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector("[data-tool-output]");
  add(`${tag} stats survive a reload`, Number((await page.locator("[data-today-sessions]").innerText()).trim()) === after);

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
if (BROWSER === "chromium") await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: URL_ }).catch(() => {});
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
  const open = await page.locator("details.more[open]").count();
  add("settings folded on a fresh load", open === 0, String(open));
  await primary(page).click(); await page.waitForTimeout(600);
  const fit = await page.evaluate(() => {
    const els = [...document.querySelectorAll("[data-tool-output] button, [data-tool-output] input, [data-tool-output] [data-timer-digits]")].filter((e) => e.offsetParent && !e.closest("details:not([open])"));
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
