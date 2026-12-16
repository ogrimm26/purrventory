/**
 * Purrventory cats — original hand-drawn ("doodle / riso print") artwork,
 * generated as SVG strings.
 *
 * Look: wobbly ink lines, flat colour fills printed slightly off-register,
 * kawaii proportions (big head, small body, low wide dot eyes, tiny mouth),
 * whole cats with a pose per mood.
 *
 * Single source of truth: the app renders these via react-native-svg's SvgXml,
 * and scripts/export-svgs.ts uses the same function to produce the app icon,
 * splash and preview sheet. No imports so it runs under plain Node too.
 *
 * Determinism: every wobble is seeded from (coat, part, boil). The same inputs
 * always give the same drawing; AnimatedCat cycles `boil` 0..2 for the classic
 * hand-drawn "line boil".
 *
 * viewBox is 0 0 100 100 (or a head close-up with `crop: 'head'`).
 */

export type Mood = 'neutral' | 'happy' | 'smug' | 'shocked' | 'sad' | 'sleepy' | 'love';
export type Pattern = 'plain' | 'tabby' | 'tuxedo' | 'calico' | 'siamese';
export type EarShape = 'pointy' | 'fold' | 'round';
export type Accessory = 'none' | 'bowtie' | 'bow' | 'flower' | 'bell' | 'lashes' | 'freckles' | 'scarf' | 'flowerScarf';

export interface CatLook {
  fur: string;
  pattern: Pattern;
  ears: EarShape;
  accessory: Accessory;
  accent?: string; // stripes / patches / points
  accent2?: string; // second calico patch
  dark?: boolean; // light face features on dark fur
  fluffy?: boolean; // tufty cheeks and chest
}

export const INK = '#2A1A16'; // pupils and fine marks
const OUTLINE = '#4B2E24'; // clean warm dark-brown outline
const PINK = '#FFB8B4'; // noses on light coats, toe beans
const EAR_IN = '#F7A9A6'; // pink inner ears
const EYE = '#F4B043'; // big amber eyes
const WHISKER = '#C8C8D0';
const BLUSH = '#FF8FA3'; // tongue, open mouth
const TEAR = '#8FD0F0';
const PAPER = '#FFF8EE';

/** Preset coats. Keys are stable ids stored in the database. */
export const COATS: Record<string, CatLook & { label: string }> = {
  ginger: { label: 'Ginger', fur: '#FD9328', pattern: 'tabby', accent: '#F4A458', ears: 'pointy', accessory: 'flowerScarf' },
  grey: { label: 'Fold', fur: '#AAB0C8', pattern: 'tabby', accent: '#A3A8CC', ears: 'fold', accessory: 'scarf' },
  tuxedo: { label: 'Tuxedo', fur: '#2F2F39', pattern: 'tuxedo', accent: '#FFFFFF', ears: 'pointy', accessory: 'bowtie', dark: true },
  calico: { label: 'Calico', fur: '#FBF6EF', pattern: 'calico', accent: '#FFBC5E', accent2: '#34343B', ears: 'round', accessory: 'flower' },
  siamese: { label: 'Siamese', fur: '#F3E6D3', pattern: 'siamese', accent: '#6E5A6E', ears: 'pointy', accessory: 'none' },
  midnight: { label: 'Midnight', fur: '#2F2F39', pattern: 'plain', ears: 'pointy', accessory: 'none', dark: true },
  cream: { label: 'Fluffball', fur: '#F5D9B0', pattern: 'plain', ears: 'round', accessory: 'bow', fluffy: true },
  lilac: { label: 'Lilac', fur: '#C3B2EA', pattern: 'plain', ears: 'round', accessory: 'lashes' },
  peach: { label: 'Peaches', fur: '#F7B8A2', pattern: 'plain', ears: 'pointy', accessory: 'freckles', accent: '#E58E78' },
};

export const MOODS: Mood[] = ['neutral', 'happy', 'smug', 'shocked', 'sad', 'sleepy'];

export function lookOf(coat: string): CatLook {
  return COATS[coat] ?? COATS.ginger;
}

// ------------------------------------------------------------------ geometry

type Pt = [number, number];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mix a #rrggbb colour towards black by k (0..1). */
/** Mix a #rrggbb colour towards white by k (0..1). */
function tint(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - k)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const isLight = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
};
const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

function ellipse(cx: number, cy: number, rx: number, ry: number, n = 36, flatY?: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    let y = cy + ry * Math.sin(t);
    if (flatY !== undefined) y = Math.min(y, flatY);
    pts.push([cx + rx * Math.cos(t), y]);
  }
  return pts;
}

function polygon(corners: Pt[], perEdge = 5): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < corners.length; i++) {
    const [ax, ay] = corners[i];
    const [bx, by] = corners[(i + 1) % corners.length];
    for (let k = 0; k < perEdge; k++) {
      const s = k / perEdge;
      pts.push([ax + (bx - ax) * s, ay + (by - ay) * s]);
    }
  }
  return pts;
}

/** Closed tube around an open centre-line (for tails). */
function tube(center: Pt[], w: number, taper = 0.55): Pt[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < center.length; i++) {
    const p = center[Math.max(0, i - 1)];
    const q = center[Math.min(center.length - 1, i + 1)];
    let tx = q[0] - p[0];
    let ty = q[1] - p[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const k = 1 - (taper * i) / (center.length - 1);
    const hw = (w / 2) * k;
    left.push([center[i][0] - ty * hw, center[i][1] + tx * hw]);
    right.push([center[i][0] + ty * hw, center[i][1] - tx * hw]);
  }
  const tip = center[center.length - 1];
  const prev = center[center.length - 2];
  const cap: Pt = [tip[0] + (tip[0] - prev[0]) * 0.25, tip[1] + (tip[1] - prev[1]) * 0.25];
  return [...left, cap, ...right.reverse()];
}

/** Dense Catmull-Rom resampling of a centre-line. */
function resample(c: Pt[], per = 8): Pt[] {
  const out: Pt[] = [];
  const P = (i: number) => c[Math.max(0, Math.min(c.length - 1, i))];
  for (let i = 0; i < c.length - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)) as Pt);
    }
  }
  out.push(c[c.length - 1]);
  return out;
}

/**
 * A tail cut into jointed segments (for a bending, whipping tail). Each piece
 * is a tapered tube with its fill closed and only its long sides inked, so the
 * joints show no seams; the last piece has the rounded tip.
 */
