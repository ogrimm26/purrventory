import { motionReduced } from './motion';
import type { Food } from './sparkArt';
import { binned, calm, flight, gulp, sparks, unpacked, type Actor, type Extra, type Kind } from './sparkPlan';

/**
 * Where the app asks for a burst. No components in here, so anything may call it (feedback.ts does, for every named
 * moment); BurstHost draws it, in one layer over everything.
 */
export interface Spot {
  x: number;
  y: number;
}
type Host = (at: Spot, cast: Actor[]) => void;
let host: Host | null = null;
export function setBurstHost(h: Host) {
  host = h;
  return () => {
    if (host === h) host = null;
  };
}

/** The window's size, kept up to date by whoever draws the bursts. */
let page = { width: 0, height: 0 };
export const setWindow = (width: number, height: number) => {
  page = { width, height };
};

// ------------------------------------------------------------------ where the finger was

/** Later than this, what is finished has nothing to do with that touch any more, ms. */
const FRESH = 1500;
let touch = { x: 0, y: 0, at: -Infinity };
export const noteTouch = (x: number, y: number) => {
  touch = { x, y, at: performance.now() };
};
let answered = -1;
/** Where the last touch was, if it was just now and nothing has answered it yet: one touch, one burst, however many moments it sets off. */
export function touched(): Spot | null {
  if (performance.now() - touch.at > FRESH || touch.at === answered) return null;
  answered = touch.at;
  return { x: touch.x, y: touch.y };
}
if (typeof document !== 'undefined') {
  // every touch in the browser, also those that no component tells us about
  document.addEventListener('pointerdown', (e) => noteTouch(e.clientX, e.clientY), { capture: true, passive: true });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const b = document.activeElement?.getBoundingClientRect();
      if (b?.width) noteTouch(b.left + b.width / 2, b.top + b.height / 2);
    },
    { capture: true, passive: true },
  );
}

/** Something on the page that can say where it is. */
export type Placed = { measureInWindow: (say: (x: number, y: number, w: number, h: number) => void) => void } | null;
/** Its middle, unless it is out of sight. */
export function spotOf(it: Placed, say: (at: Spot, w: number, h: number) => void) {
  it?.measureInWindow((x, y, w, h) => {
    if (w > 0 && y + h > 0 && y < page.height && x + w > 0 && x < page.width) say({ x: x + w / 2, y: y + h / 2 }, w, h);
  });
}

// ------------------------------------------------------------------ the moments

const play = (at: Spot | null, kind: Kind, cast: () => Actor[]) => {
  if (at && host) host(at, motionReduced() ? calm(kind) : cast());
};
/** Far enough from the edges for all of it to be seen. */
const inside = (at: Spot | null): Spot | null => {
  if (!at) return null;
  const { width, height } = page;
  return { x: Math.min(width - 84, Math.max(84, at.x)), y: Math.min(height - 24, Math.max(150, at.y)) };
};

export const burst = (at: Spot | null, kind: Kind, extra?: Extra) => play(at, kind, () => sparks(kind, extra));
/** Finished: three bites and a feast. */
export const eaten = (food: Food, at = touched()) => play(inside(at), 'feast', () => gulp(food));
/** Thrown out: into the bin. */
export const trashed = (foods: Food[], at = touched()) => play(inside(at), 'dust', () => binned(foods));
/** The shopping is put away. */
export const homeAndDry = (foods: Food[], at = touched()) => play(at, 'added', () => unpacked(foods));
/** From where it was tapped to its place on a list; `then` as it lands. */
export function sent(food: Food, from: Spot, to: Spot, then?: () => void) {
  if (motionReduced() || !host) return then?.();
  const cast = flight(food, to.x - from.x, to.y - from.y);
  host(from, cast);
  if (then) setTimeout(then, cast[0].ms - 50);
}

// ------------------------------------------------------------------ rows that something has just happened to

const rows = new Map<string, () => void>();
/** The row of this food lights up when `lightRow` names it. */
export function onLight(id: string, light: () => void) {
  rows.set(id, light);
  return () => {
    if (rows.get(id) === light) rows.delete(id);
  };
}
export const lightRow = (id: string) => rows.get(id)?.();

// ------------------------------------------------------------------ the thing that was pressed

/** What was pressed last answers for what came of it: a glint when it is saved, a shake of the head when it isn't. */
export interface Pressed {
  shine: () => void;
  shake: () => void;
}
let last: { it: Pressed; at: number } | null = null;
export const notePressed = (it: Pressed) => {
  last = { it, at: performance.now() };
};
const recent = () => (last && performance.now() - last.at < FRESH ? last.it : null);
export const praise = () => recent()?.shine();
export const refuse = () => recent()?.shake();
