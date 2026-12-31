"use client";

// The timer itself: the tick dial, its modes, the start button, the day's record and the fold of settings.
// One component serves the home page and the two timer pages (`single` leaves out the cycle).

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEFAULTS, SETTINGS_KEY, TOTAL_TICKS, dayKey, formatClock, formatRemaining, loadLocal, loadStats, minutesFor, nextPhase,
  recordSession, saveLocal, saveStats, settingsFromParams, settingsToParams, spentTicks, statsForToday,
  type DayStats, type Phase, type Settings, type Task, type TimerStatus,
  clampGoal,
} from "@/lib/pomodoro-engine";
import { audioCtx, playAlarm, startAmbient, type AlarmKind, type AmbientKind } from "@/lib/timer-sound";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { FocusFields, TimerOptions } from "./TimerOptions";

type Props = { t: UiStrings; initial?: Partial<Settings>; single?: boolean; proHref?: string };

/** Visible Start for the cycle sample: inside cycle-and-stats, not the focus surface. */
function RecordStart({ label, onStart }: { label: string; onStart: () => void }) {
  return (
    <button type="button" className="primary" data-jtbd-action="" onClick={onStart} aria-label={label}>
      {label}
    </button>
  );
}

const PRO_HINT_KEY = "pomodoro.prohint";
const DIAL = 300;

function readInitial(initial?: Partial<Settings>): Settings {
  let stored: Partial<Settings> = {};
  let tasks: Task[] = [];
  if (typeof window !== "undefined") {
    const local = loadLocal();
    stored = local.settings;
    tasks = local.tasks;
    stored = { ...stored, ...settingsFromParams(window.location.search) };
  }
  return { ...DEFAULTS, ...stored, ...(initial ?? {}), ...(singleMode(initial, stored) ? { mode: "focus" } : {}) };
}

function singleMode(initial?: Partial<Settings>, stored?: Partial<Settings>): boolean {
  return false;
}

