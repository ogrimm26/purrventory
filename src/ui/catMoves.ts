import type { SpriteName } from '../cats/sprites';

/**
 * The mascot's moves as data: which drawing shows, for how long, and where the
 * whole body goes meanwhile. SpriteCat plays them; tests/catMoves.test.ts checks
 * them. Every move that ends awake ends on turn[2], the front drawing the living
 * cat is made from, so the living cat takes over without a jump.
 */

/** Whole-body motion from the feet: x and y in heights of the cat (y up is negative), rot in degrees. */
export interface Body {
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
}
export type Ease = 'linear' | 'in' | 'out' | 'inOut';
/** Things that happen beside the cat when a step starts. */
export type Aside = 'mrrp' | 'land' | 'ballIn' | 'ballOff';
export interface Step {
  n: SpriteName;
  f: number;
  /** drawn facing the other way */
  flip?: boolean;
  ms: number;
  /** the new drawing is put down at this x (it sits differently in its picture, or nobody can see it) */
  cut?: number;
  /** the body moves here by its end; whatever isn't named stays put */
  to?: Partial<Body>;
  ease?: Ease;
  /** when height follows its own curve (a rise or a fall) while x runs steadily */
  easeY?: Ease;
  aside?: Aside;
  /** a tap may cut the move short by going straight to this step */
  home?: true;
}
export type Move = readonly Step[];

export const REST_BODY: Body = { x: 0, y: 0, sx: 1, sy: 1, rot: 0 };
export const totalMs = (m: Move) => m.reduce((t, s) => t + s.ms, 0);
/** The strips a move draws from (loaded before it starts, so no cut lands on an empty picture). */
export const strips = (m: Move): SpriteName[] => [...new Set(m.map((s) => s.n))];
/** Where the body is when each step starts and ends. */
export function track(m: Move): { from: Body; to: Body }[] {
  let at = REST_BODY;
  return m.map((s) => {
    const from = s.cut === undefined ? at : { ...at, x: s.cut };
    at = { ...from, ...s.to };
    return { from, to: at };
  });
}

const turn = (...fms: [number, number][]): Step[] => fms.map(([f, ms]) => ({ n: 'turn', f, ms }));

/**
 * Sitting in profile (facing right) → front: the body narrows as it comes round, so the tail changes sides unseen.
 * The two drawings sit on opposite sides of their middles; ROUND is the shift that keeps body and flower in place.
 */
const ROUND = 0.09;
const FACE_FRONT: Step[] = [
  { n: 'leap', f: 7, ms: 60, to: { sx: 0.86, x: -ROUND }, ease: 'in' },
  { n: 'turn', f: 0, ms: 60, cut: ROUND, to: { sx: 1, x: 0 }, ease: 'out' },
  ...turn([0, 70], [1, 70]),
];
/** From lying to sitting in profile (facing right), through the half-risen drawings: they face left, so they are flipped. */
const sitUp = (from: number, to: number): Step[] => [
  { n: 'sit_up_l', f: 2, flip: true, ms: 60, cut: (from + to) / 2 + ROUND },
  { n: 'sit_up_l', f: 3, flip: true, ms: 60, cut: to + ROUND - 0.06 },
];
/** Where the profile sits, so that lying down or getting up from a stretch keeps its paws and flower in place. */
const SAT = -0.07;
/** The way back: front → sitting in profile, facing right. */
const FACE_RIGHT: Step[] = [
  ...turn([2, 60], [1, 70], [0, 60]),
  { n: 'turn', f: 0, ms: 60, to: { sx: 0.86, x: ROUND }, ease: 'in' },
  { n: 'leap', f: 7, ms: 60, cut: -ROUND, to: { sx: 1, x: SAT }, ease: 'out' },
];
const FRONT: Step = { n: 'turn', f: 2, ms: 40 };

