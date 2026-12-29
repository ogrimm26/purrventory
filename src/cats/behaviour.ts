import { boneIndex, restPose, type Pose, type RigData } from './rig.ts';

/**
 * What a cat does from moment to moment, as bone poses over time. Everything
 * is continuous: breathing, a tail that swishes as a travelling wave from base
 * to tip, slow drifts of the head, and events (blinks, slow blinks, ear
 * flicks, head tilts, tail-tip flicks) that ease in and out. Light parts (the
 * flower, the scarf's loose end) hang on damped springs, so they lag and
 * settle after every move. The face turns by sliding over the head (rig.ts
 * `turnFace`), so a glance shows without the drawing being tilted about.
 * Worklets: runs on the UI thread.
 */
export type Temper = 'calm' | 'content' | 'alert' | 'annoyed' | 'sleepy';

/**
 * Something the cat does on cue, on top of its idle motion:
 * pet: pushes its head up into the hand and rubs, eyes shut with pleasure;
 * perk: delighted (something came home): a little spring, ears up, a happy wiggle;
 * blink: the slow "I trust you" blink;
 * duck: ears flat, head tucked (just before it drops out of sight);
 * chirp: "mrrp?", a tilt of the head and a small mouth;
 * lick: licks its lips, one side and back (something was finished);
 * yuck: draws back, tongue out, shakes it off (something was thrown out);
 * yawn: head back, a long wide yawn;
 * nod: nearly drops off, then catches itself.
 */
export type CatEventKind = 'pet' | 'perk' | 'blink' | 'duck' | 'chirp' | 'lick' | 'yuck' | 'yawn' | 'nod';
/** A new `id` plays the event once. */
export interface CatEvent {
  id: number;
  kind: CatEventKind;
}
/** How long each event lasts, seconds. */
export const EVENT_S: Record<CatEventKind, number> = { pet: 1.6, perk: 1.6, blink: 1.43, duck: 0.7, chirp: 1, lick: 1.65, yuck: 1.7, yawn: 2.5, nod: 4.1 };
/**
 * What the cat minds, set from outside at any moment: `x`, `y` point from its face to it (−1 to 1, right and down),
 * `on` while it is looking there, `stroke` while a finger strokes it (then x is where on its head the finger is).
 */
export interface Attention {
  x: number;
  y: number;
  on: boolean;
  stroke: boolean;
}
/**
 * What an event asks of the body, each 0 when nothing is asked: head turn (radians) and height (px, down is positive),
 * upper lids, eyes smiling shut from below, ear, tail (wider swing), how far the idle drift gives way, the whole body
 * drawn up (stretch) or down (squash), the glance, the mouth, and the tongue with the side it is on.
 */
export interface Act {
  head: number;
  y: number;
  lid: number;
  joy: number;
  ear: number;
  tail: number;
  busy: number;
  body: number;
  lookX: number;
  lookY: number;
  mouth: number;
  tongue: number;
  side: number;
}
const ACT: (keyof Act)[] = ['head', 'y', 'lid', 'joy', 'ear', 'tail', 'busy', 'body', 'lookX', 'lookY', 'mouth', 'tongue', 'side'];
function noAct(): Act {
  'worklet';
  return { head: 0, y: 0, lid: 0, joy: 0, ear: 0, tail: 0, busy: 0, body: 0, lookX: 0, lookY: 0, mouth: 0, tongue: 0, side: 0 };
}
/** Furthest the face slides over the head, texture px. */
export const TURN_X = 9;
export const TURN_Y = 7;
/** Going to the drawn pose before a drawing takes over, and back to life after it, seconds. */
export const HOLD_S = 0.055;
const LIVE_S = 0.5;

