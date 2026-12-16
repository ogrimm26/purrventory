import { boneIndex, restPose, type Pose, type RigData } from './rig';

/**
 * What a cat does from moment to moment, as bone poses over time. Everything
 * is continuous: breathing, a tail that swishes as a travelling wave from base
 * to tip, slow drifts of the head, and events (blinks, slow blinks, ear
 * flicks, head tilts, tail-tip flicks) that ease in and out. Light parts (the
 * flower, the scarf's loose end) hang on damped springs, so they lag and
 * settle after every move. Worklets: runs on the UI thread.
 */
export type Temper = 'calm' | 'content' | 'alert' | 'annoyed' | 'sleepy';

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
  // output
  lid: number;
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
    flower: 0,
    flowerV: 0,
    scarf: 0,
    scarfV: 0,
    lastHead: 0,
    lastNeck: 0,
    phase: 0,
    speed: 0,
    lid: 0,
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
  return s;
}

/** Advance the cat by dt seconds. */
export function stepCat(s: CatState, dt: number, temper: Temper): void {
  'worklet';
  const d = Math.min(dt, 0.05);
  s.t += d;
  const t = s.t;
  const p = s.pose;
  const [iBody, iChest, iNeck, iHead, iEar, iFlower, iScarf] = s.idx;
  const iPaw = s.idx[13];
  const sleepy = temper === 'sleepy';
  const alert = temper === 'alert' || temper === 'annoyed';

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
  p.sy[iChest] = 1 + (sleepy ? 0.024 : 0.011) * breath * deep;
  p.sx[iChest] = 1 + (sleepy ? 0.012 : 0.007) * breath * deep;
  // slow weight shift
  p.rot[iBody] = 0.006 * Math.sin((2 * Math.PI * t) / 9.3) + 0.003 * Math.sin((2 * Math.PI * t) / 5.1 + 1.3);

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
  p.rot[iHead] = head;
  p.ty[iHead] = (sleepy ? -1.4 : -0.8) * inhale * deep; // the head rides the breath a little
  if (iNeck >= 0) p.rot[iNeck] = 0.25 * head;

  // ear: flicks (back fast, spring forward), sometimes twice
  let ear = 0;
  if (s.earStart < 0 && t >= s.earAt) {
    s.earStart = t;
    s.earDouble = rnd(s) < 0.3;
  }
  if (s.earStart >= 0) {
    const u = t - s.earStart;
    const one = (x: number) => {
      'worklet';
      if (x < 0) return 0;
      if (x < 0.06) return easeOut(x / 0.06);
      // underdamped return
      const r = x - 0.06;
      return Math.exp(-r * 11) * Math.cos(r * 26);
    };
    // a flick turns the ear outwards and sideways (narrower), then it springs back
    ear = one(u) + (s.earDouble ? 0.8 * one(u - 0.34) : 0);
    if (u > (s.earDouble ? 1.1 : 0.8)) {
      s.earStart = -1;
      s.earAt = t + between(s, alert ? 1.5 : 3, alert ? 4 : 9);
    }
  }
  if (iEar >= 0) {
    // a solid turn about the ear's base, no squashing (that read as warping)
    p.rot[iEar] = 0.11 * ear + 0.012 * Math.sin((2 * Math.PI * t) / 4.4);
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
  const amp = sleepy ? 0.35 : temper === 'annoyed' ? 1.6 : 1;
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
    s.lidBaseTo = sleepy ? between(s, 0.35, 0.6) : temper === 'content' ? between(s, 0.12, 0.38) : alert ? 0 : between(s, 0, 0.18);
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
  s.lid = Math.max(s.lidBase, blink);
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
