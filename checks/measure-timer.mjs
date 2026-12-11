// Recomputes the timer engine's answers independently, for several inputs.
import { nextPhase, minutesFor, spentTicks, recordSession, statsForToday, settingsToParams, settingsFromParams, formatRemaining, clampMinutes, DEFAULTS } from "../lib/pomodoro-engine.ts";

const lines = [];
const out = (name, ok, value, unit, detail) => lines.push(`MEASURE ${JSON.stringify({ name, ok, value, unit, detail })}`);

// Cycle: 25/5/15, long every 4 sessions -> over 8 focus sessions exactly 2 long breaks and 6 short.
function cycle(focus, short, long, every, n) {
  let phase = "focus", session = 1; const seq = [];
  for (let i = 0; i < n; i++) {
    seq.push({ phase, session, minutes: minutesFor({ focus, short, long }, phase) });
    ({ phase, session } = nextPhase({ longEvery: every }, phase, session));
  }
  return seq;
}
for (const [f, s, l, e, longs, shorts, mins] of [[25, 5, 15, 4, 2, 6, 0], [50, 10, 20, 3, 2, 6, 0], [25, 5, 15, 2, 4, 4, 0]]) {
  const seq = cycle(f, s, l, e, 16);
  const L = seq.filter(x => x.phase === "long").length, S = seq.filter(x => x.phase === "short").length;
  const F = seq.filter(x => x.phase === "focus").map(x => x.minutes);
  const ok = L === longs && S === shorts && F.every(m => m === f) && seq.filter(x => x.phase === "short").every(x => x.minutes === s) && seq.filter(x => x.phase === "long").every(x => x.minutes === l);
  out(`cycle ${f}/${s}/${l} every ${e}`, ok, `${F.length}F/${S}S/${L}L`, "sessions", `expected 8F/${shorts}S/${longs}L`);
}
// Dial: 60 ticks, quarter left -> 45 spent; clamp to 0..60.
const t = spentTicks(15 * 60 * 1000, 20 * 60 * 1000);
out("dial ticks at 25% elapsed", t === 15, t, "ticks", "expected 15 of 60");
out("dial ticks over-run clamps", spentTicks(-5000, 1000) === 60 && spentTicks(5000, 1000) === 0, spentTicks(-5000, 1000), "ticks", "expected 60 / 0");
// Clock format.
out("remaining 59.9s shows 1:00", formatRemaining(59900) === "1:00", formatRemaining(59900), "text", "expected 1:00");
out("remaining 1500s shows 25:00", formatRemaining(1500 * 1000) === "25:00", formatRemaining(1500 * 1000), "text", "expected 25:00");
// Stats: 3 sessions of 25 today on a fresh day; yesterday's streak continues; a 2-day gap resets it.
const today = "2026-12-11";
let st = recordSession({ day: "", sessions: 0, minutes: 0, streak: 0 }, 25, today);
st = recordSession(st, 25, today); st = recordSession(st, 25, today);
out("three 25-min sessions today", st.sessions === 3 && st.minutes === 75 && st.streak === 1, `${st.sessions}/${st.minutes}/${st.streak}`, "count", "expected 3 sessions, 75 min, streak 1 day");
const cont = statsForToday({ day: "2026-12-10", sessions: 2, minutes: 50, streak: 5 }, today);
out("streak continues next day", cont.streak === 5 && cont.sessions === 0, cont.streak, "days", "expected 5, sessions reset to 0");
const gap = statsForToday({ day: "2026-12-08", sessions: 2, minutes: 50, streak: 5 }, today);
out("streak breaks after a missed day", gap.streak === 0, gap.streak, "days", "expected 0");
// Share link round trip.
for (const s of [{ ...DEFAULTS, focus: 50, short: 10, long: 20 }, { ...DEFAULTS, focus: 90, short: 15, long: 30, longEvery: 2, alarm: "bell" }, { ...DEFAULTS, focus: 25, autoStartBreaks: true, dark: true, volume: 35 }]) {
  const q = settingsToParams(s); const back = { focus: DEFAULTS.focus, short: DEFAULTS.short, long: DEFAULTS.long, longEvery: DEFAULTS.longEvery, ...settingsFromParams(q) };
  const modeBack = { focus: "normal", short: "short-break", long: "long-break" }[back.mode];
  const same = ["focus", "short", "long", "longEvery"].every(k => back[k] === s[k]) && modeBack === (q.match(/mode=([a-z-]+)/)?.[1] ?? "normal");
  out(`share link ${q}`, same, q.length, "chars", "durations restored from the link");
}
// Bad input is clamped, never refused.
out("focus 999 clamps to 120", clampMinutes(999, 25) === 120 && clampMinutes(0, 25) === 1 && clampMinutes("abc", 25) === 25, clampMinutes(999, 25), "minutes", "bounds 1..120, fallback 25");

console.log(lines.join("\n"));
process.exit(lines.every(l => JSON.parse(l.slice(8)).ok) ? 0 : 1);
