// The timer's sounds, synthesised in the browser: three alarms, a visitor's own alarm file and three ambient beds.
// Nothing here talks to a server.

export type AlarmKind = "beep" | "chime" | "bell" | "custom" | "silent";
export type AmbientKind = "rain" | "cafe" | "brown";
export type Stop = () => void;

const CUSTOM_MAX_SECONDS = 30;

let shared: AudioContext | null = null;

/** The page's one AudioContext, resumed by the gesture that asked for it; null where the browser has none. */
export function audioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!shared) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      shared = new Ctor();
    }
    if (shared.state === "suspended") void shared.resume();
    return shared;
  } catch {
    return null;
  }
}

const db = (volume: number) => (volume <= 0 ? 0 : Math.min(1, volume / 100) ** 1.5);

function tone(ctx: AudioContext, dest: AudioNode, frequency: number, at: number, duration: number, peak: number, type: OscillatorType = "sine"): OscillatorNode {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  const end = at + duration;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + Math.min(0.02, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(dest);
  osc.start(at);
  osc.stop(end + 0.05);
  return osc;
}

function alarmBus(ctx: AudioContext, volume: number, length: number): { input: GainNode; nodes: AudioScheduledSourceNode[]; stop: Stop } {
  const master = ctx.createGain();
  master.gain.value = db(volume);
  master.connect(ctx.destination);
  const nodes: AudioScheduledSourceNode[] = [];
  const stop = () => {
    for (const node of nodes) {
      try { node.stop(); } catch {}
      try { node.disconnect(); } catch {}
    }
    try { master.disconnect(); } catch {}
  };
  window.setTimeout(stop, (length + 0.5) * 1000);
  return { input: master, nodes, stop };
}

/** Play an alarm now. `volume` is 0..100; `file` is the decoded visitor file for "custom". Returns what stops it. */
export function playAlarm(kind: AlarmKind, volume: number, file: AudioBuffer | null = null): Stop {
  const ctx = audioCtx();
  if (!ctx || kind === "silent" || volume <= 0) return () => {};
  const now = ctx.currentTime + 0.02;
  if (kind === "custom" && file) {
    const bus = alarmBus(ctx, volume, Math.min(CUSTOM_MAX_SECONDS, file.duration));
    const source = ctx.createBufferSource();
    source.buffer = file;
    source.connect(bus.input);
    source.start(now);
    source.stop(now + CUSTOM_MAX_SECONDS);
    return bus.stop;
  }
  if (kind === "custom") return playAlarm("beep", volume);
  if (kind === "beep") {
    const bus = alarmBus(ctx, volume, 1.1);
    for (let i = 0; i < 3; i++) {
      const at = now + i * 0.36;
      bus.nodes.push(tone(ctx, bus.input, 880, at, 0.2, 0.5, "triangle"));
      bus.nodes.push(tone(ctx, bus.input, 1760, at, 0.2, 0.12));
    }
    return bus.stop;
  }
  if (kind === "chime") {
    const bus = alarmBus(ctx, volume, 2.2);
    [523.25, 659.25, 783.99].forEach((frequency, i) => bus.nodes.push(tone(ctx, bus.input, frequency, now + i * 0.28, 1.6, 0.4)));
    return bus.stop;
  }
  const bus = alarmBus(ctx, volume, 2.4);
  for (const at of [now, now + 0.9]) {
    bus.nodes.push(tone(ctx, bus.input, 523.25, at, 1.4, 0.5));
    bus.nodes.push(tone(ctx, bus.input, 1247, at, 0.9, 0.2));
    bus.nodes.push(tone(ctx, bus.input, 2093, at, 0.5, 0.1));
  }
  return bus.stop;
}

let noise: AudioBuffer | null = null;
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  const seconds = 3;
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = white * 0.5 + last * 2.5;
    }
  }
  noise = buffer;
  return buffer;
}

export type Ambient = { setLevel: (volume: number) => void; stop: Stop };

/** Start one looping ambient bed at `volume` (0..100); its level can follow the timer. */
export function startAmbient(kind: AmbientKind, volume: number): Ambient | null {
  const ctx = audioCtx();
  if (!ctx) return null;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const nodes: BiquadFilterNode[] = [];
  const filter = (type: BiquadFilterType, frequency: number, q = 0.7) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    nodes.push(node);
    return node;
  };
  let chain: AudioNode = source;
  if (kind === "rain") {
    chain = chain.connect(filter("highpass", 1800));
    chain = chain.connect(filter("lowpass", 7500));
  } else if (kind === "cafe") {
    chain = chain.connect(filter("lowpass", 900));
    chain = chain.connect(filter("peaking", 350, 1.2));
  } else {
    chain = chain.connect(filter("lowpass", 380));
  }
  chain.connect(gain).connect(ctx.destination);
  source.start();
  const level = Math.max(0.0001, Math.min(0.6, db(volume) * 0.6));
  gain.gain.setTargetAtTime(level, ctx.currentTime, 0.4);
  return {
    setLevel: (next) => gain.gain.setTargetAtTime(next <= 0 ? 0.0001 : Math.min(0.6, db(next) * 0.6), ctx.currentTime, 0.25),
    stop: () => {
      try { gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); } catch {}
      window.setTimeout(() => {
        try { source.stop(); } catch {}
        try { source.disconnect(); } catch {}
        gain.disconnect();
      }, 400);
    },
  };
}
