import { LATE, type Sfx } from './soundRules.ts';

/**
 * Plays the sounds in a browser, by Web Audio: they start at once, overlap, change pitch, and leave the person's music
 * and the lock screen alone. Browsers allow sound only from a touch on, so the first touch starts it and fetches the
 * files. Anything that goes wrong is silence, never an error.
 */
type Files = Record<Sfx, unknown>;
interface Voice {
  name: Sfx;
  src: AudioBufferSourceNode;
  gain: GainNode;
  from: number;
  to: number;
}

const VOICES = 4;
/** A purr that goes on: the next one comes in under the last one's fading end, s. */
const SEAM = 0.35;
/** After a file couldn't be fetched, none is asked for again for this long, ms. */
const RETRY = 30000;

let files: Files | null = null;
let wanted = false;
let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
let voices: Voice[] = [];
const fetched: Partial<Record<Sfx, Promise<ArrayBuffer>>> = {};
const decoding: Partial<Record<Sfx, Promise<AudioBuffer>>> = {};
const ready: Partial<Record<Sfx, AudioBuffer>> = {};
let quietUntil = -Infinity;
const nothing = () => {};

/** The bundle gives a file's address as text ('/purrventory/assets/…'; in the demo 'assets/…', which its <base> completes). */
const addressOf = (file: unknown) => (typeof file === 'string' ? file : (file as { uri: string }).uri);

function get(name: Sfx): Promise<ArrayBuffer> {
  if (!fetched[name] && performance.now() < quietUntil) return Promise.reject(new Error('no signal'));
  return (fetched[name] ??= fetch(addressOf(files![name])).then(
    (r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.arrayBuffer();
    },
  ).catch((e) => {
    delete fetched[name]; // no signal: asked for again, but not at every tap
    quietUntil = performance.now() + RETRY;
    throw e;
  }));
}

function decode(c: AudioContext, name: Sfx): Promise<AudioBuffer> {
  return (decoding[name] ??= get(name)
    .then((data) => c.decodeAudioData(data))
    .then((b) => (ready[name] = b))
    .catch((e) => {
      delete decoding[name];
      delete fetched[name];
      throw e;
    }));
}

function start(): AudioContext {
  if (ctx) return ctx;
  // iPhone: mix with the music that is on, and keep quiet when the phone is on silent
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'ambient';
  const c = new AudioContext();
  // a limiter for when several play at once. It makes everything 1.7 dB louder by itself, so that is taken off first.
  const level = c.createGain();
  level.gain.value = 0.82;
  const limit = c.createDynamicsCompressor();
  limit.threshold.value = -3;
  limit.knee.value = 0;
  limit.ratio.value = 20;
  limit.attack.value = 0.002;
  limit.release.value = 0.1;
  level.connect(limit);
  limit.connect(c.destination);
  out = level;
  return (ctx = c);
}

/** Stopped by the browser (hidden, a phone call), or not started yet. */
const wake = (c: AudioContext) => (c.state === 'running' ? Promise.resolve() : c.resume());

function touched(e: Event) {
  if (!wanted || !files) return;
  try {
    for (const name of Object.keys(files) as Sfx[]) if (!ready[name]) get(name).catch(nothing);
    if (e.type === 'pointerdown' && !ctx) return; // too early for the browser: the finger has to come up first
    const c = start();
    wake(c).catch(nothing);
    for (const name of Object.keys(files) as Sfx[]) if (!ready[name]) decode(c, name).catch(nothing);
  } catch {
    /* no sound here */
  }
}

/** Fades out in a few ms, so it doesn't click. */
function hush(v: Voice) {
  v.gain.gain.cancelScheduledValues(0);
  v.gain.gain.setTargetAtTime(0, ctx!.currentTime, 0.008);
  v.src.stop(ctx!.currentTime + 0.05);
}

function sing(c: AudioContext, name: Sfx, buffer: AudioBuffer, rate: number) {
  const now = c.currentTime;
  voices = voices.filter((v) => v.to > now);
  let from = now;
  if (name === 'purr') {
    const last = voices.filter((v) => v.name === 'purr').at(-1);
    if (last && last.from > now) return; // the next one is waiting already
    if (last) from = Math.max(now, last.to - SEAM);
  }
  if (name.startsWith('mrrp')) {
    // one mouth: it stops purring to say something
    voices.filter((v) => v.name === 'purr').forEach(hush);
    voices = voices.filter((v) => v.name !== 'purr');
  }
  while (voices.length >= VOICES) hush(voices.shift()!);
  const src = c.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const gain = c.createGain();
  if (from > now) {
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(1, from + SEAM);
  }
  src.connect(gain);
  gain.connect(out!);
  src.onended = () => gain.disconnect();
  src.start(from);
  voices.push({ name, src, gain, from, to: from + buffer.duration / rate });
}

export function setUp(sources: Files) {
  files = sources;
  if (typeof window === 'undefined') return;
  for (const kind of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(kind, touched, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') {
      stop();
      ctx.suspend().catch(nothing);
    } else if (wanted) wake(ctx).catch(nothing);
  });
}

function stop() {
  try {
    voices.forEach(hush);
  } catch {
    /* already over */
  }
  voices = [];
}

/** The switch in Settings: off stops what is playing. */
export function allow(on: boolean) {
  if (wanted && !on) stop();
  wanted = on;
}

/** `patience`: how late it may still come, ms. */
export function play(name: Sfx, rate = 1, patience = LATE) {
  if (!wanted || !files || document.visibilityState === 'hidden') return;
  try {
    const asked = performance.now();
    const c = start();
    const buffer = ready[name];
    if (buffer && c.state === 'running') return sing(c, name, buffer, rate);
    Promise.all([decode(c, name), wake(c)])
      .then(([b]) => {
        if (wanted && c.state === 'running' && performance.now() - asked <= patience) sing(c, name, b, rate);
      })
      .catch(nothing);
  } catch {
    /* a sound is a nicety */
  }
}
