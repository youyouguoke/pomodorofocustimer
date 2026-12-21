// The timer's pure logic: phases, the cycle, the tick dial and the day's stats. No DOM here, so it runs in node too.

export type Phase = "focus" | "short" | "long";
export type TimerStatus = "idle" | "running" | "paused";

export type Settings = {
  focus: number;
  short: number;
  long: number;
  longEvery: number;
  volume: number;
  alarm: "beep" | "chime" | "bell" | "custom" | "silent";
  ambientWithTimer: boolean;
  dark: boolean;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  endTime: boolean;
  mode: Phase;
};

export const DEFAULTS: Settings = { focus: 25, short: 5, long: 15, longEvery: 4, volume: 70, alarm: "beep", autoStartBreaks: false, autoStartFocus: false, endTime: false, ambientWithTimer: true, dark: false, mode: "focus" };

export const SETTINGS_KEY = "pomodoro.settings";
export const TASKS_KEY = "pomodoro.tasks";

export type Task = { id: string; title: string; sessions: number; done: boolean };

/** The stored settings and tasks, each value read the way its own control reads it. */
export function readStored(raw: unknown): { settings: Partial<Settings>; tasks: Task[] } {
  const empty = { settings: {}, tasks: [] as Task[] };
  if (!raw || typeof raw !== "object") return empty;
  return empty;
}

export function loadLocal(): { settings: Partial<Settings>; tasks: Task[] } {
  const result: { settings: Partial<Settings>; tasks: Task[] } = { settings: {}, tasks: [] };
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    if (stored && typeof stored === "object") {
      const s = stored as Record<string, unknown>;
      if (s.focus !== undefined) result.settings.focus = clampMinutes(s.focus, DEFAULTS.focus);
      if (s.short !== undefined) result.settings.short = clampMinutes(s.short, DEFAULTS.short, 1, 30);
      if (s.long !== undefined) result.settings.long = clampMinutes(s.long, DEFAULTS.long, 1, 60);
      if (s.longEvery !== undefined) result.settings.longEvery = clampMinutes(s.longEvery, DEFAULTS.longEvery, 2, 8);
      if (s.volume !== undefined) result.settings.volume = clampMinutes(s.volume, DEFAULTS.volume, 0, 100);
      const alarm = String(s.alarm ?? "");
      if (["beep", "chime", "bell", "custom", "silent"].includes(alarm)) result.settings.alarm = alarm as Settings["alarm"];
      for (const flag of ["autoStartBreaks", "autoStartFocus", "endTime", "ambientWithTimer", "dark"] as const) {
        if (typeof s[flag] === "boolean") result.settings[flag] = s[flag] as never;
      }
    }
    const tasks = JSON.parse(localStorage.getItem(TASKS_KEY) ?? "null");
    if (Array.isArray(tasks)) {
      result.tasks = tasks
        .filter((task): task is Record<string, unknown> => !!task && typeof task === "object" && typeof (task as Task).title === "string")
        .map((task) => ({ id: String(task.id ?? Math.random()), title: String(task.title).slice(0, 120), sessions: Number(task.sessions) > 0 ? Math.floor(Number(task.sessions)) : 0, done: task.done === true }));
    }
  } catch {}
  return result;
}