export interface CatState {
  t: number;
  seed: number;
  // events: start time (−1 = idle) and parameters
  blinkAt: number;
  blinkStart: number;
  blinkSlow: boolean;
  earAt: number;
  earStart: number;
  earDouble: boolean;
  tiltAt: number;
  tiltStart: number;
  tiltFrom: number;
  tiltTo: number;
  tiltDur: number;
  tiltHold: number;
  flickAt: number;
  flickStart: number;
  dreamAt: number;
  dreamStart: number;
  sighAt: number;
  lidBase: number;
  lidBaseTo: number;
  lidBaseAt: number;
  // glances: the next idle one, where it goes, and where the face is turned now (springs)
  gazeAt: number;
  gazeX: number;
  gazeY: number;
  lookX: number;
  lookVX: number;
  lookY: number;
  lookVY: number;
  // now and then the weight goes to the other side
  leanAt: number;
  leanTo: number;
  lean: number;
  leanV: number;
  /** how much it is being stroked now (a spring), and the rubbing's own clock */
  petK: number;
  petV: number;
  rub: number;
  // on cue: the last event's id, its start (−1 = none), what it asks for, and what it gets now (follows closely, never steps)
  evId: number;
  evKind: CatEventKind;
  evStart: number;
  want: Act;
  act: Act;
  /** 0 = exactly the drawn pose, 1 = fully alive */
  live: number;
  // springs: angle and velocity
  flower: number;
  flowerV: number;
  scarf: number;
  scarfV: number;
  lastHead: number;
  lastNeck: number;
  // walking
  phase: number;
  /** ground speed while walking, texture px per second (feet don't slide at this speed) */
  speed: number;
  // output: upper lids, eyes smiling shut, the face's slide (texture px), mouth, tongue and its side
  lid: number;
  joy: number;
  faceX: number;
  faceY: number;
  mouth: number;
  tongue: number;
  side: number;
  pose: Pose;
  idx: number[];
}

