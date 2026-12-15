/**
 * Purrventory cat faces — original artwork, generated as SVG strings.
 *
 * Single source of truth: the app renders these via react-native-svg's SvgXml,
 * and scripts/export-svgs.ts uses the same function to produce the app icon,
 * splash and preview sheet. No imports so it runs under plain Node too.
 *
 * Every coat has its own personality: head shape, ears, eye colour and an
 * accessory. Animation frames (blink, ear twitch, "petted" love eyes) are
 * options on the same function; src/ui/AnimatedCat.tsx swaps between them.
 *
 * viewBox is 0 0 100 100.
 */

export type Mood = 'neutral' | 'happy' | 'smug' | 'shocked' | 'sad' | 'sleepy' | 'love';
export type Pattern = 'plain' | 'tabby' | 'tuxedo' | 'calico' | 'siamese';
export type HeadShape = 'round' | 'chubby' | 'fluffy' | 'slim';
export type EarShape = 'pointy' | 'tall' | 'round' | 'fold';
export type Accessory = 'none' | 'bowtie' | 'bow' | 'flower' | 'bell' | 'lashes' | 'tuft' | 'freckles';

export interface CatLook {
  fur: string;
  pattern: Pattern;
  head: HeadShape;
  ears: EarShape;
  iris: string; // eye colour
  iris2?: string; // second eye colour (odd-eyed)
  accessory: Accessory;
  accent?: string; // stripe / patch / point colour
  accent2?: string; // second patch colour (calico)
  dark?: boolean; // light line-work on dark fur
  nose?: string;
}

export const INK = '#3D2C2E';
const PINK = '#F7A8B8';
const BLUSH = '#FF8FA3';
const TEAR = '#7EC8E3';

/** Preset coats. Keys are stable ids stored in the database. */
export const COATS: Record<string, CatLook & { label: string }> = {
  ginger: { label: 'Ginger tabby', fur: '#F6A55B', pattern: 'tabby', accent: '#D97B2B', head: 'chubby', ears: 'pointy', iris: '#9CCB5A', accessory: 'tuft' },
  grey: { label: 'Fold', fur: '#B9BBCB', pattern: 'tabby', accent: '#8C8EA6', head: 'round', ears: 'fold', iris: '#F2B84B', accessory: 'none' },
  tuxedo: { label: 'Tuxedo', fur: '#3B3440', pattern: 'tuxedo', accent: '#FFFFFF', head: 'round', ears: 'pointy', iris: '#9BE07A', accessory: 'bowtie', dark: true },
  calico: { label: 'Calico', fur: '#FFF7EC', pattern: 'calico', accent: '#F39A4C', accent2: '#4A3F46', head: 'round', ears: 'round', iris: '#6EC1F0', iris2: '#F2B84B', accessory: 'flower' },
  siamese: { label: 'Siamese', fur: '#F7E7CF', pattern: 'siamese', accent: '#7A5747', head: 'slim', ears: 'tall', iris: '#5AA9F0', accessory: 'none' },
  midnight: { label: 'Midnight', fur: '#2F2A35', pattern: 'plain', head: 'round', ears: 'pointy', iris: '#FFD166', accessory: 'bell', dark: true, nose: '#E58FA5' },
  cream: { label: 'Fluffball', fur: '#FBE3C2', pattern: 'plain', head: 'fluffy', ears: 'round', iris: '#A0785A', accessory: 'bow' },
  lilac: { label: 'Lilac', fur: '#D9C7E8', pattern: 'plain', head: 'chubby', ears: 'round', iris: '#8C6BC8', accessory: 'lashes' },
  peach: { label: 'Peaches', fur: '#FFC9B0', pattern: 'plain', head: 'round', ears: 'pointy', iris: '#7BBF8E', accessory: 'freckles', accent: '#C9705A' },
};

export const MOODS: Mood[] = ['neutral', 'happy', 'smug', 'shocked', 'sad', 'sleepy'];

// ---------- geometry ----------

