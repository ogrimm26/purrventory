import type { RigEye } from './rig.ts';

/**
 * The bendable cat's expressions, as curves over the drawing (texture px, in the head's own frame). The drawing has
 * open eyes and a nose; everything else a face does is laid over it: lids that close from above (a blink), eyes that
 * smile shut from below, and a mouth that yawns, says "mrrp" or puts its tongue out. Plain arithmetic, worklets.
 */

/** An edge across an eye: from (x0, y0) over the control point (cx, cy) to (x1, y1). */
export interface Edge {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
}
const edge = (x0: number, x1: number, mid: number, bow: number, slope = 0): Edge => {
  'worklet';
  // a quadratic curve reaches half way to its control point: ends at mid + bow, middle at mid − bow
  return { x0, y0: mid + bow - slope, cx: (x0 + x1) / 2, cy: mid - 3 * bow, x1, y1: mid + bow + slope };
};
/** The middle part of an edge, `s` of its width. */
const part = (e: Edge, s: number): Edge => {
  'worklet';
  const half = ((e.x1 - e.x0) / 2) * s;
  const top = (e.y0 + 2 * e.cy + e.y1) / 4; // its middle
  const bow = ((e.y0 + e.y1) / 2 - top) * s * s;
  const slope = ((e.y1 - e.y0) / 2) * s;
  return { x0: e.cx - half, y0: top + bow - slope, cx: e.cx, cy: top - bow, x1: e.cx + half, y1: top + bow + slope };
};

/**
 * One eye with its upper lid at `lid` and smiling shut by `joy` (both 0 to 1). `outer`: 1 if its outer corner is on the
 * right, −1 on the left. `upper`: everything above it is lid. `lower`: everything below it is cheek (null while the
 * cheek is down). `lash`: the line that is left when it is shut.
 */
export function eyeEdges(e: RigEye, lid: number, joy: number, outer = 0): { upper: Edge; lower: Edge | null; lash: Edge } {
  'worklet';
  const x0 = e.x - 3;
  const x1 = e.x + e.w + 3;
  // open to half shut the lid's edge stays a dome that sinks towards the outer corner: straight or sagging it left sharp
  // corners of eye, a glare. Only as it shuts does it turn over into the sleeping line
  const over = Math.max(0, Math.min(1, (lid - 0.78) / 0.22));
  const soft = Math.min(1, (lid + joy) * 3);
  const dome = e.h * 0.17 * soft;
  const upper = edge(x0, x1, e.y + e.h * Math.max(lid * 1.06, joy * 0.6), dome * (1 - 1.75 * over * (1 - joy)), outer * e.h * 0.13 * Math.min(1, lid * 3) * (1 - over) * (1 - joy));
  // the cheek comes up to meet it, a little below the middle, both edges the same arch
  const lower = joy > 0.01 ? edge(x0, x1, e.y + e.h * (1.17 - 0.57 * joy), dome) : null;
  return { upper, lower, lash: part(lower ?? upper, 1 - (0.2 * e.w + 6) / (x1 - x0)) };
}

/** Where the mouth goes: under the nose, which sits between the eyes at their lower edge. */
export function mouthAt(eyes: RigEye[]): { x: number; y: number } {
  'worklet';
  const [a, b] = eyes[0].x < eyes[1].x ? [eyes[0], eyes[1]] : [eyes[1], eyes[0]];
  return { x: (a.x + a.w + b.x) / 2, y: Math.max(a.y + a.h, b.y + b.h) + 1 };
}