function tailSegments(center: Pt[], w: number, n: number, taper = 0.55) {
  const pts = resample(center);
  const m = pts.length - 1;
  const cut = Array.from({ length: n + 1 }, (_, k) => Math.round((k * m) / n));
  const half = (i: number) => (w / 2) * (1 - (taper * i) / m);
  const side = (i: number): [Pt, Pt] => {
    const p = pts[Math.max(0, i - 1)];
    const q = pts[Math.min(m, i + 1)];
    let tx = q[0] - p[0];
    let ty = q[1] - p[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const hw = half(i);
    return [[pts[i][0] - ty * hw, pts[i][1] + tx * hw], [pts[i][0] + ty * hw, pts[i][1] - tx * hw]];
  };
  const lineD = (a: Pt[]) => 'M' + a.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L');
  return cut.slice(0, n).map((from, k) => {
    const to = cut[k + 1];
    const last = k === n - 1;
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = from; i <= to; i++) {
      const [l, r] = side(i);
      left.push(l);
      right.push(r);
    }
    const tip = pts[m];
    const prev = pts[m - 1];
    const cap: Pt = [tip[0] + (tip[0] - prev[0]) * 2.2, tip[1] + (tip[1] - prev[1]) * 2.2];
    const outline = last ? [...left, cap, ...right.slice().reverse()] : [...left, ...right.slice().reverse()];
    return {
      fillD: `${lineD(outline)}Z`,
      inkD: last ? lineD([...left, cap, ...right.slice().reverse()]) : `${lineD(left)}${lineD(right)}`,
      joint: pts[from],
      r: half(from),
    };
  });
}