const HEADS: Record<HeadShape, string> = {
  round: 'M50 32 C73 32 88 46 88 63 C88 81 72 92 50 92 C28 92 12 81 12 63 C12 46 27 32 50 32 Z',
  chubby: 'M50 34 C71 34 85 45 88 59 C92 77 79 92 50 92 C21 92 8 77 12 59 C15 45 29 34 50 34 Z',
  fluffy:
    'M50 32 C72 32 86 44 87 56 L94 60 L88 64 L93 70 L86 72 C81 85 67 92 50 92 C33 92 19 85 14 72 L7 70 L12 64 L6 60 L13 56 C14 44 28 32 50 32 Z',
  slim: 'M50 31 C70 31 84 44 85 60 C86 77 67 90 50 92 C33 90 14 77 15 60 C16 44 30 31 50 31 Z',
};

// Left ears (absolute coordinate pairs only, so they can be mirrored).
const EARS: Record<EarShape, { outer: string; inner: string; pivot: [number, number] }> = {
  pointy: { outer: 'M16 52 L20 14 L44 36 Z', inner: 'M23 43 L25 23 L37 35 Z', pivot: [30, 44] },
  tall: { outer: 'M19 50 L20 6 L44 35 Z', inner: 'M25 41 L25 16 L37 34 Z', pivot: [30, 44] },
  round: { outer: 'M16 50 C12 30 20 16 31 19 C38 21 42 28 44 35 Z', inner: 'M22 42 C21 31 25 24 31 26 C35 27 37 31 38 34 Z', pivot: [30, 44] },
  fold: { outer: 'M20 42 C18 28 31 25 42 33 C38 37 30 38 24 44 Z', inner: 'M25 39 C25 32 31 30 37 33 C33 35 30 36 27 39 Z', pivot: [30, 40] },
};

/** Mirror a path made of absolute coordinate pairs across x = 50. */
function mirror(d: string): string {
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 === 0 ? String(100 - Number(n)) : n));
}

const EYE_L: [number, number] = [37, 63];
const EYE_R: [number, number] = [63, 63];

// ---------- layers ----------

function earColours(look: CatLook): [string, string] {
  if (look.pattern === 'calico') return [look.accent ?? look.fur, look.accent2 ?? look.fur];
  if (look.pattern === 'siamese') return [look.accent ?? look.fur, look.accent ?? look.fur];
  return [look.fur, look.fur];
}

function ears(look: CatLook, ol: string, twitch?: 'l' | 'r'): string {
  const e = EARS[look.ears];
  const [cl, cr] = earColours(look);
  const innerFill = look.ears === 'fold' ? look.accent ?? look.fur : PINK;
  const one = (outer: string, inner: string, fill: string, rot: number, px: number, py: number) =>
    `<g transform="rotate(${rot} ${px} ${py})"><path d="${outer}" fill="${fill}"${ol}/>` +
    `<path d="${inner}" fill="${innerFill}" opacity="${look.ears === 'fold' ? 0.55 : 1}"/></g>`;
  return (
    one(e.outer, e.inner, cl, twitch === 'l' ? -14 : 0, e.pivot[0], e.pivot[1]) +
    one(mirror(e.outer), mirror(e.inner), cr, twitch === 'r' ? 14 : 0, 100 - e.pivot[0], e.pivot[1])
  );
}

function pattern(look: CatLook, clip: string): string {
  const a = look.accent ?? INK;
  const g = (inner: string) => `<g clip-path="url(#${clip})">${inner}</g>`;
  switch (look.pattern) {
    case 'tabby':
      return g(
        `<g stroke="${a}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none">` +
          '<path d="M42 44 L45 37 L50 42 L55 37 L58 44"/>' + // the tabby "M"
          '<path d="M10 60 H20"/><path d="M11 67 H18"/><path d="M90 60 H80"/><path d="M89 67 H82"/>' +
          '</g>',
      );
    case 'tuxedo':
      return g(`<path fill="${a}" d="M50 50 C45 60 31 66 32 80 C34 96 66 96 68 80 C69 66 55 60 50 50 Z"/>`);
    case 'calico':
      return g(
        `<ellipse cx="26" cy="42" rx="22" ry="16" fill="${look.accent}"/>` +
          `<ellipse cx="77" cy="46" rx="17" ry="14" fill="${look.accent2}"/>` +
          `<ellipse cx="78" cy="86" rx="10" ry="7" fill="${look.accent}"/>`,
      );
    case 'siamese':
      return g(`<ellipse cx="50" cy="76" rx="18" ry="15" fill="${a}" opacity="0.9"/>`);
    default:
      return '';
  }
}

