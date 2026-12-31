"use client";

// The timer's fold of settings: durations, alarm, ambient sound, notifications, tasks, share and display.

import { useState, type ReactNode } from "react";
import { TASKS_KEY, MINUTES_MAX, GOAL_MAX, GOAL_MIN, type Settings, type Task } from "@/lib/pomodoro-engine";
import type { AlarmKind, AmbientKind } from "@/lib/timer-sound";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

type Props = {
  t: UiStrings;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  goal: number;
  onGoal: (goal: number) => void;
  single: boolean;
  onFile: (buffer: ArrayBuffer | null) => void;
  notifyStatus: string;
  onRequestNotify: () => void;
  onTestAlarm: () => void;
  testing: boolean;
  ambient: AmbientKind[];
  onAmbient: (kinds: AmbientKind[]) => void;
  tasks: Task[];
  onTasks: (tasks: Task[]) => void;
  activeTask: string;
  onActiveTask: (id: string) => void;
  shareStatus: string;
  onShare: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
  focusSlot?: ReactNode;
  open: boolean;
  onOpen: (open: boolean) => void;
};

const ALARMS: AlarmKind[] = ["beep", "chime", "bell", "custom", "silent"];
const AMBIENT: AmbientKind[] = ["rain", "cafe", "brown"];

export function FocusFields(props: Props) {
  const { t, settings, onChange } = props;
  const [fileName, setFileName] = useState("");
  const alarmText = (kind: AlarmKind) => kind === "beep" ? t.optAlarmDigital : kind === "chime" ? t.optAlarmChime : kind === "bell" ? t.optAlarmBell : kind === "custom" ? t.optAlarmCustom : t.optAlarmNone;
  return (
    <>
      <label className="field">
        <span>{t.optFocus}</span>
        <input name="pfocus" id="pfocus" data-tool-input="pfocus" type="number" inputMode="numeric" min={1} max={MINUTES_MAX} step={1} value={settings.focus} onChange={(e) => onChange({ focus: e.target.value === "" ? undefined : Number(e.target.value) })} />
        <small>{t.minutesUnit}</small>
      </label>
      <label className="field">
        <span>{t.optAlarm}</span>
        <select name="palarm" id="palarm" data-tool-input="palarm" value={settings.alarm} onChange={(e) => onChange({ alarm: e.target.value as AlarmKind })}>
          {ALARMS.map((kind) => <option key={kind} value={kind}>{alarmText(kind)}</option>)}
        </select>
      </label>
      <label className="field field-conditional" data-active={settings.alarm === "custom"}>
        <span>{t.optAlarmFile}</span>
        <span className="upload">
          <input name="pfile" id="pfile" data-tool-input="pfile" type="file" accept="audio/*" onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            setFileName(file ? file.name : "");
            if (!file) { props.onFile(null); return; }
            file.arrayBuffer().then((buffer) => props.onFile(buffer)).catch(() => props.onFile(null));
          }} />
          <span className="upload-name">{fileName || t.chooseFile}</span>
        </span>
      </label>
    </>
  );
}