const B = ['body', 'chest', 'neck', 'head', 'ear', 'flower', 'scarf', 'tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'paw', 'legBN', 'legBF', 'legFN', 'legFF'];

function rnd(s: CatState): number {
  'worklet';
  // mulberry32
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function between(s: CatState, a: number, b: number): number {
  'worklet';
  return a + (b - a) * rnd(s);
}
function smooth(x: number): number {
  'worklet';
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}
function easeOut(x: number): number {
  'worklet';
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return 1 - (1 - c) * (1 - c) * (1 - c);
}
/** Damped spring, a few substeps for stability. Returns [x, v]. */
function spring(x: number, v: number, target: number, freq: number, damp: number, dt: number): [number, number] {
  'worklet';
  const w = 2 * Math.PI * freq;
  const n = 4;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const a = -w * w * (x - target) - 2 * damp * w * v;
    v += a * h;
    x += v * h;
  }
  return [x, v];
}

export function createCat(rig: RigData, seed: number): CatState {
  'worklet';
  const s: CatState = {
    t: 0,
    seed: seed | 0,
    blinkAt: 0,
    blinkStart: -1,
    blinkSlow: false,
    earAt: 0,
    earStart: -1,
    earDouble: false,
    tiltAt: 0,
    tiltStart: -1,
    tiltFrom: 0,
    tiltTo: 0,
    tiltDur: 0.5,
    tiltHold: 1,
    flickAt: 0,
    flickStart: -1,
    dreamAt: 0,
    dreamStart: -1,
    sighAt: 0,
    lidBase: 0,
    lidBaseTo: 0,
    lidBaseAt: 0,
    gazeAt: 0,
    gazeX: 0,
    gazeY: 0,
    lookX: 0,
    lookVX: 0,
    lookY: 0,
    lookVY: 0,
    leanAt: 0,
    leanTo: 0,
    lean: 0,
    leanV: 0,
    petK: 0,
    petV: 0,
    rub: 0,
    evId: 0,
    evKind: 'blink',
    evStart: -1,
    want: noAct(),
    act: noAct(),
    live: 0,
    flower: 0,
    flowerV: 0,
    scarf: 0,
    scarfV: 0,
    lastHead: 0,
    lastNeck: 0,
    phase: 0,
    speed: 0,
    lid: 0,
    joy: 0,
    faceX: 0,
    faceY: 0,
    mouth: 0,
    tongue: 0,
    side: 0,
    pose: restPose(rig.bones.length),
    idx: B.map((n) => boneIndex(rig, n)),
  };
  s.blinkAt = between(s, 1.2, 3.5);
  s.earAt = between(s, 2, 6);
  s.tiltAt = between(s, 3, 7);
  s.flickAt = between(s, 4, 9);
  s.lidBaseAt = between(s, 6, 12);
  s.dreamAt = between(s, 5, 12);
  s.sighAt = between(s, 8, 16);
  s.gazeAt = between(s, 1.5, 4);
  s.leanAt = between(s, 7, 15);
  return s;
}

/** 0 → 1 over `up` seconds, held for `hold`, back to 0 over `down`. */
function swell(u: number, up: number, hold: number, down: number): number {
  'worklet';
  if (u <= 0) return 0;
  if (u < up) return smooth(u / up);
  if (u < up + hold) return 1;
  return 1 - smooth((u - up - hold) / down);
}

/** One ear flick, `x` seconds in: back fast, then an underdamped return. */
function flickAt(x: number): number {
  'worklet';
  if (x < 0) return 0;
  if (x < 0.06) return easeOut(x / 0.06);
  const r = x - 0.06;
  return Math.exp(-r * 11) * Math.cos(r * 26);
}

/** Stroked by `k`: the head pushes up into the hand and rubs along it (`rub`: a clock in seconds), ears loose, tail wide. */
function stroked(w: Act, k: number, rub: number): void {
  'worklet';
  const side = Math.sin((2 * Math.PI * rub) / 0.95);
  w.busy += k;
  w.y -= 5 * k;
  w.body += 0.012 * k; // (SpriteCat stretches the whole cat up as well: more here would leave the canvas)
  w.joy += k;
  w.ear += 0.75 * k;
  w.tail += 0.8 * k;
  w.head += 0.085 * k * side;
  w.lookX += 0.35 * k * side;
  w.lookY -= 0.3 * k;
}

/** What event `kind` asks for, `u` seconds in. */
function perform(kind: CatEventKind, u: number, w: Act): void {
  'worklet';
  if (kind === 'pet') stroked(w, swell(u, 0.1, 0.95, 0.5), u + 0.1);
  else if (kind === 'perk') {
    const dip = swell(u, 0.08, 0, 0.12);
    const up = swell(u - 0.12, 0.13, 0.85, 0.4);
    const wiggle = swell(u - 0.34, 0.12, 0.5, 0.3);
    w.busy = swell(u, 0.08, 1.05, 0.4);
    w.body = 0.022 * up - 0.06 * dip;
    w.y = 3 * dip - 3 * up;
    w.ear = flickAt(u - 0.1) + 0.9 * flickAt(u - 0.4);
    w.joy = swell(u - 0.32, 0.12, 0.7, 0.3);
    w.head = 0.085 * wiggle * Math.sin((2 * Math.PI * (u - 0.34)) / 0.42);
    w.lookY = -0.35 * up;
    w.tail = up;
  } else if (kind === 'blink') w.joy = swell(u, 0.38, 0.55, 0.5);
  else if (kind === 'duck') {
    w.busy = swell(u, 0.1, 0.35, 0.25);
    w.y = 7 * w.busy;
    w.lid = 0.45 * w.busy;
    w.ear = 1.7 * w.busy; // folded flat
  } else if (kind === 'chirp') {
    w.busy = swell(u, 0.12, 0.45, 0.35);
    w.head = -0.12 * w.busy;
    w.y = -3 * w.busy;
    w.lookY = -0.4 * w.busy;
    w.mouth = 0.5 * swell(u - 0.1, 0.07, 0.12, 0.13);
    w.ear = flickAt(u) + 0.8 * flickAt(u - 0.32);
    w.body = 0.02 * w.busy;
  } else if (kind === 'lick') {
    // round the lips once, from one side to the other and back, the head following the tongue a little
    const out = swell(u - 0.22, 0.12, 0.72, 0.14);
    w.busy = swell(u, 0.15, 1, 0.4);
    w.side = -Math.cos((2 * Math.PI * (u - 0.22)) / 0.98) * out;
    w.tongue = out;
    w.joy = 0.95 * swell(u - 0.3, 0.2, 0.8, 0.3);
    w.head = 0.05 * w.side;
    w.lookX = 0.25 * w.side;
    w.y = -2 * w.busy;
    w.tail = 0.6 * w.busy;
  } else if (kind === 'yuck') {
    // back and away with its eyes shut tight, "bleh", then three quick shakes of the head
    const back = swell(u, 0.14, 0.55, 0.3);
    const shake = swell(u - 0.85, 0.06, 0.32, 0.22);
    const turn = Math.sin((2 * Math.PI * (u - 0.85)) / 0.21);
    w.busy = swell(u, 0.12, 1.1, 0.35);
    w.head = -0.09 * back + 0.05 * shake * turn;
    w.y = 4 * back;
    w.lookX = -0.55 * back + 0.75 * shake * turn;
    w.lookY = -0.35 * back;
    w.lid = Math.max(swell(u - 0.04, 0.12, 0.62, 0.2), shake);
    w.ear = 1.5 * back + 0.5 * shake * turn;
    w.tongue = swell(u - 0.24, 0.09, 0.32, 0.12);
    w.body = -0.02 * back;
    w.tail = 0.5 * back;
  } else if (kind === 'yawn') {
    const wide = swell(u - 0.25, 0.55, 0.6, 0.32);
    w.busy = swell(u, 0.4, 1.3, 0.6);
    w.mouth = wide;
    w.tongue = 0.25 * wide;
    w.lid = swell(u - 0.2, 0.45, 0.95, 0.45);
    w.head = -0.1 * wide;
    w.y = -5 * wide + 2 * swell(u - 1.6, 0.2, 0.1, 0.4);
    w.lookY = -0.7 * wide;
    w.ear = 1.1 * wide;
    w.body = 0.03 * wide - 0.015 * swell(u - 1.6, 0.2, 0.1, 0.4);
  } else {
    // nod: the head sinks in two goes, then up with a start
    const down = 0.55 * swell(u, 0.9, 1.75, 0.13) + 0.45 * swell(u - 1.15, 0.8, 0.7, 0.13);
    const start = swell(u - 2.68, 0.1, 0.25, 0.4);
    w.busy = swell(u, 0.4, 2.8, 0.5);
    w.y = 11 * down - 4 * start;
    w.head = 0.13 * down - 0.03 * start;
    w.lookY = 0.6 * down;
    w.lid = Math.min(1, 1.15 * down) + swell(u - 3.05, 0.07, 0.03, 0.13);
    w.ear = 0.8 * down + flickAt(u - 2.72);
    w.body = -0.025 * down + 0.02 * start;
  }
}

/** Ease the whole pose towards the drawing itself (every bone at rest), so a drawn frame can take over unseen. */
function settle(s: CatState, d: number, hold: boolean): void {
  'worklet';
  s.live = hold ? Math.max(0, s.live - d / HOLD_S) : Math.min(1, s.live + d / LIVE_S);
  if (s.live === 0) s.evStart = -1; // whatever was playing is over, not paused until afterwards
  const k = smooth(s.live);
  if (k >= 1) return;
  const p = s.pose;
  for (let i = 0; i < p.rot.length; i++) {
    p.rot[i] *= k;
    p.tx[i] *= k;
    p.ty[i] *= k;
    p.sx[i] = 1 + (p.sx[i] - 1) * k;
    p.sy[i] = 1 + (p.sy[i] - 1) * k;
  }
  s.lid *= k;
  s.joy *= k;
  s.faceX *= k;
  s.faceY *= k;
  s.mouth *= k;
  s.tongue *= k;
}

/**
 * Advance the cat by dt seconds. `ev`: play this event if its id is new. `hold`: go to the drawn pose and stay there.
 * `mind`: what it is looking at, or the finger that strokes it.
 */
export function stepCat(s: CatState, dt: number, temper: Temper, ev: CatEvent | null = null, hold = false, mind: Attention | null = null): void {
  'worklet';
  const d = Math.min(dt, 0.05);
  s.t += d;
  const t = s.t;
  const p = s.pose;
  const sleepy = temper === 'sleepy';
  const alert = temper === 'alert' || temper === 'annoyed';

  // what the running event and the stroking hand ask for (every event starts and ends at nothing)
  if (ev && ev.id !== s.evId) {
    s.evId = ev.id;
    s.evKind = ev.kind;
    s.evStart = t;
  }
  const w = s.want;
  for (let i = 0; i < ACT.length; i++) w[ACT[i]] = 0;
  if (s.evStart >= 0) {
    const u = t - s.evStart;
    perform(s.evKind, u, w);
    if (u > EVENT_S[s.evKind]) s.evStart = -1;
  }
  const hand = !!mind && mind.stroke && !sleepy;
  [s.petK, s.petV] = spring(s.petK, s.petV, hand ? 1 : 0, hand ? 3.4 : 1.7, hand ? 0.6 : 0.95, d);
  if (hand) s.rub += d;
  else if (s.petK < 0.01) s.rub = 0;
  if (s.petK > 0.002) stroked(w, Math.min(1.12, s.petK) * (1 - w.joy), s.rub);
  // a new event may cut an old one short: everything follows its curve a moment behind, so nothing jumps
  const near = 1 - Math.exp(-d * 32);
  const quick = 1 - Math.exp(-d * 60); // ears are quick
  const act = s.act;
  for (let i = 0; i < ACT.length; i++) {
    const c = ACT[i];
    act[c] += (w[c] - act[c]) * (c === 'ear' ? quick : near);
  }

  const [iBody, iChest, iNeck, iHead, iEar, iFlower, iScarf] = s.idx;
  const iPaw = s.idx[13];

  // where it looks: at what it was shown, else a glance of its own now and then (never on a beat), else at you
  if (t >= s.gazeAt) {
    const away = s.gazeX === 0 && s.gazeY === 0 && rnd(s) < 0.8;
    s.gazeX = away ? (rnd(s) < 0.5 ? -1 : 1) * between(s, 0.35, 0.9) : 0;
    s.gazeY = away ? between(s, -0.45, 0.5) : 0;
    s.gazeAt = t + (away ? between(s, 0.7, alert ? 1.6 : 2.4) : between(s, alert ? 1.5 : 2.5, alert ? 5 : 8));
  }
  const shown = !!mind && mind.on && !sleepy;
  const calmly = sleepy ? 0 : 1 - 0.8 * Math.min(1, act.busy);
  const toX = shown ? mind.x : s.gazeX * calmly;
  const toY = shown ? mind.y : s.gazeY * calmly;
  [s.lookX, s.lookVX] = spring(s.lookX, s.lookVX, toX, shown ? 2.9 : 1.9, 0.82, d);
  [s.lookY, s.lookVY] = spring(s.lookY, s.lookVY, toY, shown ? 2.9 : 1.9, 0.82, d);
  const lookX = Math.max(-1.15, Math.min(1.15, s.lookX + act.lookX));
  const lookY = Math.max(-1.15, Math.min(1.15, s.lookY + act.lookY));

  // breathing: ~23 breaths a minute awake, slower and deeper asleep
  const br = sleepy ? 3.6 : 2.6;
  const breath = Math.sin((2 * Math.PI * t) / br);
  const inhale = 0.5 + 0.5 * breath;
  // now and then a deeper breath (a sigh), one cycle long
  let deep = 1;
  if (t >= s.sighAt) {
    const u = (t - s.sighAt) / br;
    if (u < 1) deep = 1 + 0.9 * Math.sin(Math.PI * u);
    else s.sighAt = t + between(s, sleepy ? 10 : 14, sleepy ? 20 : 30);
  }
  p.sy[iChest] = 1 + (sleepy ? 0.03 : 0.011) * breath * deep;
  p.sx[iChest] = 1 + (sleepy ? 0.015 : 0.007) * breath * deep;
  // slow weight shift
  if (t >= s.leanAt) {
    s.leanTo = sleepy || s.leanTo !== 0 ? 0 : (rnd(s) < 0.5 ? -1 : 1) * between(s, 0.012, 0.022);
    s.leanAt = t + between(s, 6, 16);
  }
  [s.lean, s.leanV] = spring(s.lean, s.leanV, s.leanTo, 0.9, 0.8, d);
  p.rot[iBody] = 0.006 * Math.sin((2 * Math.PI * t) / 9.3) + 0.003 * Math.sin((2 * Math.PI * t) / 5.1 + 1.3) + s.lean;
  // drawn up tall or squashed down, from the feet, keeping its volume
  p.sy[iBody] = 1 + (sleepy ? 0.3 : 1) * act.body;
  p.sx[iBody] = 1 - (sleepy ? 0.3 : 1) * 0.7 * act.body;

  // head: slow drift + the odd curious tilt
  let head = (sleepy ? 0.25 : 1) * (0.018 * Math.sin((2 * Math.PI * t) / 7.7) + 0.01 * Math.sin((2 * Math.PI * t) / 3.3 + 0.7));
  if (s.tiltStart < 0 && t >= s.tiltAt && !sleepy) {
    s.tiltStart = t;
    s.tiltFrom = 0;
    s.tiltTo = (rnd(s) < 0.5 ? -1 : 1) * between(s, 0.07, alert ? 0.1 : 0.17);
    s.tiltDur = between(s, 0.35, 0.6);
    s.tiltHold = between(s, 0.9, 2.6);
  }
  if (s.tiltStart >= 0) {
    const u = t - s.tiltStart;
    const back = s.tiltDur * 1.4;
    let k;
    if (u < s.tiltDur) k = smooth(u / s.tiltDur);
    else if (u < s.tiltDur + s.tiltHold) k = 1;
    else k = 1 - smooth((u - s.tiltDur - s.tiltHold) / back);
    head += s.tiltTo * k;
    if (u > s.tiltDur + s.tiltHold + back) {
      s.tiltStart = -1;
      s.tiltAt = t + between(s, 4, 10);
    }
  }
  head = head * (1 - 0.7 * act.busy) + (sleepy ? 0.4 : 1) * act.head + 0.045 * lookX;
  p.rot[iHead] = head;
  p.tx[iHead] = 2.5 * lookX;
  p.ty[iHead] = (sleepy ? -1.4 : -0.8) * inhale * deep + act.y + 2 * lookY; // the head rides the breath a little
  if (iNeck >= 0) p.rot[iNeck] = 0.25 * head;
  s.faceX = TURN_X * lookX;
  s.faceY = TURN_Y * lookY;

  // ear: flicks (back fast, spring forward), sometimes twice
  let ear = 0;
  if (s.earStart < 0 && t >= s.earAt && s.evStart < 0) {
    s.earStart = t;
    s.earDouble = rnd(s) < 0.3;
  }
  if (s.earStart >= 0) {
    const u = t - s.earStart;
    // a flick turns the ear outwards, then it springs back
    ear = flickAt(u) + (s.earDouble ? 0.8 * flickAt(u - 0.34) : 0);
    if (u > (s.earDouble ? 1.1 : 0.8)) {
      s.earStart = -1;
      s.earAt = t + between(s, alert ? 1.5 : 3, alert ? 4 : 9);
    }
  }
  ear += act.ear;
  if (iEar >= 0) {
    // a solid turn about the ear's base, no squashing (that read as warping)
    p.rot[iEar] = 0.11 * ear + 0.012 * Math.sin((2 * Math.PI * t) / 4.4);
    p.tx[iEar] = -1.6 * lookX; // behind the face, so it goes the other way as the head turns
  }

  // flower and scarf end: springs pushed by the head's and neck's motion
  const headV = (head - s.lastHead) / Math.max(d, 1e-3);
  s.lastHead = head;
  [s.flower, s.flowerV] = spring(s.flower, s.flowerV, -headV * 0.05, 3.2, 0.3, d);
  if (iFlower >= 0) p.rot[iFlower] = Math.max(-0.05, Math.min(0.05, s.flower));
  if (iScarf >= 0) {
    const neckNow = (iNeck >= 0 ? p.rot[iNeck] : 0) + p.rot[iBody];
    const neckV = (neckNow - s.lastNeck) / Math.max(d, 1e-3);
    s.lastNeck = neckNow;
    [s.scarf, s.scarfV] = spring(s.scarf, s.scarfV - neckV * 0.06, 0.015 * breath, 1.6, 0.18, d);
    p.rot[iScarf] = s.scarf;
  }

  // asleep: little dream twitches of the paw
  if (iPaw >= 0) {
    let tw = 0;
    if (sleepy && s.dreamStart < 0 && t >= s.dreamAt) s.dreamStart = t;
    if (s.dreamStart >= 0) {
      const u = t - s.dreamStart;
      // two or three quick pulses
      tw = u < 0.75 ? Math.max(0, Math.sin(u * Math.PI * 4)) * Math.exp(-u * 2.5) : 0;
      if (u > 0.9) {
        s.dreamStart = -1;
        s.dreamAt = t + between(s, 7, 16);
      }
    }
    p.rot[iPaw] = -0.07 * tw;
  }

  // tail: a travelling wave from base to tip; calm = slow and wide, annoyed = quick lashes
  const T = sleepy ? 7 : temper === 'annoyed' ? 1.1 : alert ? 2.4 : 4.4;
  const amp = (sleepy ? 0.35 : temper === 'annoyed' ? 1.6 : 1) * (1 + act.tail);
  const A = [0.02, 0.035, 0.05, 0.07, 0.1, 0.13];
  // a slow second wave keeps it from looking mechanical
  const w2 = Math.sin((2 * Math.PI * t) / 11.3);
  // tail-tip flick: a quick curl and release
  let flick = 0;
  if (s.flickStart < 0 && t >= s.flickAt) s.flickStart = t;
  if (s.flickStart >= 0) {
    const u = t - s.flickStart;
    flick = u < 0.12 ? easeOut(u / 0.12) : Math.exp(-(u - 0.12) * 6) * Math.cos((u - 0.12) * 14);
    if (u > 1) {
      s.flickStart = -1;
      s.flickAt = t + between(s, sleepy ? 8 : 3, sleepy ? 16 : 9);
    }
  }
  let nT = 0;
  while (nT < 6 && s.idx[7 + nT] >= 0) nT++;
  for (let i = 0; i < nT; i++) {
    const bi = s.idx[7 + i];
    // the flick lives in the last two pieces of the tail
    const tip = i >= nT - 2 ? 0.22 * (i - (nT - 3)) : 0;
    p.rot[bi] = amp * A[i + (6 - nT)] * (Math.sin((2 * Math.PI * t) / T - i * 0.65) + 0.35 * w2) + tip * flick;
  }

  // eyes: blinks (quick, or the slow "I trust you" blink), and a resting lid that drifts
  if (t >= s.lidBaseAt) {
    s.lidBaseTo = sleepy ? between(s, 0.35, 0.6) : temper === 'content' ? between(s, 0, 0.12) : 0; // awake with half-shut eyes it looked cross
    s.lidBaseAt = t + between(s, 5, 12);
  }
  s.lidBase += (s.lidBaseTo - s.lidBase) * Math.min(1, d * 1.2);
  let blink = 0;
  if (s.blinkStart < 0 && t >= s.blinkAt) {
    s.blinkStart = t;
    s.blinkSlow = rnd(s) < (temper === 'content' ? 0.45 : alert ? 0.05 : 0.22);
  }
  if (s.blinkStart >= 0) {
    const u = t - s.blinkStart;
    const [down, hold, up] = s.blinkSlow ? [0.38, 0.55, 0.5] : [0.07, 0.05, 0.13];
    if (u < down) blink = smooth(u / down);
    else if (u < down + hold) blink = 1;
    else blink = 1 - smooth((u - down - hold) / up);
    if (u > down + hold + up) {
      s.blinkStart = -1;
      s.blinkAt = t + (rnd(s) < 0.15 ? 0.25 : between(s, alert ? 2 : 2.5, alert ? 5 : 6.5)); // sometimes a double blink
    }
  }
  s.joy = sleepy ? 0 : Math.min(1, act.joy);
  if (s.blinkSlow) {
    // the slow "I trust you" blink is a smile: shut from below (from above, half way looks haughty)
    s.joy = Math.max(s.joy, blink * (1 - Math.min(1, act.busy))); // not in the middle of something else
    blink = 0;
  }
  s.lid = Math.min(1, Math.max(s.lidBase, blink, act.lid) * (1 - s.joy));
  s.mouth = act.mouth;
  s.tongue = act.tongue;
  s.side = act.side;
  settle(s, d, hold);
}

/** Walk gait: strides a second, leg swing (radians each way), stance share of the cycle, leg length (px). */
const STRIDES = 2.7;
const SWING = 0.38;
const STANCE = 0.56;
const LEG = 46;
/** Ground speed of the walk, texture px per second (move the walking cat at this × its scale). */
export const WALK_SPEED = (LEG * 2 * SWING * STRIDES) / STANCE;

/**
 * Walking: a four-beat walk (back-near, front-near, back-far, front-far a
 * quarter cycle apart). Each leg pushes back steadily while planted and swings
 * forward, lifted, the rest of the time. The body dips twice a stride, the
 * head bobs a beat behind it, the tail sways, and the eyes still blink.
 * `s.speed` is the ground speed that keeps planted feet from sliding.
 */
export function stepWalk(s: CatState, dt: number): void {
  'worklet';
  const d = Math.min(dt, 0.05);
  s.t += d;
  s.phase += d * STRIDES;
  const t = s.t;
  const ph = s.phase;
  const p = s.pose;
  const iBody = s.idx[0];
  const iChest = s.idx[1];
  const iNeck = s.idx[2];
  const iHead = s.idx[3];
  const iEar = s.idx[4];
  const iFlower = s.idx[5];
  const iScarf = s.idx[6];
  const TAU = 2 * Math.PI;

  const legs = [s.idx[14], s.idx[16], s.idx[15], s.idx[17]]; // back-near, front-near, back-far, front-far
  for (let k = 0; k < 4; k++) {
    const bi = legs[k];
    if (bi < 0) continue;
    let u = ph + k * 0.25;
    u = u - Math.floor(u);
    let a;
    let lift = 0;
    if (u < STANCE) {
      a = -SWING + (2 * SWING * u) / STANCE; // planted: the foot travels back (positive turns it back)
    } else {
      const v = (u - STANCE) / (1 - STANCE);
      a = SWING - 2 * SWING * smooth(v);
      lift = Math.sin(Math.PI * v);
    }
    p.rot[bi] = a;
    p.sy[bi] = 1 - 0.16 * lift;
  }
  s.speed = WALK_SPEED;

  // body: dips at each footfall, rolls a little
  const dip = 0.5 + 0.5 * Math.cos(TAU * 2 * ph);
  p.ty[iBody] = 2.4 * dip - 1.2;
  p.rot[iBody] = 0.012 * Math.sin(TAU * ph);
  if (iChest >= 0) p.sy[iChest] = 1 + 0.006 * Math.sin(TAU * t / 1.9);
  // head: bobs a beat behind the body, slight nod
  const head = 0.028 * Math.sin(TAU * ph - 0.9) + 0.012 * Math.sin(TAU * t / 5.3);
  p.rot[iHead] = head;
  p.ty[iHead] = 1.4 * Math.sin(TAU * 2 * ph - 1.1);
  if (iNeck >= 0) p.rot[iNeck] = 0.3 * head;
  if (iEar >= 0) p.rot[iEar] = 0.02 * Math.sin(TAU * 2 * ph - 1.6);

  // springs: flower and scarf end
  const headV = (head - s.lastHead) / Math.max(d, 1e-3);
  s.lastHead = head;
  [s.flower, s.flowerV] = spring(s.flower, s.flowerV, -headV * 0.05 - 0.01, 3.2, 0.3, d);
  if (iFlower >= 0) p.rot[iFlower] = Math.max(-0.05, Math.min(0.05, s.flower));
  const bodyV = (p.ty[iBody] - s.lastNeck) / Math.max(d, 1e-3);
  s.lastNeck = p.ty[iBody];
  [s.scarf, s.scarfV] = spring(s.scarf, s.scarfV, -0.06 - bodyV * 0.004, 2.2, 0.2, d); // trails back as it walks
  if (iScarf >= 0) p.rot[iScarf] = s.scarf;

  // tail: carried up, swaying with the stride, the tip lagging
  for (let i = 0; i < 6; i++) {
    const bi = s.idx[7 + i];
    if (bi < 0) continue;
    p.rot[bi] = (0.025 + 0.012 * i) * Math.sin(TAU * ph - i * 0.55) + 0.02 * Math.sin(TAU * t / 3.7 - i * 0.4);
  }

  // blinks
  let blink = 0;
  if (s.blinkStart < 0 && t >= s.blinkAt) {
    s.blinkStart = t;
    s.blinkSlow = false;
  }
  if (s.blinkStart >= 0) {
    const u = t - s.blinkStart;
    if (u < 0.07) blink = smooth(u / 0.07);
    else if (u < 0.12) blink = 1;
    else blink = 1 - smooth((u - 0.12) / 0.13);
    if (u > 0.25) {
      s.blinkStart = -1;
      s.blinkAt = t + between(s, 2, 4.5);
    }
  }
  s.lid = blink;
}