function lineColour(look: CatLook, onMuzzle = false): string {
  if (onMuzzle && look.pattern === 'tuxedo') return INK;
  return look.dark || (onMuzzle && look.pattern === 'siamese') ? '#FFF3D6' : INK;
}

function eyes(mood: Mood, look: CatLook, blink: boolean, uid: string): string {
  const line = lineColour(look);
  const st = (d: string, w = 3) =>
    `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const [lx, ly] = EYE_L;
  const [rx] = EYE_R;

  // Sparkly open eye: coloured iris, big pupil, two highlights.
  const open = (cx: number, iris: string, lookX = 0, big = false) => {
    const r = big ? 1.12 : 1;
    return (
      `<ellipse cx="${cx}" cy="${ly}" rx="${6.6 * r}" ry="${7.6 * r}" fill="${iris}" stroke="${INK}" stroke-width="1.6"/>` +
      `<ellipse cx="${cx + lookX}" cy="${ly + 0.6}" rx="${4 * r}" ry="${5.2 * r}" fill="${INK}"/>` +
      `<circle cx="${cx + lookX - 2.2}" cy="${ly - 2.6}" r="${2.4 * r}" fill="#fff"/>` +
      `<circle cx="${cx + lookX + 2}" cy="${ly + 2.4}" r="${1.1 * r}" fill="#fff"/>`
    );
  };
  const i1 = look.iris;
  const i2 = look.iris2 ?? look.iris;

  if (blink && mood !== 'happy' && mood !== 'sleepy' && mood !== 'love') {
    return st(`M${lx - 6} ${ly + 1} Q${lx} ${ly + 4} ${lx + 6} ${ly + 1}`) + st(`M${rx - 6} ${ly + 1} Q${rx} ${ly + 4} ${rx + 6} ${ly + 1}`);
  }
  switch (mood) {
    case 'happy':
      return st(`M${lx - 6} ${ly + 2} Q${lx} ${ly - 6} ${lx + 6} ${ly + 2}`) + st(`M${rx - 6} ${ly + 2} Q${rx} ${ly - 6} ${rx + 6} ${ly + 2}`);
    case 'sleepy':
      return st(`M${lx - 6} ${ly} Q${lx} ${ly + 5} ${lx + 6} ${ly}`) + st(`M${rx - 6} ${ly} Q${rx} ${ly + 5} ${rx + 6} ${ly}`);
    case 'love': {
      const heart = (cx: number) =>
        `<path d="M${cx} ${ly + 5} C${cx - 9} ${ly - 1} ${cx - 5} ${ly - 8} ${cx} ${ly - 3} C${cx + 5} ${ly - 8} ${cx + 9} ${ly - 1} ${cx} ${ly + 5} Z" fill="#FF6B8A" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>` +
        `<circle cx="${cx - 2.6}" cy="${ly - 2.6}" r="1.3" fill="#fff"/>`;
      return heart(lx) + heart(rx);
    }
    case 'smug': {
      // Half-lidded side-eye: clip the open eye to its lower half.
      const lid = `lid-${uid}`;
      return (
        `<defs><clipPath id="${lid}"><rect x="0" y="${ly - 1}" width="100" height="20"/></clipPath></defs>` +
        `<g clip-path="url(#${lid})">${open(lx, i1, 2.4)}${open(rx, i2, 2.4)}</g>` +
        st(`M${lx - 8} ${ly - 1} H${lx + 7}`, 2.8) +
        st(`M${rx - 7} ${ly - 1} H${rx + 8}`, 2.8)
      );
    }
    case 'shocked': {
      const big = (x: number) =>
        `<circle cx="${x}" cy="${ly - 1}" r="8.2" fill="#fff" stroke="${INK}" stroke-width="2"/>` +
        `<circle cx="${x}" cy="${ly - 1}" r="2.8" fill="${INK}"/>`;
      return big(lx - 1) + big(rx + 1);
    }
    case 'sad':
      return (
        open(lx, i1, 0, true) +
        open(rx, i2, 0, true) +
        st(`M${lx - 8} ${ly - 11} L${lx + 3} ${ly - 14}`, 2.4) +
        st(`M${rx + 8} ${ly - 11} L${rx - 3} ${ly - 14}`, 2.4) +
        `<path d="M${lx - 5} ${ly + 8} Q${lx - 8} ${ly + 13} ${lx - 5} ${ly + 15} Q${lx - 2} ${ly + 13} ${lx - 5} ${ly + 8} Z" fill="${TEAR}"/>`
      );
    default:
      return open(lx, i1) + open(rx, i2);
  }
}

function mouth(mood: Mood, look: CatLook): string {
  const line = lineColour(look, true);
  const nose = `<path d="M47.4 70.5 H52.6 L50 73.4 Z" fill="${look.nose ?? PINK}" stroke="${look.nose ?? PINK}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const s = (d: string) =>
    `<path d="${d}" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  switch (mood) {
    case 'shocked':
      return nose + `<ellipse cx="50" cy="80" rx="3.6" ry="4.6" fill="${INK}" stroke="${line}" stroke-width="1.2"/><ellipse cx="50" cy="82.4" rx="2.3" ry="1.7" fill="${BLUSH}"/>`;
    case 'sad':
      return nose + s('M45.5 80 Q50 76.5 54.5 80');
    case 'smug':
      return nose + s('M45.5 75.5 Q47.8 78 50 75.2 Q52.2 77.2 55.5 74.2');
    case 'happy':
    case 'love':
      // open little smile with tongue
      return (
        nose +
        `<path d="M45.5 75 Q47.8 78 50 75 Q52.2 78 54.5 75 Q50 83 45.5 75 Z" fill="${INK}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/>` +
        `<ellipse cx="50" cy="78.6" rx="2.2" ry="1.4" fill="${BLUSH}"/>`
      );
    default:
      return nose + s('M45.5 75.5 Q47.8 78 50 75.5 Q52.2 78 54.5 75.5');
  }
}

