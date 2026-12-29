import { BIN_BOX, CLIMB, TINT, type Art, type Food, type Sprite } from './sparkArt.ts';
import { RUN } from './soundRules.ts';

/**
 * What flies where when something happens to food: no screen in here, so tests/spark.test.ts can check it all, and the
 * browser and the phones play the very same thing (burst.web.tsx, burst.tsx).
 *
 * A moment is a cast of small pictures around one spot. Each has a move, a pure function of time, and every move
 * begins at once, ends with nothing left on screen and only ever turns, scales, shifts or fades.
 */
export interface Actor {
  art: Art;
  w: number;
  h: number;
  /** ms after the moment began */
  at: number;
  ms: number;
  move: Move;
  /** what it turns and grows around, as parts of its box; its middle if not said */
  pivot?: [number, number];
}
export interface Pose {
  x: number;
  y: number;
  turn: number;
  sx: number;
  sy: number;
  seen: number;
}
/** `toss`: thrown, slowed by the air, pulled down (pt, s). `keys`: posed at a few times and eased from one to the next. */
export type Move = ({ kind: 'toss'; vx: number; vy: number; fall: number; turn: number; spin: number; grow: number } | { kind: 'keys'; t: number[]; pose: Partial<Pose>[] }) & {
  /** where it starts, beside the spot */
  x?: number;
  y?: number;
};

const AIR = 4.2; // how fast the air slows a spark down, per s

/** One of Reanimated's shared values, as far as a move needs it. */
export interface Clock {
  value: number;
}
/** Reanimated's withTiming starts and ends gently; this turns its 0 to 1 back into plain time, so one clock can drive many moves. */
export function evenly(p: number): number {
  'worklet';
  return p < 0.5 ? Math.sqrt(Math.max(0, p) / 2) : 1 - Math.sqrt(Math.max(0, 1 - p) / 2);
}

/** Where an actor is, `ms` into its own move. */
export function poseOf(move: Move, ms: number, life: number): Pose {
  'worklet';
  const t = Math.min(life, Math.max(0, ms));
  if (move.kind === 'toss') {
    const s = t / 1000;
    const flown = (1 - Math.exp(-AIR * s)) / AIR;
    // pops up a little too big, sits, and shrinks away at the end: a sticker never fades
    const inn = Math.min(1, t / 110);
    const out = Math.min(1, Math.max(0, (life - t) / (life * 0.34)));
    const scale = (0.45 + 0.55 * inn + 0.28 * Math.sin(Math.PI * inn)) * (1 - (1 - out) * (1 - out)) * (1 + (move.grow * t) / life);
    return { x: (move.x ?? 0) + move.vx * flown, y: (move.y ?? 0) + move.vy * flown + 0.5 * move.fall * s * s, turn: move.turn + move.spin * flown, sx: scale, sy: scale, seen: t >= life ? 0 : 1 };
  }
  const { t: at, pose } = move;
  let i = 0;
  while (i < at.length - 2 && t >= at[i + 1]) i++;
  const span = at[i + 1] - at[i];
  const k = span > 0 ? Math.min(1, Math.max(0, (t - at[i]) / span)) : 1;
  const e = k * k * (3 - 2 * k);
  const a = pose[i];
  const b = pose[i + 1];
  const mix = (p: number | undefined, q: number | undefined, rest: number, f: number) => {
    const from = p ?? rest;
    return from + ((q ?? rest) - from) * f;
  };
  return {
    x: (move.x ?? 0) + mix(a.x, b.x, 0, k), // sideways at an even pace, so with an eased height it makes an arc
    y: (move.y ?? 0) + mix(a.y, b.y, 0, e),
    turn: mix(a.turn, b.turn, 0, k),
    sx: mix(a.sx, b.sx, 1, e),
    sy: mix(a.sy, b.sy, 1, e),
    seen: mix(a.seen, b.seen, 1, k),
  };
}

/** A browser plays keyframes: the pose every `step` ms, straight from one to the next. */
export function framesOf(a: Actor, step = 24): { offset: number; pose: Pose }[] {
  const n = Math.max(2, Math.ceil(a.ms / step));
  const marks = new Set(Array.from({ length: n + 1 }, (_, i) => i / n));
  if (a.move.kind === 'keys') a.move.t.forEach((t) => marks.add(Math.min(1, Math.max(0, t / a.ms)))); // a clap must land exactly
  return [...marks].sort((x, y) => x - y).map((offset) => ({ offset, pose: poseOf(a.move, offset * a.ms, a.ms) }));
}