/** Turns round to the left, head first, and sinks to a half-crouch. */
const TURN_LEFT: Step[] = [
  ...turn([3, 50], [4, 55], [5, 70]),
  { n: 'sit_up_l', f: 3, ms: 60 },
  { n: 'sit_up_l', f: 2, ms: 70 },
];
/** Crouches, weight back, and wiggles its bottom. */
const crouch = (down: number): Step[] => [
  { n: 'leap', f: 1, flip: true, ms: down, to: { sx: 1.04, sy: 0.95 }, ease: 'in' },
  { n: 'leap', f: 1, flip: true, ms: 70, to: { x: 0.03, rot: 2 }, ease: 'inOut' },
  { n: 'leap', f: 1, flip: true, ms: 70, to: { x: -0.025, rot: -2 }, ease: 'inOut' },
  { n: 'leap', f: 1, flip: true, ms: 50, to: { x: 0.01, rot: 0, sx: 1.08, sy: 0.9 }, ease: 'inOut' },
];
/** Off the left edge of the screen in a low arc (a real edge, so it never vanishes in mid-air), and back in from it. */
const OUT_AND_BACK: Step[] = [
  { n: 'leap', f: 2, flip: true, ms: 80, to: { x: -0.22, y: -0.1, sx: 1, sy: 1 }, ease: 'linear', easeY: 'out' },
  { n: 'leap', f: 3, flip: true, ms: 120, to: { x: -0.85, y: -0.2 }, ease: 'linear', easeY: 'out' },
  { n: 'leap', f: 4, flip: true, ms: 130, to: { x: -1.7, y: -0.04 }, ease: 'linear', easeY: 'in' },
  { n: 'leap', f: 3, ms: 70, cut: -1.7 }, // out of sight, turning round
  { n: 'leap', f: 3, ms: 130, cut: -1.5, to: { x: -0.6, y: -0.2 }, ease: 'out' },
  { n: 'leap', f: 4, ms: 110, to: { x: -0.22, y: -0.03 }, ease: 'linear', easeY: 'in' },
  { n: 'leap', f: 5, ms: 80, to: { x: -ROUND, y: 0 }, ease: 'out', easeY: 'in', aside: 'land' },
  { n: 'leap', f: 6, ms: 70, to: { sx: 1.06, sy: 0.92 }, ease: 'out' },
  { n: 'leap', f: 6, ms: 110, to: { sx: 1, sy: 1 }, ease: 'out' },
  ...sitUp(-ROUND, 0),
  { n: 'leap', f: 7, ms: 100, cut: 0 },
  ...FACE_FRONT,
  FRONT,
];

/** Tapped: turns, crouches, leaps off the screen's edge, bounds back in and faces front again. */
export const LEAP_AWAY: Move = [{ ...TURN_LEFT[0], aside: 'mrrp' }, ...TURN_LEFT.slice(1), ...crouch(110), ...OUT_AND_BACK];

/** A ball of yarn rolls up while it turns to look; it pounces, the ball shoots off, and it gives chase. */
export const YARN_ROLL = 700;
export const YARN_OFF = 260;
export const YARN_CHASE: Move = [
  { n: 'turn', f: 3, ms: 90, aside: 'ballIn' },
  ...turn([4, 90], [5, 290]),
  { n: 'sit_up_l', f: 3, ms: 60 },
  { n: 'sit_up_l', f: 2, ms: 70 },
  ...crouch(70),
  { ...OUT_AND_BACK[0], aside: 'ballOff' },
  ...OUT_AND_BACK.slice(1),
];

/** Tapped: a happy hop on the spot, seen from the side so the tail stays on its own side throughout. */
export const HOP: Move = [
  ...turn([3, 50], [4, 50]),
  { n: 'sit_up_l', f: 3, ms: 60 },
  { n: 'sit_up_l', f: 2, ms: 70 },
  { n: 'leap', f: 1, flip: true, ms: 130, to: { sx: 1.08, sy: 0.9, x: -0.05 }, ease: 'out' }, // a little to the left: its tail is long, and there are words beside it
  { n: 'leap', f: 2, flip: true, ms: 120, to: { y: -0.25, sx: 1, sy: 1 }, ease: 'out' },
  { n: 'leap', f: 4, flip: true, ms: 140, to: { y: 0 }, ease: 'in' },
  { n: 'leap', f: 5, flip: true, ms: 60, aside: 'land' },
  { n: 'leap', f: 6, flip: true, ms: 50, to: { sx: 1.08, sy: 0.88 }, ease: 'out' },
  { n: 'leap', f: 6, flip: true, ms: 110, to: { sx: 1, sy: 1 }, ease: 'inOut' },
  { n: 'sit_up_l', f: 2, ms: 80, to: { x: 0 }, ease: 'inOut' },
  { n: 'sit_up_l', f: 3, ms: 80 },
  { n: 'sit_up_l', f: 4, ms: 140 },
  ...turn([4, 60], [3, 60], [2, 60]),
];

/** The long stretch, front paws out: the hind feet stay where they are while the body lengthens (hence the x). */
const STRETCHED = -0.16;
const HIND = 0.4; // hind feet, heights behind the middle of the drawing
const STRETCH_OUT: Step[] = [
  { n: 'leap', f: 6, ms: 110, cut: STRETCHED, to: { sy: 0.9 }, ease: 'in' }, // sinks, then the rump comes up
  { n: 'wake', f: 4, ms: 140, to: { sy: 1 }, ease: 'out' },
  { n: 'wake', f: 4, ms: 380, to: { sx: 1.04, x: STRETCHED + 0.04 * HIND }, ease: 'inOut' },
  { n: 'wake', f: 4, ms: 380, to: { sx: 1, sy: 0.93, x: STRETCHED }, ease: 'inOut' },
  { n: 'leap', f: 6, ms: 110, to: { sy: 1 }, ease: 'out' },
];