function cheeks(mood: Mood, look: CatLook): string {
  if (mood === 'shocked') return '';
  const op = look.dark ? 0.65 : 0.5;
  const o = mood === 'sad' ? 0.3 : op;
  if (look.accessory === 'lashes') {
    // little heart-shaped blush
    const h = (cx: number) =>
      `<path d="M${cx} 76 C${cx - 6} 72 ${cx - 4} 67.5 ${cx} 70.5 C${cx + 4} 67.5 ${cx + 6} 72 ${cx} 76 Z" fill="${BLUSH}" opacity="${o}"/>`;
    return h(24) + h(76);
  }
  return (
    `<ellipse cx="25" cy="73" rx="6" ry="3.6" fill="${BLUSH}" opacity="${o}"/>` +
    `<ellipse cx="75" cy="73" rx="6" ry="3.6" fill="${BLUSH}" opacity="${o}"/>`
  );
}

function whiskers(look: CatLook): string {
  const c = look.dark ? '#B9AFC2' : INK;
  return (
    `<g stroke="${c}" stroke-width="1.4" stroke-linecap="round" opacity="0.7" fill="none">` +
    '<path d="M21 71 Q12 68 4 68"/><path d="M21 75 Q12 75 5 78"/><path d="M79 71 Q88 68 96 68"/><path d="M79 75 Q88 75 95 78"/>' +
    '</g>'
  );
}