// ------------------------------------------------------------------ the moments

export type Kind = 'added' | 'landed' | 'saved' | 'undone' | 'basket' | 'chosen' | 'drip' | 'dust' | 'crumbs' | 'feast' | 'hello';

interface Recipe {
  cast: Sprite[];
  tints: string[];
  size: [number, number];
  /** pt/s */
  speed: [number, number];
  /** degrees, 0 to the right, -90 up */
  arc: [number, number];
  fall: number;
  ms: [number, number];
  grow?: number;
}
const { pink, rose, orange, yellow, green, sky, violet, cream, toast } = TINT;
const UP: [number, number] = [-165, -15];
const RECIPES: Record<Kind, Recipe> = {
  /** all eaten: the big one */
  feast: { cast: ['paw', 'star', 'heart', 'star', 'fish', 'paw', 'heart', 'sparkle', 'star', 'paw', 'heart', 'sparkle'], tints: [pink, yellow, rose, green, orange, violet, pink, cream, sky, orange, rose, yellow], size: [19, 29], speed: [330, 620], arc: [-190, 170], fall: 620, ms: [480, 620] },
  added: { cast: ['star', 'paw', 'sparkle', 'heart', 'star', 'paw', 'sparkle', 'star'], tints: [yellow, pink, cream, rose, green, violet, cream, sky], size: [17, 25], speed: [330, 560], arc: UP, fall: 760, ms: [520, 720] },
  /** a row that has just come onto the list */
  landed: { cast: ['sparkle', 'star', 'paw', 'sparkle', 'star', 'heart', 'sparkle'], tints: [cream, yellow, pink, yellow, green, rose, cream], size: [14, 21], speed: [230, 420], arc: [-200, 20], fall: 420, ms: [480, 660] },
  saved: { cast: ['sparkle', 'heart', 'star', 'sparkle', 'star', 'sparkle'], tints: [cream, pink, yellow, green, sky, yellow], size: [14, 21], speed: [240, 420], arc: UP, fall: 560, ms: [420, 600] },
  undone: { cast: ['sparkle', 'star', 'sparkle', 'star', 'sparkle'], tints: [violet, sky, cream, violet, sky], size: [14, 20], speed: [200, 340], arc: [-180, 180], fall: 120, ms: [380, 520] },
  basket: { cast: ['star', 'sparkle', 'star', 'sparkle', 'star', 'paw', 'sparkle', 'heart', 'star', 'fish'], tints: [], size: [13, 19], speed: [210, 360], arc: [-170, -5], fall: 560, ms: [420, 560] },
  /** a switch or a chip */
  chosen: { cast: ['sparkle', 'star', 'sparkle', 'sparkle'], tints: [], size: [11, 15], speed: [150, 260], arc: [-170, -10], fall: 380, ms: [300, 420] },
  drip: { cast: ['drop', 'drop', 'drop', 'drop'], tints: [], size: [9, 14], speed: [130, 250], arc: [-155, -25], fall: 1300, ms: [260, 360] },
  dust: { cast: ['puff', 'puff', 'puff', 'puff'], tints: [cream], size: [17, 26], speed: [130, 240], arc: [-185, 5], fall: -40, ms: [320, 440], grow: 0.45 },
  crumbs: { cast: ['crumb', 'crumb', 'crumb', 'crumb'], tints: [toast, orange, toast, yellow], size: [6, 10], speed: [150, 330], arc: [-140, 20], fall: 1300, ms: [260, 380] },
  hello: { cast: ['heart', 'paw', 'star', 'heart', 'paw', 'fish', 'sparkle', 'heart', 'paw', 'star'], tints: [pink, orange, yellow, rose, violet, sky, cream, pink, green, yellow], size: [18, 28], speed: [340, 640], arc: UP, fall: 640, ms: [600, 820] },
};
/** One quiet disc of light instead, for people who asked for less motion. */
const CALM: Record<Kind, string> = { feast: green, added: yellow, landed: yellow, saved: green, undone: violet, basket: green, chosen: yellow, drip: sky, dust: rose, crumbs: orange, hello: pink };