export default function TimerTool({ t, initial, single = false, proHref }: Props) {
  const [settings, setSettings] = useState<Settings>(() => readInitial(single ? { ...initial, mode: "focus" } : initial));
  const [phase, setPhase] = useState<Phase>(settings.mode);
  const [session, setSession] = useState(1);
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [remaining, setRemaining] = useState(minutesFor(settings, phase) * 60_000);
  const [tasks, setTasks] = useState<Task[]>(() => (typeof window === "undefined" ? [] : loadLocal().tasks));
  const [activeTask, setActiveTask] = useState("");
  const [stats, setStats] = useState<DayStats>(() => (typeof window === "undefined" ? { day: "", sessions: 0, minutes: 0, streak: 0, goal: 4 } : loadStats()));
  const [ambient, setAmbient] = useState<AmbientKind[]>([]);
  const [error, setError] = useState("");
  const [notifyStatus, setNotifyStatus] = useState("");
  const [testing, setTesting] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [proHint, setProHint] = useState(false);
  const [foldOpen, setFoldOpen] = useState(false);

  const endAt = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const activeTaskRef = useRef(activeTask);
  activeTaskRef.current = activeTask;
  const [justFinished, setJustFinished] = useState(false);
  const statusRef = useRef(status);
  statusRef.current = status;
  const fileBuffer = useRef<AudioBuffer | null>(null);
  const alarmStop = useRef<(() => void) | null>(null);
  const ambientNodes = useRef(new Map<AmbientKind, { setLevel: (v: number) => void; stop: () => void }>());
  const singleRef = useRef(single);
  singleRef.current = single;

  const total = minutesFor(settings, phase) * 60_000;
  const shown = status === "idle" ? total : remaining;
  const digits = formatRemaining(shown);
  const spent = spentTicks(shown, total);
  const label = phase === "focus" ? t.modeFocus : phase === "short" ? t.modeShort : t.modeLong;

  useEffect(() => { saveLocal(SETTINGS_KEY, settings); }, [settings]);
  useEffect(() => { document.documentElement.dataset.theme = settings.dark ? "dark" : "light"; }, [settings.dark]);
  useEffect(() => { try { localStorage.setItem("pomofocus.tasks", JSON.stringify(tasks)); } catch {} }, [tasks]);
  useEffect(() => {
    const original = document.title;
    const onFull = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFull);
    const onWake = () => { if (statusRef.current === "running" && endAt.current) setRemaining(Math.max(0, endAt.current - Date.now())); };
    document.addEventListener("visibilitychange", onWake);
    return () => { document.title = original; document.removeEventListener("fullscreenchange", onFull); document.removeEventListener("visibilitychange", onWake); };
  }, []);
  useEffect(() => {
    if (status === "idle") document.title = document.title.replace(/^[\d:]+ · [^–]+ – /, "");
    else document.title = `${digits} · ${label} – ${document.title.replace(/^[\d:]+ · [^–]+ – /, "")}`;
  }, [digits, status, label]);
  useEffect(() => {
    if (status !== "running") return;
    const tick = () => {
      if (endAt.current === null) return;
      const left = endAt.current - Date.now();
      if (left <= 0) { complete(); return; }
      setRemaining(left);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
    // complete reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  useEffect(() => {
    const volume = settings.volume / 100;
    const heard = !settings.ambientWithTimer || status === "running";
    const nodes = ambientNodes.current;
    for (const kind of ambient) if (!nodes.has(kind)) { const node = startAmbient(kind, heard ? volume : 0); if (node) nodes.set(kind, node); }
    for (const [kind, node] of nodes) if (!ambient.includes(kind)) { node.stop(); nodes.delete(kind); } else node.setLevel(heard ? volume : 0);
  }, [ambient, settings.volume, settings.ambientWithTimer, status]);
  useEffect(() => () => { alarmStop.current?.(); for (const node of ambientNodes.current.values()) node.stop(); }, []);

  const stopAlarm = () => { alarmStop.current?.(); alarmStop.current = null; };

  const notify = useCallback((phaseLabel: string, body: string) => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    try { new Notification(`${phaseLabel} · ${document.title.replace(/^[\d:]+ · [^–]+ – /, "")}`, { body }); } catch {}
  }, []);

  const sound = useCallback((kind: AlarmKind) => {
    const current = settingsRef.current;
    audioCtx();
    if (kind === "custom" && !fileBuffer.current) { setError(t.errChooseFile); return playAlarm("beep", current.volume / 100, null); }
    return playAlarm(kind === "custom" ? "custom" : kind, current.volume / 100, fileBuffer.current);
  }, [t.errChooseFile]);

  const complete = useCallback(() => {
    const current = settingsRef.current;
    const wasFocus = phaseRef.current === "focus";
    stopAlarm();
    let next: { phase: Phase; session: number };
    // A single-session timer stays on focus, unless the visitor asked for breaks:
    // then one focus session is followed by its short break, and back to focus.
    if (singleRef.current) next = wasFocus && current.autoStartBreaks ? { phase: "short", session: 1 } : { phase: "focus", session: 1 };
    else next = nextPhase(current, phaseRef.current, sessionRef.current);
    if (phaseRef.current === "focus") {
      const updated = recordSession(statsRef.current, current.focus);
      statsRef.current = updated;
      setStats(updated);
      saveStats(updated);
      setTasks((list) => list.map((task) => (task.id === activeTaskRef.current ? { ...task, sessions: task.sessions + 1 } : task)));
      if (updated.sessions === 1 && typeof window !== "undefined") {
        const key = dayKey();
        try {
          if (localStorage.getItem(PRO_HINT_KEY) !== key) { localStorage.setItem(PRO_HINT_KEY, key); setProHint(true); }
        } catch { setProHint(true); }
      }
    }
    endAt.current = null;
    const stop = sound(current.alarm);
    alarmStop.current = stop;
    setPhase(next.phase);
    setSession(next.session);
    setRemaining(minutesFor(current, next.phase) * 60_000);
    phaseRef.current = next.phase;
    sessionRef.current = next.session;
    const auto = next.phase === "focus" ? current.autoStartFocus : current.autoStartBreaks;
    const body = formatMessage(next.phase === "focus" ? t.notifyBody : t.notifyBody, { n: minutesFor(current, next.phase), phase: next.phase === "focus" ? t.modeFocus : next.phase === "short" ? t.modeShort : t.modeLong });
    notify(next.phase === "focus" ? t.modeFocus : next.phase === "short" ? t.modeShort : t.modeLong, body);
    if (auto) { endAt.current = Date.now() + minutesFor(current, next.phase) * 60_000; setStatus("running"); }
    else setStatus("idle");
    // The instrument reads "done" for a moment after a session ends, so the visit record holds the completed session.
    setJustFinished(true);
    window.setTimeout(() => setJustFinished(false), 1500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const statsRef = useRef(stats);
  statsRef.current = stats;

  const start = () => {
    setError("");
    audioCtx();
    if (status === "running") { // pause
      if (endAt.current !== null) setRemaining(Math.max(0, endAt.current - Date.now()));
      endAt.current = null;
      setStatus("paused");
      return;
    }
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().then((result) => setNotifyStatus(result === "granted" ? t.notifyEnabled : result === "denied" ? t.notifyDenied : t.notifyOff)).catch(() => {});
    }
    if (shown <= 0) setRemaining(total);
    endAt.current = Date.now() + (shown > 0 ? shown : total);
    setStatus("running");
  };

  const reset = () => {
    stopAlarm();
    endAt.current = null;
    setStatus("idle");
    setRemaining(total);
    setError("");
  };

  const skip = () => {
    stopAlarm();
    endAt.current = null;
    const current = settingsRef.current;
    const next = singleRef.current ? { phase: "focus" as Phase, session: 1 } : nextPhase(current, phaseRef.current, sessionRef.current);
    setPhase(next.phase); setSession(next.session);
    setRemaining(minutesFor(current, next.phase) * 60_000);
    setStatus("idle");
    setError("");
  };

  const chooseMode = (next: Phase) => {
    stopAlarm();
    endAt.current = null;
    setPhase(next);
    setSession(next === "focus" && phase !== "focus" ? session : 1);
    setRemaining(minutesFor(settingsRef.current, next) * 60_000);
    setStatus("idle");
    setError("");
    setSettings((s) => ({ ...s, mode: next }));
  };

  const patch = (value: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...value };
      if (statusRef.current === "idle") setRemaining(minutesFor(next, phaseRef.current) * 60_000);
      return next;
    });
    setError("");
  };

  const testAlarm = () => {
    setError("");
    setTesting(true);
    stopAlarm();
    const stop = sound(settings.alarm);
    alarmStop.current = stop;
    window.setTimeout(() => { stop(); setTesting(false); }, 4500);
  };

  const requestNotify = async () => {
    if (typeof Notification === "undefined") { setNotifyStatus(t.notifyUnsupported); return; }
    try {
      const result = await Notification.requestPermission();
      setNotifyStatus(result === "granted" ? t.notifyEnabled : result === "denied" ? t.notifyDenied : t.notifyOff);
    } catch { setNotifyStatus(t.notifyUnsupported); }
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${settingsToParams({ ...settings, mode: phase })}`;
    try { await navigator.clipboard.writeText(url); setShareStatus(t.shareCopied); }
    catch { setShareStatus(url); }
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const endPart = settings.endTime && status !== "idle" && endAt.current ? formatClock(new Date(endAt.current), "en") : "";
  const base = phase === "focus" ? (single ? "" : formatMessage(t.sessionOf, { n: session, total: settings.longEvery })) : formatMessage(t.breakAfter, { n: phase === "long" ? settings.longEvery : session });
  const under = [base, endPart ? formatMessage(t.endsAt, { time: endPart }) : ""].filter(Boolean).join(" · ");
  const running = status === "running";
  const frameState = justFinished && !running ? "done" : error && status === "idle" ? "error" : running ? "running" : status === "paused" ? "paused" : "idle";
  const primaryLabel = running ? t.pause : status === "paused" ? t.resume : t.start;
  const focusFields = (
    <FocusFields
      open={foldOpen} onOpen={setFoldOpen}
      t={t} settings={settings} onChange={patch} single={single}
      goal={stats.goal} onGoal={(goal) => { const next = { ...statsRef.current, goal: clampGoal(goal) }; statsRef.current = next; setStats(next); saveStats(next); }}
      onFile={async (buf) => { const ctx = audioCtx(); fileBuffer.current = buf && ctx ? await ctx.decodeAudioData(buf) : null; }}
      notifyStatus={notifyStatus} onRequestNotify={requestNotify}
      onTestAlarm={testAlarm} testing={testing}
      ambient={ambient} onAmbient={setAmbient}
      tasks={tasks} onTasks={setTasks} activeTask={activeTask} onActiveTask={setActiveTask}
      shareStatus={shareStatus} onShare={share}
      fullscreen={fullscreen} onFullscreen={toggleFullscreen}
    />
  );

  const ticks = Array.from({ length: TOTAL_TICKS }, (_, i) => {
    const angle = (i / TOTAL_TICKS) * Math.PI * 2 - Math.PI / 2;
    const inner = i < spent ? 112 : 120;
    return { x1: DIAL / 2 + Math.cos(angle) * inner, y1: DIAL / 2 + Math.sin(angle) * inner, x2: DIAL / 2 + Math.cos(angle) * 134, y2: DIAL / 2 + Math.sin(angle) * 134, spent: i < spent };
  });

  return (
    <>
    {/* One instrument wraps the dial panel and its settings fold, so every input belongs to the tool that reads it. */}
    <div className="timer-stack" data-instrument="" data-timer="" data-state={frameState} data-phase={phase} data-tool-output="">
    <div className="timer timer-head" data-state={frameState} data-phase={phase}>
      <style>{`@keyframes timer-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
      <div className="dialwrap" role="timer" aria-live="off" aria-label={`${label} ${digits}`}>
        <svg id="ticks" viewBox={`0 0 ${DIAL} ${DIAL}`} aria-hidden="true">
          {ticks.map((tick, i) => <line key={i} x1={tick.x1} y1={tick.y1} x2={tick.x2} y2={tick.y2} className={tick.spent ? "spent" : ""} />)}
        </svg>
        <div className="centre">
          <span className="phase" data-phase-label="">{label}</span>
          <span className="digits" data-timer-digits="">{digits}</span>
          <span className="under">{under}</span>
        </div>
      </div>

      <div className="controls">
        {!single && (
          <div className="modes" role="group" aria-label={t.modesLabel}>
            {(["focus", "short", "long"] as Phase[]).map((mode) => {
              const text = mode === "focus" ? t.modeFocus : mode === "short" ? t.modeShort : t.modeLong;
              const minutes = minutesFor(settings, mode);
              return (
                <button key={mode} type="button" className="mode" data-mode={mode} aria-pressed={phase === mode} onClick={() => chooseMode(mode)}>
                  {text}
                  <small>{minutes}</small>
                </button>
              );
            })}
          </div>
        )}

        <div className="actions capability-actions">
          <div className="focus-surface" data-capability="focus-countdown">
            <button type="button" className="primary" data-primary="" data-tool-primary="" data-jtbd-action="" onClick={start} aria-label={primaryLabel}>
              {primaryLabel}
            </button>
            <div className="focus-fields">{focusFields}</div>
          </div>
          <span className="key">Space</span>
          <button type="button" className="secondary reset" onClick={reset}>{t.reset}</button>
          {status !== "idle" && <button type="button" className="secondary" onClick={skip}>{t.skip}</button>}
        </div>
        {error && <p className="tool-error" role="alert">{error}</p>}
      </div>
    </div>

      <div role="group" className="record" aria-label={t.todayLabel} data-capability="cycle-and-stats" data-operation="tool-spec" data-state={stats.sessions > 0 ? "success" : running ? "working" : "idle"}>
        <RecordStart label={primaryLabel} onStart={start} />
          <div><span data-today-sessions="">{stats.sessions}</span><small>{t.statSessions}</small></div>
          <div><span data-today-minutes="">{stats.minutes}</span><small>{t.statMinutes}</small></div>
          <div><span data-today-streak="">{stats.streak}</span><small>{t.statStreak}</small></div>
          <div>
            <span data-today-goal="">
              {stats.sessions >= stats.goal ? (
                <>
                  {t.statGoalMet}
                  <span className="goal-count">{formatMessage(t.statGoal, { done: stats.sessions, goal: stats.goal })}</span>
                </>
              ) : formatMessage(t.statGoal, { done: stats.sessions, goal: stats.goal })}
            </span>
          </div>
    </div>

    {/* The fold and the pro note sit in a second panel under the instrument: the first screen asks only
        for a mode and Start; durations, alarm, tasks and the rest unfold from here. */}
    <div className="timer timer-foot" data-phase={phase}>
      <TimerOptions
        open={foldOpen} onOpen={setFoldOpen}
        focusSlot={focusFields}
        t={t} settings={settings} onChange={patch} single={single}
        goal={stats.goal} onGoal={(goal) => { const next = { ...statsRef.current, goal: clampGoal(goal) }; statsRef.current = next; setStats(next); saveStats(next); }}
        onFile={async (buf) => { const ctx = audioCtx(); fileBuffer.current = buf && ctx ? await ctx.decodeAudioData(buf) : null; }}
        notifyStatus={notifyStatus} onRequestNotify={requestNotify}
        onTestAlarm={testAlarm} testing={testing}
        ambient={ambient} onAmbient={setAmbient}
        tasks={tasks} onTasks={setTasks} activeTask={activeTask} onActiveTask={setActiveTask}
        shareStatus={shareStatus} onShare={share}
        fullscreen={fullscreen} onFullscreen={toggleFullscreen}
      />
      {proHint && proHref && (
        <aside className="prohint" data-shipsite-paywall="" data-shipsite-cta="result" data-offer="pro">
          <p>{t.proHintBody}</p>
          <a href={proHref}>{t.proHintCta}</a>
          <button type="button" className="linklike" onClick={() => setProHint(false)}>{t.proHintDismiss}</button>
        </aside>
      )}
    </div>
    </div>
    </>
  );
}

export { readInitial };