function accessory(look: CatLook): string {
  switch (look.accessory) {
    case 'bowtie':
      return (
        '<g transform="translate(50 92)" stroke-linejoin="round">' +
        `<path d="M0 0 L-11 -6 L-11 6 Z" fill="#E4576E" stroke="${INK}" stroke-width="1.6"/>` +
        `<path d="M0 0 L11 -6 L11 6 Z" fill="#E4576E" stroke="${INK}" stroke-width="1.6"/>` +
        `<circle r="3" fill="#C63E57" stroke="${INK}" stroke-width="1.4"/></g>`
      );
    case 'bow':
      return (
        '<g transform="translate(71 33) rotate(18)" stroke-linejoin="round">' +
        `<path d="M0 0 C-8 -9 -14 -2 -10 4 C-7 8 -3 4 0 0 Z" fill="#FF8FB1" stroke="${INK}" stroke-width="1.6"/>` +
        `<path d="M0 0 C8 -9 14 -2 10 4 C7 8 3 4 0 0 Z" fill="#FF8FB1" stroke="${INK}" stroke-width="1.6"/>` +
        `<circle r="2.6" fill="#FF6B8A" stroke="${INK}" stroke-width="1.4"/></g>`
      );
    case 'flower': {
      const petals = [0, 72, 144, 216, 288]
        .map((a) => `<ellipse cx="0" cy="-4.4" rx="3" ry="4" fill="#FFFFFF" stroke="${INK}" stroke-width="1.2" transform="rotate(${a})"/>`)
        .join('');
      return `<g transform="translate(25 36)">${petals}<circle r="2.6" fill="#FFD166" stroke="${INK}" stroke-width="1.2"/></g>`;
    }
    case 'bell':
      return (
        `<path d="M26 87 Q50 99 74 87" fill="none" stroke="#E4576E" stroke-width="4.5" stroke-linecap="round"/>` +
        `<circle cx="50" cy="94.5" r="4.6" fill="#FFD166" stroke="${INK}" stroke-width="1.5"/>` +
        `<path d="M47.5 95.5 H52.5" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`
      );
    case 'lashes': {
      const l = (x: number, dir: number) =>
        `<path d="M${x} 58 L${x + 4 * dir} 55.5 M${x + 0.5 * dir} 61 L${x + 5 * dir} 60" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`;
      return l(30.5, -1) + l(69.5, 1);
    }
    case 'tuft':
      return `<path d="M44 34 C45 26 49 24 50 28 C51 23 56 24 55 31" fill="${look.fur}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
    case 'freckles': {
      const f = look.accent ?? '#E89B7F';
      return [
        [21, 68], [25, 66.5], [23, 70.5], [79, 68], [75, 66.5], [77, 70.5],
      ].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="${f}"/>`).join('');
    }
    default:
      return '';
  }
}

function moodFx(mood: Mood): string {
  switch (mood) {
    case 'shocked':
      return (
        `<path d="M91 30 Q87 37 91 40 Q95 37 91 30 Z" fill="${TEAR}" stroke="${INK}" stroke-width="1.2"/>` +
        `<g stroke="${INK}" stroke-width="2" stroke-linecap="round"><path d="M7 24 L12 29"/><path d="M4 33 L10 34"/></g>`
      );
    case 'sleepy':
      return (
        `<g fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">` +
        '<path d="M80 8 H88 L80 16 H88"/><path d="M91 21 H96 L91 26 H96"/></g>'
      );
    case 'happy':
      return `<path d="M89 24 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z" fill="#FFD166" stroke="${INK}" stroke-width="1"/>`;
    case 'love':
      return `<path d="M88 30 C82 25 85 19 88 23 C91 19 94 25 88 30 Z" fill="#FF6B8A" stroke="${INK}" stroke-width="1.1"/>`;
    default:
      return '';
  }
}

export interface CatOptions {
  mood?: Mood;
  /** Background circle colour; omit for transparent. */
  bg?: string;
  /** Unique suffix for clip-path ids when many cats share a DOM (web). */
  uid?: string;
  /** Animation frames */
  blink?: boolean;
  twitch?: 'l' | 'r';
}

export function lookOf(coat: string): CatLook {
  return COATS[coat] ?? COATS.ginger;
}

export function catSvg(lookOrCoat: CatLook | string, opts: CatOptions = {}): string {
  const look = typeof lookOrCoat === 'string' ? lookOf(lookOrCoat) : lookOrCoat;
  const mood = opts.mood ?? 'neutral';
  const uid = (opts.uid ?? `${look.fur.slice(1)}${mood}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const clip = `head-${uid}`;
  const head = HEADS[look.head];
  const ol = ` stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"`;
  const bg = opts.bg ? `<circle cx="50" cy="50" r="50" fill="${opts.bg}"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
    `<defs><clipPath id="${clip}"><path d="${head}"/></clipPath></defs>` +
    bg +
    ears(look, ol, opts.twitch) +
    `<path d="${head}" fill="${look.fur}"/>` +
    pattern(look, clip) +
    `<path d="${head}" fill="none"${ol}/>` +
    whiskers(look) +
    cheeks(mood, look) +
    eyes(mood, look, !!opts.blink, uid) +
    mouth(mood, look) +
    accessory(look) +
    moodFx(mood) +
    `</svg>`
  );
}