export interface Extra {
  /** how far up the scale things ticked one after another are, 0 to 5 */
  step?: number;
  tint?: string;
  /** how many pieces, at most what the recipe has */
  n?: number;
  /** another way than the recipe's, degrees */
  arc?: [number, number];
}

/** The pieces of one burst, spread evenly over its arc with a little chance in each: never a clump, never a grid. */
export function sparks(kind: Kind, { step = 0, tint, n, arc }: Extra = {}, random: () => number = Math.random): Actor[] {
  const r = RECIPES[kind];
  const cast = r.cast.slice(0, n ?? (kind === 'basket' ? 4 + step : r.cast.length));
  const lift = kind === 'basket' ? 1 + step * 0.13 : 1; // each tick in a row throws a little higher
  const pick = ([a, b]: [number, number]) => a + (b - a) * random();
  const [from, to] = arc ?? r.arc;
  const full = to - from >= 360;
  return cast.map((sprite, i) => {
    const slice = (to - from) / (full ? cast.length : Math.max(1, cast.length - 1));
    const angle = ((from + slice * (i + (random() - 0.5) * 0.7)) * Math.PI) / 180;
    const speed = pick(r.speed) * lift;
    const size = pick(r.size) * (kind === 'basket' ? 1 + step * 0.05 : 1);
    const colour = kind === 'basket' ? CLIMB[(step + (i % 3 ? i : 0)) % CLIMB.length] : tint && i % 3 !== 1 ? tint : r.tints.length ? r.tints[i % r.tints.length] : (tint ?? yellow);
    const ms = Math.round(pick(r.ms));
    return {
      art: { sprite, tint: colour },
      w: size,
      h: size,
      at: 0,
      ms,
      move: { kind: 'toss', vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, fall: r.fall, turn: (random() - 0.5) * 50, spin: sprite === 'puff' || sprite === 'drop' ? 0 : (random() - 0.5) * 900, grow: r.grow ?? 0 },
    };
  });
}
/** The flash behind it: there at once, gone before the pieces have flown. */
const pow = (size: number, tint: string = TINT.yellow): Actor => ({
  art: { sprite: 'pow', tint },
  w: size,
  h: size,
  at: 0,
  ms: 210,
  move: { kind: 'keys', t: [0, 70, 120, 210], pose: [{ sx: 0.4, sy: 0.4 }, { sx: 1.08, sy: 1.08, turn: 6 }, { sx: 1, sy: 1, turn: 9 }, { sx: 0, sy: 0, turn: 22 }] },
});

/** The same, `at` ms later and beside the spot. */
const later = (list: Actor[], at: number, x = 0, y = 0): Actor[] => list.map((a) => ({ ...a, at: a.at + at, move: { ...a.move, x: (a.move.x ?? 0) + x, y: (a.move.y ?? 0) + y } }));

export function calm(kind: Kind): Actor[] {
  return [{ art: { sprite: 'glow', tint: CALM[kind] }, w: 110, h: 110, at: 0, ms: 460, move: { kind: 'keys', t: [0, 130, 460], pose: [{ seen: 0 }, { seen: 0.6 }, { seen: 0 }] } }];
}

