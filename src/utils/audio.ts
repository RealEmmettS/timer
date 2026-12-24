import { startCafe } from './cafe';

export const settings = ['Muted', 'Alerts', 'Clock', 'Café'] as const;
export type SoundSetting = (typeof settings)[number];
type Alert = 'finish' | 'hour' | 'work' | 'rest' | 'lap';
type Clip = Alert | 'tick' | 'tock';

let setting: SoundSetting = 'Muted';
let context: AudioContext | undefined;
let output: GainNode | undefined;
let cafe: ReturnType<typeof startCafe> | undefined;
const clips = new Map<Clip, Promise<AudioBuffer | undefined>>();
let beat = 0;
let lastTick: AudioBufferSourceNode | undefined;
let lastAlert = -Infinity;

function load(ctx: AudioContext, name: Clip) {
  const cached = clips.get(name);
  if (cached) return cached;
  const request = fetch('/sounds/' + name + '.wav')
    .then(async (response) => {
      if (!response.ok) throw new Error('Unavailable sound');
      return ctx.decodeAudioData(await response.arrayBuffer());
    })
    .catch(() => {
      clips.delete(name);
      return undefined;
    });
  clips.set(name, request);
  return request;
}

// Unlock audio synchronously in the user gesture, before any downloads.
export function prepareAudio() {
  if (setting === 'Muted') return;
  try {
    const Context =
      window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!context) context = new Context({ latencyHint: 'interactive' });
    if (context.state !== 'running') void context.resume().catch(() => {});
    if (!output) {
      output = context.createGain();
      output.connect(context.destination);
    }
    for (const name of ['finish', 'lap', 'work', 'rest', 'hour'] as const) void load(context, name);
    if (setting !== 'Alerts') {
      void load(context, 'tick');
      void load(context, 'tock');
    }
    if (setting === 'Café' && !cafe) cafe = startCafe(context, output);
  } catch {
    // A timer can still run when a device denies audio playback.
  }
}

export function setSound(next: SoundSetting) {
  setting = next;
  if (next !== 'Café') {
    cafe?.stop();
    cafe = undefined;
  }
  if (next === 'Muted') {
    const master = output;
    output = undefined;
    lastTick = undefined;
    beat = 0;
    lastAlert = -Infinity;
    if (master) {
      const now = master.context.currentTime;
      master.gain.setTargetAtTime(0, now, 0.007);
      window.setTimeout(() => {
        master.disconnect();
        if (!output && context?.state === 'running') void context.suspend().catch(() => {});
      }, 80);
    }
  } else prepareAudio();
}

export function playCue(name: Clip) {
  const ctx = context;
  const bus = output;
  const tick = name === 'tick' || name === 'tock';
  if (!ctx || !bus || setting === 'Muted' || (tick && setting === 'Alerts')) return;
  const at = performance.now();
  if (tick && at - lastAlert < 110) return;
  if (!tick) {
    lastAlert = at;
    lastTick?.stop();
    if (name === 'finish') cafe?.duck();
  }
  void load(ctx, name).then((buffer) => {
    if (!buffer || output !== bus || ctx.state !== 'running') return;
    // Never play a late tick after loading, waking or a concurrent alert.
    if (tick && (lastAlert >= at || performance.now() - at > 80)) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(bus);
    source.onended = () => {
      source.disconnect();
      if (lastTick === source) lastTick = undefined;
    };
    if (tick) lastTick = source;
    source.start();
  });
}

export function tickWatch() {
  if (setting === 'Clock' || setting === 'Café') playCue(beat++ % 2 ? 'tock' : 'tick');
}
