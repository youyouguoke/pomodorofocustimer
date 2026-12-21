// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // chrome
  menuLabel: "Menu",
  guidesLabel: "Timers",
  footerTagline: "A free online pomodoro timer. No account, no ads.",
  skipToContent: "Skip to content",
  navMore: "More",
  faqTitle: "Questions and answers",
  closingAction: "Start my session",
  tableChecked: "Checked {date}",
  pageUpdated: "Updated {date}",
  contactEmailLabel: "Your email for the reply",
  contactMessageLabel: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Your message was stored. We reply to the email you gave.",
  contactError: "Add a message and an email address with an @ in it.",
  // timer
  timerLabel: "Pomodoro timer",
  modeFocus: "Focus",
  modeShort: "Short break",
  modeLong: "Long break",
  modeLabel: "Mode",
  start: "Start",
  pause: "Pause",
  resume: "Resume",
  reset: "Reset",
  skip: "Skip",
  startAria: "Start the timer",
  pauseAria: "Pause the timer",
  spaceHint: "Space",
  sessionOf: "Session {n} of {total}",
  breakReady: "Break",
  timeRemaining: "Time remaining",
  endsAt: "ends at {time}",
  // today
  todayLabel: "Today",
  statSessions: "sessions",
  statMinutes: "focus minutes",
  statStreak: "day streak",
  statGoal: "{done}/{goal} goal",
  statGoalMet: "Goal met",
  optGoal: "Daily focus goal",
  optGoalUnit: "sessions",
  // options
  moreOptions: "More options",
  optFocus: "Focus minutes",
  optShort: "Short break minutes",
  optLong: "Long break minutes",
  optEvery: "Long break every",
  optEveryUnit: "focus sessions",
  optAutoStartBreaks: "Start breaks automatically",
  optAutoStartFocus: "Start the next focus automatically",
  optAlarm: "Alarm sound",
  optVolume: "Volume",
  optAlarmDigital: "Digital beep",
  optAlarmBell: "Bell",
  optAlarmChime: "Soft chime",
  optAlarmNone: "Silent",
  optAlarmCustom: "My own audio file",
  optCustomFile: "Audio file",
  chooseFile: "Choose file",
  testAlarm: "Test alarm",
  testAlarmPlaying: "Playing the alarm",
  errChooseFile: "Choose an audio file first",
  optAmbient: "Ambient sound",
  ambientNone: "Off",
  ambientRain: "Rain",
  ambientCafe: "Café",
  ambientBrown: "Brown noise",
  optAmbientWithTimer: "Play ambient sound only while the timer runs",
  optEndTime: "Show the clock time the phase ends",
  optTasks: "Tasks",
  taskPlaceholder: "Add a task and press Enter",
  taskAdd: "Add",
  taskDone: "Mark {task} done",
  taskRemove: "Remove {task}",
  taskRemoveShort: "Remove",
  taskSessions: "{n} done",
  // notifications
  notifyEnable: "Enable notifications",
  notifyEnabled: "Notifications are on. You will be told when a phase ends.",
  notifyDenied: "Notifications are blocked in this browser. The alarm still plays.",
  notifyUnsupported: "This browser has no notifications. The alarm still plays.",
  notifyTitleFocus: "Focus over. Take a break.",
  notifyTitleBreak: "Break over. Back to focus.",
  notifyBody: "Click to come back to the timer.",
  // share / fullscreen
  shareLink: "Copy preset link",
  shareCopied: "Link copied",
  shareFailed: "Could not copy. Copy the address bar instead.",
  fullscreen: "Fullscreen",
  fullscreenExit: "Leave fullscreen",
  // pro hint
  proHintTitle: "First session done",
  proHintBody: "Pro keeps your sessions and tasks on every device and adds team rooms.",
  proHintCta: "See Pro",
  proHintDismiss: "Not now",
  minutesUnit: "min",
  optAlarmFile: "Your own alarm file",
  optNotify: "Desktop notifications",
  notifyOff: "Notifications are off. Nothing can interrupt you.",
  enableNotifications: "Enable notifications",
  noTasks: "No tasks yet. Add one to tick it off after each session.",
  taskActive: "Current task",
  optDark: "Dark colours",
  share: "Share this timer",
  breakAfter: "Every 4th break is long",
  modesLabel: "Timer mode",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it. */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency. */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