const PLATE = 62;
/** When the last of it goes down, ms. */
export const GULP = 380;
/** Eaten up: the food hops up, three quick bites with crumbs, and where it was, the feast. */
export function gulp(food: Food, random?: () => number): Actor[] {
  const y = -58;
  const bite = [170, 275, GULP];
  // each mouthful pushes it aside for a moment
  const t = [0, 100, 160, 195, bite[1], 300, GULP - 10, GULP];
  const pose: Partial<Pose>[] = [
    { y: 30, sx: 0.5, sy: 0.5 },
    { y: -10, sx: 1.18, sy: 1.26 },
    { sx: 1.04, sy: 1 },
    { x: -5, turn: -9, sx: 1.14, sy: 0.9 },
    { x: 0, turn: 3, sx: 1, sy: 1.04 },
    { x: -5, turn: -10, sx: 1.12, sy: 0.88 },
    { x: 0, turn: 2, sx: 0.96, sy: 1.02 },
    { x: -2, turn: 0, sx: 0.7, sy: 0.7 },
  ];
  const plate = [0, ...bite].slice(0, 3).map((from, i): Actor => {
    const until = bite[i];
    // one picture per mouthful, each on only for its own time, all on the one path
    const cut = [...t, from, until].filter((x) => x >= from && x <= until).sort((a, b) => a - b);
    const marks = [...new Set(cut)];
    const whole: Move = { kind: 'keys', t, pose, y };
    return { art: { food, bites: i }, w: PLATE, h: PLATE, at: from, ms: until - from, move: { kind: 'keys', t: marks.map((m) => m - from), pose: marks.map((m) => poseOf(whole, m, GULP + 1)) } };
  });
  const light: Actor = { art: { sprite: 'glow', tint: TINT.yellow }, w: 128, h: 128, at: 0, ms: GULP, move: { kind: 'keys', y, t: [0, 100, GULP - 60, GULP], pose: [{ y: 30, sx: 0.3, sy: 0.3 }, { seen: 0.85 }, { seen: 0.85 }, { seen: 0 }] } };
  return [light, ...plate, ...later(sparks('crumbs', {}, random), bite[0], 12, y - 4), ...later(sparks('crumbs', { n: 3 }, random), bite[1], 4, y), ...later([pow(96), ...sparks('feast', {}, random)], GULP - 15, 0, y)];
}

const BIN_W = 58;
const BIN_H = (BIN_W * BIN_BOX.h) / BIN_BOX.w;
/** When the lid claps on one thing; more things, a little later. */
export const CLAP = 330;
const NEXT = 60;
/** Thrown out: a bin pops up, lid open, the food tumbles in, the lid claps, a puff of dust, and it hops out of the way. */
export function binned(foods: Food[], random?: () => number): Actor[] {
  const some = foods.slice(0, 4);
  const clap = CLAP + NEXT * Math.max(0, some.length - 1);
  const end = clap + 400;
  const y = -44;
  const base = { w: BIN_W, h: BIN_H, at: 0, ms: end };
  // the whole bin: up, squashed by the lid, and away
  const t = [0, 90, 150, clap - 10, clap + 50, clap + 130, clap + 200, clap + 280, end];
  const all: Partial<Pose>[] = [
    { y: 26, sx: 0.5, sy: 0.4 },
    { y: -7, sx: 0.96, sy: 1.12 },
    { y: 0 },
    { y: 0 },
    { y: 5, sx: 1.16, sy: 0.82 },
    { y: -5, sx: 0.95, sy: 1.08 },
    { y: 0 },
    { y: -6, sx: 1.06, sy: 1.06 },
    { y: 18, sx: 0, sy: 0 },
  ];
  // the lid turns on its hinge as well: open by the time the food arrives
  const lid = [
    { t: 0, turn: 0 },
    { t: 110, turn: -64 },
    { t: 170, turn: -54 },
    { t: clap - 60, turn: -60 },
    { t: clap, turn: 0 },
    { t: clap + 70, turn: -13 },
    { t: clap + 130, turn: 0 },
    { t: end, turn: 0 },
  ];
  const bin: Move = { kind: 'keys', t, pose: all, y };
  const whole = (m: number) => poseOf(bin, m, end + 1);
  const turnAt = (m: number) => {
    let i = 0;
    while (i < lid.length - 2 && m >= lid[i + 1].t) i++;
    const k = Math.min(1, (m - lid[i].t) / (lid[i + 1].t - lid[i].t));
    return lid[i].turn + (lid[i + 1].turn - lid[i].turn) * k;
  };
  const marks = [...new Set([...t, ...lid.map((l) => l.t)])].sort((a, b) => a - b);
  const HINGE = [0.13, 0.38];
  // its own pivot, so where the hinge goes as the bin squashes about its foot has to be added
  const lidMove: Move = {
    kind: 'keys',
    t: marks,
    pose: marks.map((m) => {
      const p = whole(m);
      return { ...p, x: p.x + (HINGE[0] - 0.5) * BIN_W * (p.sx - 1), y: p.y + (HINGE[1] - 0.96) * BIN_H * (p.sy - 1), turn: turnAt(m) };
    }),
  };
  const face = (shut: boolean, from: number, until: number): Actor => {
    const cut = [...new Set([from, ...t.filter((x) => x > from && x < until), until])];
    return { art: { bin: 'front', shut }, w: BIN_W, h: BIN_H, at: from, ms: until - from, pivot: [0.5, 0.96], move: { kind: 'keys', t: cut.map((m) => m - from), pose: cut.map(whole) } };
  };
  const rim = y - BIN_H * 0.1;
  const thrown = some.map((food, i): Actor => {
    const land = CLAP - 40 + i * NEXT;
    const from = i % 2 ? 1 : -1;
    const x0 = from * (74 + 14 * (i >> 1));
    const y0 = y - 24 - 12 * (i >> 1);
    return {
      art: { food, bites: 0 },
      w: 40,
      h: 40,
      at: i * NEXT,
      ms: land + 70 - i * NEXT,
      move: {
        kind: 'keys',
        t: [0, 80, 150, land - i * NEXT, land + 70 - i * NEXT],
        pose: [
          { x: x0, y: y0 + 16, sx: 0.4, sy: 0.4 },
          { x: x0 * 0.94, y: y0 - 22, sx: 1.2, sy: 1.2, turn: from * -14 },
          { x: x0 * 0.72, y: y0 - 44, sx: 1.06, sy: 1.06, turn: from * -70 },
          { x: 0, y: rim, sx: 0.78, sy: 0.78, turn: from * -230 },
          { x: 0, y: y + 14, sx: 0.55, sy: 0.55, turn: from * -290 },
        ],
      },
    };
  });
  return [
    { ...base, art: { bin: 'back' }, pivot: [0.5, 0.96], move: bin },
    ...thrown,
    face(false, 0, clap),
    face(true, clap, end),
    { ...base, art: { bin: 'lid' }, pivot: [HINGE[0], HINGE[1]], move: lidMove },
    // blown out to both sides, never over its face
    ...later(sparks('dust', { n: 2, arc: [-205, -160] }, random), clap - 5, -30, y + 4),
    ...later(sparks('dust', { n: 2, arc: [-20, 25] }, random), clap - 5, 30, y + 4),
  ];
}