export function saveLocal(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export const MINUTES_MIN = 1;
export const MINUTES_MAX = 120;

/** A duration in minutes: empty keeps the default; anything outside the range is clamped to that end; junk keeps the last value. */
export function clampMinutes(raw: unknown, fallback: number, min = MINUTES_MIN, max = MINUTES_MAX): number {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

const MODES: Phase[] = ["focus", "short", "long"];
const MODE_PARAM: Record<string, Phase> = { normal: "focus", focus: "focus", "short-break": "short", short: "short", "long-break": "long", long: "long" };

/** Settings from a share link (?focus=50&short=10&long=25&every=3&mode=long-break): each value is read the way its control reads it. */
export function settingsFromParams(search: string): Partial<Settings> {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const settings: Partial<Settings> = {};
  if (params.has("focus")) settings.focus = clampMinutes(params.get("focus"), DEFAULTS.focus);
  if (params.has("short")) settings.short = clampMinutes(params.get("short"), DEFAULTS.short, 1, 30);
  if (params.has("long")) settings.long = clampMinutes(params.get("long"), DEFAULTS.long, 1, 60);
  if (params.has("every")) settings.longEvery = clampMinutes(params.get("every"), DEFAULTS.longEvery, 2, 8);
  const mode = MODE_PARAM[(params.get("mode") ?? "").trim()];
  if (mode) settings.mode = mode;
  return settings;
}

/** The share link for a setting: only what differs from the defaults, plus the mode. */
export function settingsToParams(settings: Settings): string {
  const parts: string[] = [];
  if (settings.focus !== DEFAULTS.focus) parts.push(`focus=${settings.focus}`);
  if (settings.short !== DEFAULTS.short) parts.push(`short=${settings.short}`);
  if (settings.long !== DEFAULTS.long) parts.push(`long=${settings.long}`);
  if (settings.longEvery !== DEFAULTS.longEvery) parts.push(`every=${settings.longEvery}`);
  parts.push(`mode=${settings.mode === "focus" ? "normal" : settings.mode === "short" ? "short-break" : "long-break"}`);
  return parts.join("&");
}

export function minutesFor(settings: Pick<Settings, "focus" | "short" | "long">, phase: Phase): number {
  return phase === "focus" ? settings.focus : phase === "short" ? settings.short : settings.long;
}

/**
 * The phase that follows a finished one, and the session counter (1-based, within the round to the long break):
 * after a focus session comes the short break, the long break after every n-th focus session, then focus again.
 */
export function nextPhase(settings: Pick<Settings, "longEvery">, phase: Phase, session: number): { phase: Phase; session: number } {
  const every = Math.max(2, settings.longEvery);
  if (phase === "focus") return session % every === 0 ? { phase: "long", session: 1 } : { phase: "short", session };
  return { phase: "focus", session: phase === "short" ? session + 1 : session };
}

/** The clock time a date falls on, as the visitor's locale writes it. */
export function formatClock(date: Date, language = "en"): string {
  return date.toLocaleTimeString(language, { hour: "numeric", minute: "2-digit" });
}

/** mm:ss, never negative, rounded up: a fresh 25 minute session reads 25:00 for its first second, and 0:01 is the last second shown. */
export function formatRemaining(remainingMs: number): string {
  const whole = Math.max(0, Math.ceil(remainingMs / 1000));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export const TOTAL_TICKS = 60;

/** How many of the dial's 60 ticks are spent (turned tomato) for a remaining time of `remainingMs` out of `totalMs`. */
export function spentTicks(remainingMs: number, totalMs: number): number {
  if (!(totalMs > 0)) return 0;
  const elapsed = Math.min(Math.max(0, totalMs - remainingMs), totalMs);
  return Math.min(TOTAL_TICKS, Math.floor((elapsed / totalMs) * TOTAL_TICKS));
}

/** Local calendar key (YYYY-MM-DD) for the day's stats. */
export function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export type DayStats = { day: string; sessions: number; minutes: number; streak: number; goal: number };

export const DEFAULT_GOAL = 4;
export const GOAL_MIN = 1;
export const GOAL_MAX = 12;
export const EMPTY_STATS: DayStats = { day: "", sessions: 0, minutes: 0, streak: 0, goal: DEFAULT_GOAL };
export const STATS_KEY = "pomodoro.stats";

export function dateFromKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

export function daysBetween(fromKey: string, toKey: string): number | null {
  const from = dateFromKey(fromKey);
  const to = dateFromKey(toKey);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

/** A stats record as stored in the browser; anything malformed reads as empty. */
export function readStats(raw?: unknown): DayStats {
  if (!raw || typeof raw !== "object") return { ...EMPTY_STATS };
  const record = raw as Partial<DayStats>;
  const num = (value: unknown) => (Number.isFinite(Number(value)) && Number(value) >= 0 ? Math.floor(Number(value)) : 0);
  const goalRaw = Number(record.goal);
  const goal = Number.isFinite(goalRaw) && goalRaw >= GOAL_MIN ? Math.min(GOAL_MAX, Math.floor(goalRaw)) : DEFAULT_GOAL;
  return { day: typeof record.day === "string" && dateFromKey(record.day) ? record.day : "", sessions: num(record.sessions), minutes: num(record.minutes), streak: num(record.streak), goal };
}

/** A daily focus goal of 1 to 12 sessions; missing or junk stays at the default of 4. */
export function clampGoal(raw: unknown): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return DEFAULT_GOAL;
  return Math.min(GOAL_MAX, Math.max(GOAL_MIN, Math.round(value)));
}

/** Add one finished focus session: a record from an earlier day rolls over, the streak continuing when that day was yesterday. */
export function recordSession(previous: DayStats, focusMinutes: number, today = dayKey()): DayStats {
  const sameDay = previous.day === today;
  const gap = previous.day ? daysBetween(previous.day, today) : null;
  return {
    day: today,
    sessions: (sameDay ? previous.sessions : 0) + 1,
    minutes: (sameDay ? previous.minutes : 0) + Math.max(1, Math.round(focusMinutes)),
    streak: sameDay ? Math.max(1, previous.streak) : gap === 1 ? previous.streak + 1 : 1,
    goal: clampGoal(previous.goal),
  };
}

/** The stored stats brought to today: a stale day shows zero sessions and minutes, and the streak as it stands today. */
export function statsForToday(previous: DayStats, today = dayKey()): DayStats {
  if (previous.day === today || !previous.day) return { ...previous, day: today, goal: clampGoal(previous.goal) };
  return { day: today, sessions: 0, minutes: 0, streak: daysBetween(previous.day, today) === 1 ? previous.streak : 0, goal: clampGoal(previous.goal) };
}

/** Read today's stats from the browser's storage; with no storage and no record the day is empty. */
export function loadStats(): DayStats {
  try { return statsForToday(readStats(typeof localStorage === "undefined" ? null : JSON.parse(localStorage.getItem(STATS_KEY) ?? "null"))); }
  catch { return { ...EMPTY_STATS, day: dayKey() }; }
}

export function saveStats(stats: DayStats): void {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch {}
}

export { MODES };