/** Hand-drawn wobble: displace each point along its normal by a few seeded sines. */
function wobble(pts: Pt[], amp: number, seed: number, spiky = 0): Pt[] {
  const r = prng(seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const fr = [2 + Math.floor(r() * 2), 5 + Math.floor(r() * 2), 9];
  const n = pts.length;
  return pts.map(([x, y], i) => {
    const p = pts[(i - 1 + n) % n];
    const q = pts[(i + 1) % n];
    let nx = q[1] - p[1];
    let ny = -(q[0] - p[0]);
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const t = (i / n) * Math.PI * 2;
    let d = amp * (0.55 * Math.sin(fr[0] * t + ph[0]) + 0.3 * Math.sin(fr[1] * t + ph[1]) + 0.15 * Math.sin(fr[2] * t + ph[2]));
    if (spiky) d += spiky * (i % 2 === 0 ? 1 : -0.35);
    return [x + nx * d, y + ny * d];
  });
}

/** Catmull-Rom → cubic Bézier, closed. */
function smooth(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    d +=
      `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ` +
      `${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + 'Z';
}

/** A short hand-drawn stroke between two points with a little bow. */
function dash(a: Pt, b: Pt, r: () => number, bow = 1.2): string {
  const mx = (a[0] + b[0]) / 2 + (r() - 0.5) * bow;
  const my = (a[1] + b[1]) / 2 + (r() - 0.5) * bow;
  return `M${f1(a[0])} ${f1(a[1])}Q${f1(mx)} ${f1(my)} ${f1(b[0])} ${f1(b[1])}`;
}

function rotPt([x, y]: Pt, deg: number, [cx, cy]: Pt): Pt {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

// ------------------------------------------------------------------ poses

interface Head {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
}

interface Pose {
  head: Head;
  body: Pt[]; // un-wobbled outline
  bodyBox: { cx: number; cy: number; rx: number; ry: number };
  tail: Pt[]; // centre-line
  tailW: number;
  tailFront: boolean;
  paws: Pt[];
  earDroop: number; // degrees outward
  spiky: number; // puffed-up fur
}

function poseFor(mood: Mood): Pose {
  switch (mood) {
    case 'smug': // loaf, judging
      return {
        head: { cx: 50, cy: 47, rx: 29, ry: 22.5, rot: -4 },
        body: ellipse(50, 74, 37, 17, 40, 90),
        bodyBox: { cx: 50, cy: 74, rx: 37, ry: 17 },
        tail: [[86, 80], [85, 88], [74, 92], [60, 92], [50, 90]],
        tailW: 7,
        tailFront: true,
        paws: [],
        earDroop: 0,
        spiky: 0,
      };
    case 'sad': // melted loaf
      return {
        head: { cx: 50, cy: 56, rx: 29, ry: 21, rot: 0 },
        body: ellipse(50, 79, 40, 12.5, 40, 91),
        bodyBox: { cx: 50, cy: 79, rx: 40, ry: 12.5 },
        tail: [[84, 88], [91, 90], [96, 87], [96, 82]],
        tailW: 6,
        tailFront: false,
        paws: [[30, 91], [70, 91]],
        earDroop: 24,
        spiky: 0,
      };
    case 'sleepy': // curled-up donut
      return {
        head: { cx: 37, cy: 63, rx: 24, ry: 18.5, rot: -12 },
        body: ellipse(54, 69, 38, 20, 40, 89),
        bodyBox: { cx: 54, cy: 69, rx: 38, ry: 20 },
        tail: [[89, 70], [88, 82], [76, 89], [58, 90], [42, 86]],
        tailW: 8,
        tailFront: true,
        paws: [],
        earDroop: 6,
        spiky: 0,
      };
    case 'shocked': // fur puffed, standing tall
      return {
        head: { cx: 50, cy: 38, rx: 29, ry: 23, rot: 0 },
        body: ellipse(50, 70, 22, 21, 40, 91),
        bodyBox: { cx: 50, cy: 70, rx: 22, ry: 21 },
        tail: [[68, 84], [80, 80], [86, 66], [86, 50], [84, 40]],
        tailW: 10,
        tailFront: false,
        paws: [[42, 91], [58, 91]],
        earDroop: -6,
        spiky: 1.6,
      };
    case 'happy':
      return {
        head: { cx: 50, cy: 40, rx: 29, ry: 23, rot: 3 },
        body: ellipse(50, 72, 21, 19, 40, 91),
        bodyBox: { cx: 50, cy: 72, rx: 21, ry: 19 },
        tail: [[68, 86], [80, 86], [88, 74], [88, 60], [82, 54]],
        tailW: 7,
        tailFront: false,
        paws: [[43, 91], [57, 91]],
        earDroop: 0,
        spiky: 0,
      };
    default: // neutral / love: sitting
      return {
        head: { cx: 50, cy: 41, rx: 29, ry: 23, rot: 0 },
        body: ellipse(50, 72, 21, 19, 40, 91),
        bodyBox: { cx: 50, cy: 72, rx: 21, ry: 19 },
        tail: [[68, 88], [80, 90], [89, 82], [91, 70], [86, 62]],
        tailW: 7,
        tailFront: false,
        paws: [[43, 91], [57, 91]],
        earDroop: 0,
        spiky: 0,
      };
  }
}

function earCorners(h: Head, shape: EarShape, side: -1 | 1): Pt[] {
  const { cx, cy, rx, ry } = h;
  const s = side;
  if (shape === 'fold') {
    return [
      [cx + s * rx * 0.88, cy - ry * 0.35],
      [cx + s * rx * 0.75, cy - ry * 0.95],
      [cx + s * rx * 0.3, cy - ry * 0.82],
    ];
  }
  const tipY = shape === 'round' ? cy - ry * 1.28 : cy - ry * 1.4;
  return [
    [cx + s * rx * 0.88, cy - ry * 0.3],
    [cx + s * rx * 0.82, tipY],
    [cx + s * rx * 0.25, cy - ry * 0.8],
  ];
}

// ------------------------------------------------------------------ drawing

export interface CatOptions {
  /** Draw the mood doodles (stars, rain cloud, Zzz) around the cat. Off by default. */
  doodles?: boolean;
  mood?: Mood;
  /** Background circle colour; omit for transparent. */
  bg?: string;
  /** Unique suffix for clip-path ids when many cats share a DOM (web). */
  uid?: string;
  /** Animation frames */
  blink?: boolean;
  twitch?: 'l' | 'r';
  /** Line-boil frame (0, 1, 2…): re-seeds the wobble. */
  boil?: number;
  /** 'head' zooms to a face close-up for small avatars. */
  crop?: 'full' | 'head';
  /** Override the pose (e.g. always sitting for avatars). */
  pose?: Mood;
  coatId?: string;
  /** Outline colour (defaults to dark ink; cream on dark backgrounds). */
  line?: string;
  /** Expression frames used by the behaviour animations. */
  yawn?: boolean;
  blep?: boolean;
}

/** A cat split into stacked layers so parts can move independently. */
export interface CatLayers {
  viewBox: string;
  tail: string;
  tailFront: boolean;
  body: string;
  paws: string[];
  /** A raised paw (mitten with toe beans) beside the mouth, for grooming. */
  groomPaw: string;
  neck: string;
  head: string;
  face: string;
  fx: string;
  /** Rig: the same cat cut into independently animatable pieces. */
  rig: {
    /** Colour of each tail piece (base → tip), then the ink of each piece. */
    tailSegs: string[];
    tailInks: string[];
    headOnly: string;
    earL: string;
    earR: string;
    eyesOpen: string;
    /** '' when the mood's eyes are already closed arcs. */
    eyesClosed: string;
    eyesSquint: string;
    muzzle: string;
    yawnMouth: string;
    tongue: string;
    cheeks: string;
    pivots: { tailJoints: [number, number][]; earL: [number, number]; earR: [number, number]; eyes: [number, number]; mouth: [number, number] };
  };
  /** Pivot points in viewBox units (0–100). */
  pivot: { neck: [number, number]; tail: [number, number]; paws: [number, number][]; face: [number, number]; groomPaw: [number, number] };
}

export function catSvg(lookOrCoat: CatLook | string, opts: CatOptions = {}): string {
  const L = catLayers(lookOrCoat, opts);
  const strip = (x: string) => x.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const order = [L.tailFront ? '' : L.tail, L.body, ...L.paws, L.tailFront ? L.tail : '', L.neck, L.head, L.face, opts.doodles ? L.fx : ''];
  const bg = opts.bg ? `<circle cx="50" cy="50" r="50" fill="${opts.bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${L.viewBox}">${bg}${order.filter(Boolean).map(strip).join('')}</svg>`;
}

export function catLayers(lookOrCoat: CatLook | string, opts: CatOptions = {}): CatLayers {
  const coatId = typeof lookOrCoat === 'string' ? lookOrCoat : opts.coatId ?? 'custom';
  const look = typeof lookOrCoat === 'string' ? lookOf(lookOrCoat) : lookOrCoat;
  const mood = opts.mood ?? 'neutral';
  const boil = opts.boil ?? 0;
  const P = poseFor(opts.pose ?? mood);
  const uid = (opts.uid ?? `${coatId}${mood}${boil}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const seed = (part: string) => hash(`${coatId}|${part}|${boil}`);
  // Clean flat style: smooth shapes, colour sits exactly inside its outline,
  // and the outline is a hairline in a deeper shade of the fur (so a white
  // head still separates from a white body) instead of a thick ink line.
  const amp = look.fluffy ? 0.35 : 0;
  const OFF = 'translate(0 0)';
  const inkW = 1.55;
  // On dark backgrounds (night theme passes a light line) the edge is a soft light line instead.
  const night = isLight(opts.line ?? INK);
  // the edge barely differs from the fur: it only separates overlapping parts (legs, head), never reads as an outline
  const LINE = night ? (opts.line as string) : look.dark ? '#151216' : OUTLINE;
  const inkA = (w: number = inkW) => `fill="none" stroke="${LINE}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${night ? ' stroke-opacity="0.85"' : ''}`;
  const furA = (w: number) => `fill="none" stroke="${look.accent ?? shade(look.fur, 0.2)}" stroke-width="${w * 1.5}" stroke-linejoin="round" stroke-linecap="round"`;
  const feat = look.dark ? '#BDBDC6' : INK;
  const h = P.head;

  // --- outlines
  const headPts = wobble(ellipse(h.cx, h.cy, h.rx, h.ry, 40), amp, seed('head'), look.fluffy ? 0.4 : P.spiky * 0.4);
  const bodyPts = wobble(P.body, amp * 1.1, seed('body'), look.fluffy ? 0.3 : P.spiky * 0.6);
  const tailPts = wobble(tube(P.tail, P.tailW * 0.72), amp * 0.5, seed('tail'), P.spiky * 0.5);
  const headD = smooth(headPts);
  const bodyD = smooth(bodyPts);
  const tailD = smooth(tailPts);

  const twitchDeg = (side: -1 | 1) => (opts.twitch === (side < 0 ? 'l' : 'r') ? side * 14 : 0);
  const earD = (side: -1 | 1) => {
    const corners = earCorners(h, look.ears, side);
    const pivot: Pt = [(corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2];
    const rotated = corners.map((c) => rotPt(c, side * P.earDroop + twitchDeg(side), pivot));
    return {
      outer: smooth(wobble(polygon(rotated, 5), amp * 0.5, seed(`ear${side}`))),
      inner: smooth(
        polygon(
          [
            rotated[0].map((v, k) => v + (rotated[1][k] - v) * 0.16 + (rotated[2][k] - v) * 0.18) as Pt,
            rotated[1].map((v, k) => v + (rotated[0][k] - v) * 0.16 + (rotated[2][k] - v) * 0.24) as Pt,
            rotated[2].map((v, k) => v + (rotated[0][k] - v) * 0.22 + (rotated[1][k] - v) * 0.16) as Pt,
          ],
          4,
        ),
      ),
    };
  };
  const earPivot = (side: -1 | 1): Pt => {
    const c = earCorners(h, look.ears, side);
    return [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2];
  };
  const eL = earD(-1);
  const eR = earD(1);

  const r = prng(seed('marks'));
  const LY = { tail: [] as string[], body: [] as string[], neck: [] as string[], head: [] as string[], face: [] as string[], fx: [] as string[] };
  const pawLayers: string[][] = [];
  let cur: string[] = LY.body;
  const push = (s: string) => cur.push(s);
  const fill = (d: string, colour: string, extra = '') => `<path d="${d}" fill="${colour}" transform="${OFF}"${extra}/>`;
  const ink = (d: string, w = inkW) => `<path d="${d}" ${inkA(w)}/>`;
  const clipped = (id: string, d: string, inner: string) =>
    `<defs><clipPath id="${id}-${uid}"><path d="${d}" transform="${OFF}"/></clipPath></defs><g clip-path="url(#${id}-${uid})">${inner}</g>`;

  const earFill = (side: -1 | 1) => {
    if (look.pattern === 'calico') return side < 0 ? look.accent! : look.accent2!;
    if (look.pattern === 'siamese') return look.accent!;
    return look.fur;
  };
  const tailFill = look.pattern === 'siamese' ? look.accent! : look.pattern === 'calico' ? look.accent2! : look.fur;

  // --- tail (behind)
  const drawTail = () => {
    const prev = cur;
    cur = LY.tail;
    push(fill(tailD, tailFill));
    push(ink(tailD));
    cur = prev;
  };
  drawTail();
  // jointed copy of the same tail, for animation
  const segs = tailSegments(P.tail, P.tailW * 0.72, 3);
  // colour and ink are separate passes so a piece's colour never covers its neighbour's outline
  const tailSegs = segs.map((sg) => `<circle cx="${f1(sg.joint[0])}" cy="${f1(sg.joint[1])}" r="${f1(sg.r)}" fill="${tailFill}" transform="${OFF}"/><path d="${sg.fillD}" fill="${tailFill}" transform="${OFF}"/>`);
  const tailInks = segs.map((sg) => `<path d="${sg.inkD}" ${inkA()}/>`);

  // --- body
  push(fill(bodyD, look.fur));
  {
    // soft cel shadow on the far side and underneath
    const b0 = P.bodyBox;
    push(clipped('bs', bodyD, `<ellipse cx="${f1(b0.cx + b0.rx * 0.75)}" cy="${f1(b0.cy + b0.ry * 0.55)}" rx="${f1(b0.rx * 0.85)}" ry="${f1(b0.ry * 0.9)}" fill="${shade(look.fur, look.dark ? 0.25 : 0.09)}"/>`));
  }
  const bb = P.bodyBox;
  if (look.pattern === 'tuxedo') {
    push(clipped('tb', bodyD, `<ellipse cx="${bb.cx}" cy="${bb.cy + bb.ry * 0.15}" rx="${bb.rx * 0.48}" ry="${bb.ry * 0.85}" fill="${look.accent}" transform="${OFF}"/>`));
  } else if (look.pattern === 'calico') {
    push(clipped('cb', bodyD, `<ellipse cx="${bb.cx + bb.rx * 0.55}" cy="${bb.cy - bb.ry * 0.1}" rx="${bb.rx * 0.6}" ry="${bb.ry * 0.7}" fill="${look.accent2}" transform="${OFF}"/><ellipse cx="${bb.cx - bb.rx * 0.6}" cy="${bb.cy + bb.ry * 0.5}" rx="${bb.rx * 0.45}" ry="${bb.ry * 0.5}" fill="${look.accent}" transform="${OFF}"/>`));
  } else if (look.fluffy) {
    push(clipped('fb', bodyD, `<ellipse cx="${bb.cx}" cy="${bb.cy - bb.ry * 0.2}" rx="${bb.rx * 0.5}" ry="${bb.ry * 0.6}" fill="#FFFDF7" transform="${OFF}"/>`));
  }
  push(ink(bodyD));
  if (look.pattern === 'tabby') {
    const d =
      dash([bb.cx - bb.rx * 0.95, bb.cy - bb.ry * 0.1], [bb.cx - bb.rx * 0.6, bb.cy - bb.ry * 0.05], r) +
      dash([bb.cx - bb.rx * 0.97, bb.cy + bb.ry * 0.25], [bb.cx - bb.rx * 0.65, bb.cy + bb.ry * 0.3], r) +
      dash([bb.cx + bb.rx * 0.95, bb.cy - bb.ry * 0.05], [bb.cx + bb.rx * 0.62, bb.cy], r);
    push(clipped('bt', bodyD, `<path d="${d}" ${furA(1.8)}/>`));
    push(ink(bodyD));
  }
  // paws: little humps
  for (const [px, py] of P.paws) {
    const pw = 5.2;
    cur = [];
    pawLayers.push(cur);
    const pawFill = look.pattern === 'tuxedo' ? look.accent! : look.pattern === 'siamese' ? look.accent! : look.fur;
    push(`<path d="M${f1(px - pw)} ${f1(py)}C${f1(px - pw)} ${f1(py - 7)} ${f1(px + pw)} ${f1(py - 7)} ${f1(px + pw)} ${f1(py)}Z" fill="${pawFill}" transform="${OFF}"/>`);
    push(`<path d="M${f1(px - pw)} ${f1(py)}C${f1(px - pw)} ${f1(py - 7)} ${f1(px + pw)} ${f1(py - 7)} ${f1(px + pw)} ${f1(py)}" ${inkA()}/>`);
  }

  // --- neck accessories (sit under the chin)
  cur = LY.neck;
  const chin: Pt = rotPt([h.cx, h.cy + h.ry * 0.98], h.rot, [h.cx, h.cy]);
  if (look.accessory === 'scarf' || look.accessory === 'flowerScarf') {
    const col = '#7E5A9E';
    const cw = h.rx * 0.7;
    const band = `M${f1(chin[0] - cw)} ${f1(chin[1] - 4)}Q${f1(chin[0])} ${f1(chin[1] + 3)} ${f1(chin[0] + cw)} ${f1(chin[1] - 4)}L${f1(chin[0] + cw)} ${f1(chin[1] + 1)}Q${f1(chin[0])} ${f1(chin[1] + 8)} ${f1(chin[0] - cw)} ${f1(chin[1] + 1)}Z`;
    const tail = `M${f1(chin[0] + cw * 0.25)} ${f1(chin[1] + 3)}L${f1(chin[0] + cw * 0.62)} ${f1(chin[1] + 16)}L${f1(chin[0] + cw * 0.15)} ${f1(chin[1] + 17)}L${f1(chin[0] - cw * 0.05)} ${f1(chin[1] + 4)}Z`;
    const fringe = [0, 1, 2, 3].map((k) => `M${f1(chin[0] + cw * (0.18 + k * 0.13))} ${f1(chin[1] + 16.6 - k * 0.3)}l${f1(0.4)} 2.2`).join('');
    const dots = [[-0.5, 0.5], [-0.1, 2.6], [0.35, 1.4], [0.42, 9], [0.3, 13]].map(([dx, dy]) => `<circle cx="${f1(chin[0] + cw * dx)}" cy="${f1(chin[1] + dy)}" r="0.7" fill="#C9A9E6"/>`).join('');
    push(`<path d="${tail}" fill="${shade(col, 0.12)}" stroke="${LINE}" stroke-width="${inkW}" stroke-linejoin="round"/><path d="${fringe}" stroke="${LINE}" stroke-width="0.9" stroke-linecap="round"/>`);
    push(`<path d="${band}" fill="${col}" stroke="${LINE}" stroke-width="${inkW}" stroke-linejoin="round"/>${dots}`);
  }
  if (look.accessory === 'bell') {
    const col = '#FF8FA3';
    const cw = h.rx * 0.62;
    push(`<path d="M${f1(chin[0] - cw)} ${f1(chin[1] - 3)}Q${f1(chin[0])} ${f1(chin[1] + 5)} ${f1(chin[0] + cw)} ${f1(chin[1] - 3)}" fill="none" stroke="${col}" stroke-width="3.6" stroke-linecap="round"/>`);
    if (look.accessory === 'bell') {
      push(`<circle cx="${f1(chin[0])}" cy="${f1(chin[1] + 2.4)}" r="3.2" fill="#FFBC5E"/><path d="M${f1(chin[0] - 1.6)} ${f1(chin[1] + 3.4)}h3.2" stroke="#E09A3A" stroke-width="0.8" stroke-linecap="round"/>`);
    } else {
      push(`<path d="M${f1(chin[0] + cw * 0.5)} ${f1(chin[1])}l3 8 4 -2 -3 -7" fill="${col}"/>`);
    }
  }

  // --- head group (ears, head, face) — rotated as one
  const g: string[] = [];
  const gp = (s: string) => g.push(s);
  const earSvg: string[] = [];
  for (const [e, side] of [[eL, -1], [eR, 1]] as const) {
    const one =
      fill(e.outer, earFill(side)) + (look.ears !== 'fold' ? `<path d="${e.inner}" fill="${look.dark ? shade(EAR_IN, 0.25) : EAR_IN}" transform="${OFF}"/>` : '') + ink(e.outer);
    earSvg.push(one);
    gp(one);
  }
  const earsEnd = g.length;
  // fluffy cheek tufts poking out at the sides (drawn behind the head)
  for (const sx of [-1, 1]) {
    const bx = h.cx + sx * h.rx * 0.93;
    const by = h.cy + h.ry * 0.32;
    const tuft = `M${f1(bx - sx * 2)} ${f1(by - 3.6)}L${f1(bx + sx * 2.4)} ${f1(by - 1.4)}L${f1(bx + sx * 0.4)} ${f1(by + 0.4)}L${f1(bx + sx * 2)} ${f1(by + 2.2)}L${f1(bx - sx * 2.2)} ${f1(by + 3.6)}Z`;
    const rt = (d: string) => (h.rot ? `<g transform="rotate(${h.rot} ${h.cx} ${h.cy})">${d}</g>` : d);
    gp(rt(`<path d="${tuft}" fill="${look.fur}" stroke="${LINE}" stroke-width="${inkW}" stroke-linejoin="round"/>`));
  }
  gp(fill(headD, look.fur));

  const hx = h.cx;
  const hy = h.cy;
  if (look.pattern === 'tuxedo') {
    gp(clipped('th', headD, `<path d="M${hx} ${hy - h.ry * 0.25}C${hx - 6} ${hy + 2} ${hx - h.rx * 0.62} ${hy + 4} ${hx - h.rx * 0.6} ${hy + h.ry * 0.7}C${hx - h.rx * 0.4} ${hy + h.ry * 1.2} ${hx + h.rx * 0.4} ${hy + h.ry * 1.2} ${hx + h.rx * 0.6} ${hy + h.ry * 0.7}C${hx + h.rx * 0.62} ${hy + 4} ${hx + 6} ${hy + 2} ${hx} ${hy - h.ry * 0.25}Z" fill="${look.accent}" transform="${OFF}"/>`));
  } else if (look.pattern === 'calico') {
    gp(clipped('ch', headD, `<ellipse cx="${hx - h.rx * 0.65}" cy="${hy - h.ry * 0.55}" rx="${h.rx * 0.6}" ry="${h.ry * 0.55}" fill="${look.accent}" transform="${OFF}"/><ellipse cx="${hx + h.rx * 0.8}" cy="${hy - h.ry * 0.5}" rx="${h.rx * 0.42}" ry="${h.ry * 0.5}" fill="${look.accent2}" transform="${OFF}"/>`));
  } else if (look.pattern === 'siamese') {
    gp(clipped('sh', headD, `<ellipse cx="${hx}" cy="${hy + h.ry * 0.42}" rx="${h.rx * 0.5}" ry="${h.ry * 0.5}" fill="${look.accent}" opacity="0.85" transform="${OFF}"/>`));
  }
  gp(ink(headD, inkW));
  if (look.pattern === 'tabby') {
    const d =
      dash([hx, hy - h.ry * 0.92], [hx, hy - h.ry * 0.6], r) +
      dash([hx - 6.5, hy - h.ry * 0.88], [hx - 5.5, hy - h.ry * 0.62], r) +
      dash([hx + 6.5, hy - h.ry * 0.88], [hx + 5.5, hy - h.ry * 0.62], r);
    gp(`<path d="${d}" ${furA(1.9)}/>`);
  }

  // face, built as depth layers (eyes, muzzle, cheeks) so an animator can
  // parallax them for a turning head; the static face is assembled below.
  const ex = h.rx * 0.4;
  const ey = hy + h.ry * 0.12;
  const L = hx - ex;
  const R = hx + ex;
  const fs = (d: string, w = 1.3, col = feat) =>
    `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // big amber eyes with a small dark pupil and a tiny highlight
  const eyeR = h.rx * 0.22;
  const amberEye = (x: number, k = 1, lid = 0, slant = 0) => {
    const rx = eyeR * k;
    const ry = eyeR * 1.08 * k;
    const id = `e${x < hx ? 'l' : 'r'}${Math.round(lid * 10)}${Math.round(slant * 10)}-${uid}`;
    // a lid: the top of the eye cut flat (grumpy) and/or slanted (sad)
    const sx = x < hx ? 1 : -1;
    const cut = lid || slant
      ? `<defs><clipPath id="${id}"><path d="M${f1(x - rx - 1)} ${f1(ey - ry + 2 * ry * lid + slant * sx * 2.4)}L${f1(x + rx + 1)} ${f1(ey - ry + 2 * ry * lid - slant * sx * 2.4)}L${f1(x + rx + 1)} ${f1(ey + ry + 1)}L${f1(x - rx - 1)} ${f1(ey + ry + 1)}Z"/></clipPath></defs>`
      : '';
    const clip = cut ? ` clip-path="url(#${id})"` : '';
    return (
      cut +
      `<g${clip}><ellipse cx="${f1(x)}" cy="${f1(ey)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${EYE}"/>` +
      `<ellipse cx="${f1(x)}" cy="${f1(ey + ry * 0.45)}" rx="${f1(rx * 0.8)}" ry="${f1(ry * 0.45)}" fill="#FFD77E" opacity="0.8"/>` +
      `<ellipse cx="${f1(x + 0.25 * k)}" cy="${f1(ey + 0.2)}" rx="${f1(rx * 0.5)}" ry="${f1(ry * 0.72)}" fill="${INK}"/>` +
      `<circle cx="${f1(x - rx * 0.3)}" cy="${f1(ey - ry * 0.36)}" r="${f1(rx * 0.28)}" fill="#fff"/>` +
      `<circle cx="${f1(x + rx * 0.32)}" cy="${f1(ey + ry * 0.32)}" r="${f1(rx * 0.12)}" fill="#fff"/></g>` +
      `<ellipse cx="${f1(x)}" cy="${f1(ey)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${INK}" stroke-width="0.9"${clip}/>` +
      (lid ? `<path d="M${f1(x - rx)} ${f1(ey - ry + 2 * ry * lid + slant * sx * 2.4)}L${f1(x + rx)} ${f1(ey - ry + 2 * ry * lid - slant * sx * 2.4)}" stroke="${look.dark ? tint(look.fur, 0.25) : shade(look.fur, 0.3)}" stroke-width="0.9" stroke-linecap="round"/>` : '')
    );
  };
  const dotEye = (x: number, big = false) => amberEye(x, big ? 1.12 : 1);
  const eyesSquint = fs(`M${L - 3.2} ${ey - 0.6}L${L + 2.6} ${ey + 0.8}L${L - 2.6} ${ey + 2.2}`) + fs(`M${R + 3.2} ${ey - 0.6}L${R - 2.6} ${ey + 0.8}L${R + 2.6} ${ey + 2.2}`);
  const eyesClosed = fs(`M${L - 3.6} ${ey + 0.5}Q${L} ${ey + 2.6} ${L + 3.6} ${ey + 0.5}`) + fs(`M${R - 3.6} ${ey + 0.5}Q${R} ${ey + 2.6} ${R + 3.6} ${ey + 0.5}`);
  const eyesFor = (m: Mood): string => {
    switch (m) {
      case 'happy':
        return fs(`M${L - 3.8} ${ey + 1.4}Q${L} ${ey - 4} ${L + 3.8} ${ey + 1.4}`) + fs(`M${R - 3.8} ${ey + 1.4}Q${R} ${ey - 4} ${R + 3.8} ${ey + 1.4}`);
      case 'sleepy':
        return fs(`M${L - 3.8} ${ey}Q${L} ${ey + 3.4} ${L + 3.8} ${ey}`) + fs(`M${R - 3.8} ${ey}Q${R} ${ey + 3.4} ${R + 3.8} ${ey}`);
      case 'love': {
        const ht = (x: number) =>
          `<path d="M${x} ${ey + 3.6}C${x - 6} ${ey - 0.6} ${x - 3.4} ${ey - 5.4} ${x} ${ey - 2.2}C${x + 3.4} ${ey - 5.4} ${x + 6} ${ey - 0.6} ${x} ${ey + 3.6}Z" fill="#FF5C80" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`;
        return ht(L) + ht(R);
      }
      case 'smug':
        // flat-lidded, unimpressed
        return amberEye(L, 1, 0.42) + amberEye(R, 1, 0.42);
      case 'shocked':
        return amberEye(L - 0.5, 1.25) + amberEye(R + 0.5, 1.25);
      case 'sad':
        return amberEye(L, 1.08, 0.12, 0.9) + amberEye(R, 1.08, 0.12, 0.9) + `<path d="M${L - 2.6} ${ey + eyeR + 1.6}Q${L - 4.6} ${ey + eyeR + 5} ${L - 2.6} ${ey + eyeR + 6}Q${L - 0.6} ${ey + eyeR + 5} ${L - 2.6} ${ey + eyeR + 1.6}Z" fill="${TEAR}"/>`;
      default:
        return dotEye(L) + dotEye(R);
    }
  };
  // eyes that can close: anything but already-closed arcs (happy, sleepy) and hearts
  const canBlink = !['happy', 'sleepy', 'love'].includes(mood);
  const eyesOpen = eyesFor(mood);
  const lashes =
    look.accessory === 'lashes' && !['happy', 'sleepy'].includes(mood)
      ? fs(`M${L - 3.4} ${ey - 3.4}l-2.6 -1.6M${L - 3.8} ${ey - 1.2}l-3 -0.4`, 1.5) + fs(`M${R + 3.4} ${ey - 3.4}l2.6 -1.6M${R + 3.8} ${ey - 1.2}l3 -0.4`, 1.5)
      : '';
  // nose + mouth
  const ny = hy + h.ry * 0.36;
  const mouthLine = look.pattern === 'tuxedo' ? INK : feat;
  const noseCol = look.dark ? '#1A1A1F' : '#E8877C';
  const nose = `<path d="M${hx - 1.4} ${ny - 0.8}H${hx + 1.4}L${hx} ${ny + 0.8}Z" fill="${noseCol}" stroke="${noseCol}" stroke-width="0.8" stroke-linejoin="round"/>`;
  const mouthYawn = `<ellipse cx="${hx}" cy="${ny + 6.4}" rx="4.4" ry="5.6" fill="${INK}"/><ellipse cx="${hx}" cy="${ny + 9.6}" rx="2.8" ry="2" fill="${BLUSH}"/>`;
  const mouthFor = (m: Mood): string => {
    switch (m) {
      case 'happy':
      case 'love':
        return `<path d="M${hx - 3.6} ${ny + 2.4}Q${hx} ${ny + 8.6} ${hx + 3.6} ${ny + 2.4}Z" fill="${INK}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><ellipse cx="${hx}" cy="${ny + 5.2}" rx="1.7" ry="1.1" fill="${BLUSH}"/>`;
      case 'shocked':
        return `<ellipse cx="${hx}" cy="${ny + 5.4}" rx="2.4" ry="3" fill="${INK}"/>`;
      case 'sad':
        return fs(`M${hx - 3} ${ny + 5.2}Q${hx} ${ny + 2.6} ${hx + 3} ${ny + 5.2}`, 0.9, mouthLine);
      case 'smug':
        return fs(`M${hx - 3} ${ny + 2.8}Q${hx - 1.5} ${ny + 4.4} ${hx} ${ny + 2.6}Q${hx + 1.7} ${ny + 3.9} ${hx + 3.6} ${ny + 1.8}`, 0.9, mouthLine);
      default:
        return fs(`M${hx - 2.8} ${ny + 2.2}Q${hx - 1.4} ${ny + 4} ${hx} ${ny + 2.2}Q${hx + 1.4} ${ny + 4} ${hx + 2.8} ${ny + 2.2}`, 0.9, mouthLine);
    }
  };
  const tongue = `<path d="M${hx - 1.8} ${ny + 4}Q${hx - 1.8} ${ny + 7.6} ${hx} ${ny + 7.6}Q${hx + 1.8} ${ny + 7.6} ${hx + 1.8} ${ny + 4}Z" fill="${BLUSH}" stroke="${INK}" stroke-width="0.9"/>`;
  // blush hatch marks, freckles, whiskers
  let cheeks = '';

  if (look.accessory === 'freckles') {
    const fy = hy + h.ry * 0.25;
    cheeks += [[-0.62, 0], [-0.52, 0.16], [-0.72, 0.18], [0.62, 0], [0.52, 0.16], [0.72, 0.18]]
      .map(([dx, dy]) => `<circle cx="${f1(hx + dx * h.rx)}" cy="${f1(fy + dy * h.ry)}" r="0.9" fill="${look.accent}"/>`)
      .join('');
  }
  const wy = hy + h.ry * 0.3;
  const wc = look.dark ? WHISKER : OUTLINE;
  // fine whiskers fanning out from the cheeks
  // a hint of blush, and short whiskers flicking out past the cheeks
  if (!look.dark && mood !== 'shocked') cheeks += [-1, 1].map((sx) => `<ellipse cx="${f1(hx + sx * h.rx * 0.6)}" cy="${f1(hy + h.ry * 0.4)}" rx="${f1(h.rx * 0.17)}" ry="${f1(h.rx * 0.1)}" fill="#F7A0A0" opacity="0.35"/>`).join('');
  const wsk = (sx: number) => [-2.2, 0, 2.2].map((dy, k) => `M${f1(hx + sx * h.rx * 0.95)} ${f1(wy + 0.6 + k * 1.4)}l${f1(sx * h.rx * 0.32)} ${f1(dy * 0.7)}`).join('');
  cheeks += `<path d="${wsk(-1)}${wsk(1)}" fill="none" stroke="${wc}" stroke-width="0.7" stroke-linecap="round"/>`;

  // the static face, as before
  const faceStart = g.length;
  gp((opts.yawn ? eyesSquint : opts.blink && canBlink ? eyesClosed : eyesOpen) + lashes);
  gp(nose + (opts.yawn ? mouthYawn : mouthFor(mood)) + (opts.blep && !opts.yawn ? tongue : ''));
  gp(cheeks);
  const faceEnd = g.length;
  // head accessories
  if (look.accessory === 'bow') {
    const bx = hx + h.rx * 0.58;
    const by = hy - h.ry * 0.78;
    gp(
      `<g transform="translate(${f1(bx)} ${f1(by)}) rotate(16)"><path d="M0 0C-5 -6 -9.5 -1.5 -7 2.6C-5 5.2 -2 2.4 0 0ZM0 0C5 -6 9.5 -1.5 7 2.6C5 5.2 2 2.4 0 0Z" fill="#FFB3C7"/><circle r="1.9" fill="#FF8FA3"/></g>`,
    );
  }
  if (look.accessory === 'flower' || look.accessory === 'flowerScarf') {
    const fx = hx - h.rx * 0.66;
    const fy = hy - h.ry * 0.72;
    const petals = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4" rx="3" ry="3.8" fill="#fff" stroke="${LINE}" stroke-width="0.9" transform="rotate(${a})"/>`).join('');
    gp(`<g transform="translate(${f1(fx)} ${f1(fy)})">${petals}<circle r="2.6" fill="#F7B52C" stroke="${LINE}" stroke-width="0.8"/></g>`);
  }
  if (look.accessory === 'bowtie') {
    gp(
      `<g transform="translate(${f1(hx)} ${f1(hy + h.ry * 1.02)})" stroke-linejoin="round"><path d="M0 0L-7 -4L-7 4Z" fill="#A48AFF"/><path d="M0 0L7 -4L7 4Z" fill="#A48AFF"/><circle r="1.9" fill="#805EFE"/></g>`,
    );
  }
  const rot = (x: string[]) => `<g transform="rotate(${h.rot} ${h.cx} ${h.cy})">${x.join('')}</g>`;
  LY.head.push(rot([...g.slice(0, faceStart), ...g.slice(faceEnd)]));
  LY.face.push(rot(g.slice(faceStart, faceEnd)));
  // rig layers: head without ears/face, ears apart, face split by depth
  const rig = {
    headOnly: rot([...g.slice(earsEnd, faceStart), ...g.slice(faceEnd)]),
    earL: rot([earSvg[0]]),
    earR: rot([earSvg[1]]),
    eyesOpen: rot([eyesOpen + lashes]),
    eyesClosed: canBlink ? rot([eyesClosed + lashes]) : '',
    eyesSquint: rot([eyesSquint]),
    muzzle: rot([nose + mouthFor(mood)]),
    yawnMouth: rot([mouthYawn]),
    tongue: rot([tongue]),
    cheeks: rot([cheeks]),
  };
  const rp = (p: Pt) => rotPt(p, h.rot, [h.cx, h.cy]);
  const rigPivots = { earL: rp(earPivot(-1)), earR: rp(earPivot(1)), eyes: rp([hx, ey + 1]), mouth: rp([hx, ny + 2]) };

  // --- mood doodles around the cat
  cur = LY.fx;
  const top = h.cy - h.ry * 1.4;
  switch (mood) {
    case 'happy':
    case 'neutral': {
      if (mood === 'happy') {
        const star = (x: number, y: number, s: number) =>
          `<path d="M${x} ${y - s}Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y}Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s}Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y}Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s}Z" fill="#FFD166" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`;
        push(star(87, 20, 4.2) + star(13, 30, 3));
      }
      break;
    }
    case 'smug':
      push(`<g fill="${LINE}"><circle cx="81" cy="${f1(top + 6)}" r="1.4"/><circle cx="86" cy="${f1(top + 4)}" r="1.4"/><circle cx="91" cy="${f1(top + 2)}" r="1.4"/></g>`);
      break;
    case 'shocked':
      push(
        `<path d="M14 10L15.4 25" ${inkA(3)}/><circle cx="15.9" cy="30.6" r="1.8" fill="${INK}"/>` +
          `<path d="M86 22Q82.6 28.4 86 30.6Q89.4 28.4 86 22Z" fill="${TEAR}" stroke="${INK}" stroke-width="1.1"/>`,
      );
      break;
    case 'sad': {
      // a tiny personal rain cloud
      const cy = Math.max(10, top - 2);
      push(
        `<path d="M36 ${cy + 4}C32 ${cy + 4} 32 ${cy - 2} 36.6 ${cy - 2}C37 ${cy - 7} 45 ${cy - 8} 47 ${cy - 3.4}C49 ${cy - 7.6} 57.6 ${cy - 6} 57 ${cy - 1}C61.6 ${cy - 1.4} 62 ${cy + 4} 58 ${cy + 4}Z" fill="#E6E9F2" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>` +
          `<path d="M40 ${cy + 8}l-1 3M47 ${cy + 8}l-1 3M54 ${cy + 8}l-1 3" stroke="${TEAR}" stroke-width="1.8" stroke-linecap="round"/>`,
      );
      break;
    }
    case 'sleepy':
      push(`<path d="M64 26H71L64 33H71M75 16H80L75 21H80" ${inkA(1.9)}/>`);
      break;
    case 'love':
      push(`<path d="M86 26C80 21 83 15.6 86 19.4C89 15.6 92 21 86 26Z" fill="#FF5C80" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M15 34C11 30.6 13 27 15 29.6C17 27 19 30.6 15 34Z" fill="#FF8FB1" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`);
      break;
  }

  let vb = '0 0 100 100';
  if (opts.crop === 'head') {
    const sz = h.rx * 2.5;
    vb = `${f1(h.cx - sz / 2)} ${f1(h.cy - sz * 0.56)} ${f1(sz)} ${f1(sz)}`;
  }
  const wrap = (x: string[]) => (x.length ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${x.join('')}</svg>` : '');
  // raised grooming paw: a little mitten with toe beans, beside the mouth
  const gp0 = rotPt([h.cx + h.rx * 0.32, h.cy + h.ry * 0.62], h.rot, [h.cx, h.cy]);
  const pawCol = look.pattern === 'tuxedo' || look.pattern === 'siamese' ? look.accent! : look.fur;
  const mitten = smooth(wobble(ellipse(gp0[0], gp0[1], 5.4, 6.4, 24), 0.35, seed('gpaw')));
  const groomPaw = P.paws.length
    ? wrap([
        `<g transform="rotate(-18 ${f1(gp0[0])} ${f1(gp0[1])})">` +
          `<path d="${mitten}" fill="${pawCol}" transform="${OFF}"/>` +
          `<path d="${mitten}" ${inkA(1.9)}/>` +
          `<ellipse cx="${f1(gp0[0])}" cy="${f1(gp0[1] + 1.4)}" rx="2.3" ry="1.9" fill="${PINK}"/>` +
          [-2.6, 0, 2.6].map((dx) => `<circle cx="${f1(gp0[0] + dx)}" cy="${f1(gp0[1] - 2.6 - (dx === 0 ? 0.8 : 0))}" r="1.05" fill="${PINK}"/>`).join('') +
          `</g>`,
      ])
    : '';
  const neck = rotPt([h.cx, h.cy + h.ry * 0.85], h.rot, [h.cx, h.cy]);
  return {
    viewBox: vb,
    tail: wrap(LY.tail),
    tailFront: P.tailFront,
    body: wrap(LY.body),
    paws: pawLayers.map(wrap),
    groomPaw,
    neck: wrap(LY.neck),
    head: wrap(LY.head),
    face: wrap(LY.face),
    fx: wrap(LY.fx),
    rig: {
      tailSegs: tailSegs.map((x) => wrap([x])),
      tailInks: tailInks.map((x) => wrap([x])),
      headOnly: wrap([rig.headOnly]),
      earL: wrap([rig.earL]),
      earR: wrap([rig.earR]),
      eyesOpen: wrap([rig.eyesOpen]),
      eyesClosed: rig.eyesClosed ? wrap([rig.eyesClosed]) : '',
      eyesSquint: wrap([rig.eyesSquint]),
      muzzle: wrap([rig.muzzle]),
      yawnMouth: wrap([rig.yawnMouth]),
      tongue: wrap([rig.tongue]),
      cheeks: wrap([rig.cheeks]),
      pivots: {
        tailJoints: segs.map((sg) => [sg.joint[0], sg.joint[1]] as [number, number]),
        earL: [rigPivots.earL[0], rigPivots.earL[1]],
        earR: [rigPivots.earR[0], rigPivots.earR[1]],
        eyes: [rigPivots.eyes[0], rigPivots.eyes[1]],
        mouth: [rigPivots.mouth[0], rigPivots.mouth[1]],
      },
    },
    pivot: { neck: [neck[0], neck[1]], tail: [P.tail[0][0], P.tail[0][1]], paws: P.paws.map(([x, y]) => [x, y - 3] as [number, number]), face: [h.cx, h.cy + h.ry * 0.12], groomPaw: [gp0[0], gp0[1]] },
  };
}

/** Paper colour used behind the cats (exported for previews). */
export const PAPER_COLOUR = PAPER;