/** Something small goes from here to there, in an arc. */
export function flight(food: Food, dx: number, dy: number): Actor[] {
  const up = Math.min(-26, dy * 0.12 - 26);
  const ms = 300;
  return [
    {
      art: { food, bites: 0 },
      w: 34,
      h: 34,
      at: 0,
      ms,
      move: {
        kind: 'keys',
        t: [0, 70, 130, ms - 40, ms],
        pose: [{ sx: 0.8, sy: 0.8 }, { y: up * 0.7, x: dx * 0.08, sx: 1.25, sy: 1.25, turn: -8 }, { y: up + dy * 0.18, x: dx * 0.24, sx: 1.15, sy: 1.15, turn: 10 }, { x: dx, y: dy, sx: 0.95, sy: 0.95 }, { x: dx, y: dy, sx: 0.6, sy: 0.6 }],
      },
    },
  ];
}

/** Everything is home: what was bought pops out of the button, among the paws and stars. */
export function unpacked(foods: Food[], random: () => number = Math.random): Actor[] {
  const some = foods.slice(0, 6);
  const icons = some.map((food, i): Actor => {
    const angle = ((-150 + (120 * (i + 0.5)) / some.length) * Math.PI) / 180;
    const speed = 1050 + random() * 150;
    return { art: { food, bites: 0 }, w: 38, h: 38, at: i * 28, ms: 760, move: { kind: 'toss', vx: Math.cos(angle) * speed * 0.7, vy: Math.sin(angle) * speed, fall: 700, turn: 0, spin: (random() - 0.5) * 260, grow: 0 } };
  });
  return [...sparks('added', {}, random), ...icons];
}

export const lengthOf = (cast: Actor[]) => Math.max(0, ...cast.map((a) => a.at + a.ms));

/** Things ticked soon after each other, counted by the same clock as their sounds (soundRules.ts). */
export function climber() {
  let run = { step: 0, at: -Infinity };
  return {
    next: (now: number) => (run = { step: now - run.at < RUN ? Math.min(run.step + 1, CLIMB.length - 1) : 0, at: now }).step,
    stop: () => {
      run = { step: 0, at: -Infinity };
    },
  };
}