export function TimerOptions(props: Props) {
  const { t, settings, onChange } = props;
  // The fold's state lives in the tool: the mode buttons above already show each duration.
  const { open, onOpen } = props;
  // A custom alarm needs a file: choosing it unfolds the settings so the file field is in view.
  const needsFile = settings.alarm === "custom";
  const [draft, setDraft] = useState("");
  const ambientText = (kind: AmbientKind) => kind === "rain" ? t.ambientRain : kind === "cafe" ? t.ambientCafe : t.ambientBrown;

  const numberField = (name: string, label: string, value: number, max: number) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} type="number" inputMode="numeric" min={1} max={max} step={1} value={value} onChange={(e) => onChange({ [name.slice(1)]: e.target.value === "" ? undefined : Number(e.target.value) } as Partial<Settings>)} />
      <small>{t.minutesUnit}</small>
    </label>
  );

  return (
    <details className="more" open={open || needsFile} onToggle={(e) => onOpen((e.target as HTMLDetailsElement).open)}>
      <summary>{t.moreOptions}</summary>
      <div className="opts">
        <div className="opts-grid">
          <div className="focus-fields-slot" />
          {numberField("pshort", t.optShort, settings.short, 30)}
          {!props.single && numberField("plong", t.optLong, settings.long, 60)}
          {!props.single && (
            <label className="field">
              <span>{t.optEvery}</span>
              <input name="pevery" type="number" inputMode="numeric" min={2} max={8} step={1} value={settings.longEvery} onChange={(e) => onChange({ longEvery: e.target.value === "" ? undefined : Number(e.target.value) })} />
              <small>{t.optEveryUnit}</small>
            </label>
          )}
          <label className="field">
            <span>{t.optGoal}</span>
            <input name="pgoal" type="number" inputMode="numeric" min={GOAL_MIN} max={GOAL_MAX} step={1} value={props.goal} onChange={(e) => props.onGoal(Number(e.target.value))} />
            <small>{t.optGoalUnit}</small>
          </label>
        </div>
        <div className="opt-group">
          <button type="button" className="secondary test-alarm" onClick={props.onTestAlarm} aria-busy={props.testing}>{t.testAlarm}</button>
        </div>

        <div className="opt-tool" data-capability="alarm-notifications" data-operation="tool-spec" data-state={props.testing ? "working" : props.notifyStatus ? "success" : "idle"}>
        <div className="opt-group">
          <label className="field">
            <span>{t.optVolume}</span>
            <input name="pvolume" type="range" min={0} max={100} step={1} value={settings.volume} onChange={(e) => onChange({ volume: Number(e.target.value) })} />
            <output>{settings.volume}%</output>
          </label>
        </div>

        <div className="opt-group">
          <span className="opt-label">{t.optAmbient}</span>
          <div className="chips" role="group" aria-label={t.optAmbient}>
            {AMBIENT.map((kind) => (
              <button key={kind} type="button" className="chip" aria-pressed={props.ambient.includes(kind)} onClick={() => props.onAmbient(props.ambient.includes(kind) ? props.ambient.filter((k) => k !== kind) : [...props.ambient, kind])}>
                {ambientText(kind)}
              </button>
            ))}
          </div>
          <label className="check"><input type="checkbox" checked={settings.ambientWithTimer} onChange={(e) => onChange({ ambientWithTimer: e.target.checked })} />{t.optAmbientWithTimer}</label>
        </div>

        <div className="opt-group">
          <span className="opt-label">{t.optNotify}</span>
          <p className="notify" data-notify-status="">{props.notifyStatus || t.notifyOff}</p>
          <button type="button" className="secondary" onClick={props.onRequestNotify}>{t.enableNotifications}</button>
        </div>
        </div>

        <div className="opt-group">
          <span className="opt-label">{t.optTasks}</span>
          <ul className="tasks">
            {props.tasks.length === 0 && <li className="empty">{t.noTasks}</li>}
            {props.tasks.map((task) => (
              <li key={task.id} className={task.done ? "done" : ""}>
                <input type="radio" name="active-task" checked={props.activeTask === task.id} onChange={() => props.onActiveTask(task.id)} aria-label={formatMessage(t.taskActive, { task: task.title })} />
                <span className="task-title">{task.title}</span>
                <small>{formatMessage(t.taskSessions, { n: task.sessions })}</small>
                <button type="button" className="linklike" aria-label={formatMessage(t.taskDone, { task: task.title })} onClick={() => props.onTasks(props.tasks.map((x) => (x.id === task.id ? { ...x, done: !x.done } : x)))}>{task.done ? t.taskRemoveShort : t.taskRemoveShort}</button>
                <button type="button" className="linklike" aria-label={formatMessage(t.taskRemove, { task: task.title })} onClick={() => props.onTasks(props.tasks.filter((x) => x.id !== task.id))}>{t.taskRemoveShort}</button>
              </li>
            ))}
          </ul>
          <form className="task-add" onSubmit={(e) => { e.preventDefault(); const title = draft.trim(); if (!title) return; props.onTasks([...props.tasks, { id: String(Date.now()), title, sessions: 0, done: false }]); setDraft(""); }}>
            <input value={draft} maxLength={120} placeholder={t.taskPlaceholder} onChange={(e) => setDraft(e.target.value)} aria-label={t.taskPlaceholder} />
            <button type="button" className="secondary" onClick={(e) => e.currentTarget.form?.requestSubmit()}>{t.taskAdd}</button>
          </form>
        </div>

        <div className="opt-group checks">
          <label className="check"><input type="checkbox" checked={settings.autoStartBreaks} onChange={(e) => onChange({ autoStartBreaks: e.target.checked })} />{t.optAutoStartBreaks}</label>
          <label className="check"><input type="checkbox" checked={settings.autoStartFocus} onChange={(e) => onChange({ autoStartFocus: e.target.checked })} />{t.optAutoStartFocus}</label>
          <label className="check"><input type="checkbox" checked={settings.endTime} onChange={(e) => onChange({ endTime: e.target.checked })} />{t.optEndTime}</label>
          <label className="check"><input type="checkbox" checked={settings.dark} onChange={(e) => onChange({ dark: e.target.checked })} />{t.optDark}</label>
        </div>

        <div className="opt-group">
          <button type="button" className="secondary" onClick={props.onShare}>{t.share}</button>
          <span className="status" data-share-status="">{props.shareStatus}</span>
          <button type="button" className="secondary" onClick={props.onFullscreen} aria-pressed={props.fullscreen}>{props.fullscreen ? t.fullscreenExit : t.fullscreen}</button>
        </div>
      </div>
    </details>
  );
}