/** From the sleeping cat: stirs, opens its eyes, lifts its head, has a long stretch, sits up and faces front. */
export const WAKE: Move = [
  { n: 'wake', f: 1, ms: 300 },
  { n: 'wake', f: 2, ms: 420 },
  { n: 'wake', f: 3, ms: 300 },
  ...STRETCH_OUT,
  ...sitUp(STRETCHED, SAT),
  { n: 'leap', f: 7, ms: 160, cut: SAT },
  ...FACE_FRONT,
  FRONT,
];

/** The sleeping cat, tapped: opens an eye at you and dozes off again. */
export const STIR: Move = [
  { n: 'wake', f: 1, ms: 200 },
  { n: 'wake', f: 2, ms: 500 },
  { n: 'wake', f: 1, ms: 200 },
  { n: 'curl', f: 5, ms: 60 },
];

/** Now and then: a stretch, from sitting and back. */
export const STRETCH: Move = [...FACE_RIGHT, { n: 'leap', f: 7, ms: 140 }, ...STRETCH_OUT, ...sitUp(STRETCHED, SAT), { n: 'leap', f: 7, ms: 160, cut: SAT }, ...FACE_FRONT, FRONT];

/** Now and then: looks away over its shoulder, blinks, glances back at you, flicks its tail. */
export const LOOK_AWAY: Move = [
  ...turn([2, 60], [3, 60], [4, 60], [5, 60]),
  { n: 'sit_l', f: 0, ms: 900 },
  { n: 'sit_l', f: 1, ms: 140 },
  { n: 'sit_l', f: 0, ms: 500 },
  { n: 'sit_l', f: 3, ms: 1100 },
  { n: 'sit_l', f: 0, ms: 260 },
  { n: 'sit_l', f: 1, ms: 120 }, // the next drawing's head sits a little further left: a blink on the way hides it
  { n: 'sit_l', f: 5, ms: 900 },
  { n: 'turn', f: 5, ms: 60, home: true },
  ...turn([4, 60], [3, 60], [2, 60]),
];

/** Lies down and curls up, tail last, into the sleeping cat. */
export const LIE_DOWN: Move = [
  ...FACE_RIGHT,
  { n: 'leap', f: 7, ms: 160 },
  { n: 'leap', f: 6, ms: 140, cut: STRETCHED },
  { n: 'curl', f: 0, ms: 260, cut: 0 },
  { n: 'curl', f: 1, ms: 240 },
  { n: 'curl', f: 2, ms: 240 },
  { n: 'curl', f: 3, ms: 260 },
  { n: 'curl', f: 4, ms: 300 },
  { n: 'curl', f: 5, ms: 60 },
];

// ---- the gallop (Gallop.tsx): everything is a function of the time since it set off

/** One bound: which leap drawing, how long. */
export const STRIDE = [
  [2, 80],
  [3, 100],
  [4, 90],
  [5, 90],
] as const;
export const STRIDE_MS = STRIDE.reduce((t, [, ms]) => t + ms, 0);
/** The drawings don't float quite where the arc wants them: this much lower (pt, on a 64 pt cat). */
export const NUDGE: Partial<Record<number, number>> = { 2: 6, 3: -8 };
/** Off the ground from the push (2) until the front paws land (5). */
export const AIR_MS = STRIDE[0][1] + STRIDE[1][1] + STRIDE[2][1];
export const GALLOP_SPEED = 238; // pt a second: 1.6 cat heights a bound
export const PRINT_MS = 900;
const PAWS_AHEAD = 16; // front paws, pt ahead of the cat's middle

/** How long the run takes on a screen this wide, and where and when a paw print is left. */
export function gallopPlan(width: number) {
  const from = -60;
  const to = width + 70;
  const runMs = ((to - from) / GALLOP_SPEED) * 1000;
  const prints: { x: number; at: number }[] = [];
  for (let at = AIR_MS; at < runMs; at += STRIDE_MS) {
    const x = from + (at / 1000) * GALLOP_SPEED + PAWS_AHEAD;
    if (x > 0 && x < width) prints.push({ x, at });
  }
  return { from, to, runMs, totalMs: Math.max(runMs, ...prints.map((p) => p.at + PRINT_MS)), prints };
}
