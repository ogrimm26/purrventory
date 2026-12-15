/**
 * Purrventory cat faces — original artwork, generated as SVG strings.
 *
 * Single source of truth: the app renders these via react-native-svg's SvgXml,
 * and scripts/render-icons.ts uses the same function to produce the app icon,
 * splash and preview sheet. No imports so it runs under plain Node too.
 *
 * viewBox is 0 0 100 100. Face centre is (50, 60).
 */

export type Mood = 'neutral' | 'happy' | 'smug' | 'shocked' | 'sad' | 'sleepy';
export type Pattern = 'plain' | 'tabby' | 'tuxedo' | 'calico' | 'siamese';

export interface CatLook {
  fur: string; // base head colour
  pattern: Pattern;
  accent?: string; // stripe / patch / point colour
  accent2?: string; // second patch colour (calico)
  dark?: boolean; // light features on dark fur
}

export const INK = '#3D2C2E';
const PINK = '#F7A8B8';
const BLUSH = '#FF8FA3';
const TEAR = '#7EC8E3';

/** Preset coats. Keys are stable ids stored in the database. */
export const COATS: Record<string, CatLook & { label: string }> = {
  ginger: { label: 'Ginger tabby', fur: '#F6A55B', pattern: 'tabby', accent: '#D97B2B' },
  grey: { label: 'Grey tabby', fur: '#B7B7C4', pattern: 'tabby', accent: '#83839A' },
  tuxedo: { label: 'Tuxedo', fur: '#3B3440', pattern: 'tuxedo', accent: '#FFFFFF', dark: true },
  calico: { label: 'Calico', fur: '#FFF7EC', pattern: 'calico', accent: '#F39A4C', accent2: '#4A3F46' },
  siamese: { label: 'Siamese', fur: '#F7E7CF', pattern: 'siamese', accent: '#7A5747' },
  midnight: { label: 'Midnight', fur: '#2F2A35', pattern: 'plain', dark: true },
  cream: { label: 'Cream', fur: '#FBE3C2', pattern: 'plain' },
  lilac: { label: 'Lilac', fur: '#D9C7E8', pattern: 'plain' },
};

export const MOODS: Mood[] = ['neutral', 'happy', 'smug', 'shocked', 'sad', 'sleepy'];

const HEAD = 'M50 30 C74 30 88 42 88 60 C88 79 72 90 50 90 C28 90 12 79 12 60 C12 42 26 30 50 30 Z';
const EAR_L = 'M17 47 L21 13 L43 33 Z';
const EAR_R = 'M83 47 L79 13 L57 33 Z';
const EAR_L_IN = 'M23 39 L25 21 L36 32 Z';
const EAR_R_IN = 'M77 39 L75 21 L64 32 Z';

function earColors(look: CatLook): [string, string] {
  switch (look.pattern) {
    case 'calico':
      return [look.accent ?? look.fur, look.accent2 ?? look.fur];
    case 'siamese':
      return [look.accent ?? look.fur, look.accent ?? look.fur];
    default:
      return [look.fur, look.fur];
  }
}

function patternLayer(look: CatLook, clip: string): string {
  const a = look.accent ?? INK;
  const g = (inner: string) => `<g clip-path="url(#${clip})">${inner}</g>`;
  switch (look.pattern) {
    case 'tabby':
      return g(
        `<g stroke="${a}" stroke-width="3.2" stroke-linecap="round" fill="none">` +
          '<path d="M50 31 V41"/><path d="M42 32 L44.5 40"/><path d="M58 32 L55.5 40"/>' +
          '<path d="M11 56 H21"/><path d="M12 63 H19"/><path d="M89 56 H79"/><path d="M88 63 H81"/>' +
          '</g>',
      );
    case 'tuxedo':
      return g(
        `<path fill="${a}" d="M50 47 C45 57 31 63 32 77 C34 93 66 93 68 77 C69 63 55 57 50 47 Z"/>`,
      );
    case 'calico':
      return g(
        `<ellipse cx="27" cy="41" rx="23" ry="17" fill="${look.accent}"/>` +
          `<ellipse cx="76" cy="44" rx="18" ry="15" fill="${look.accent2}"/>` +
          `<ellipse cx="80" cy="82" rx="10" ry="7" fill="${look.accent}"/>`,
      );
    case 'siamese':
      return g(`<ellipse cx="50" cy="72" rx="19" ry="15" fill="${a}" opacity="0.9"/>`);
    default:
      return '';
  }
}

function eyes(mood: Mood, look: CatLook): string {
  const dark = !!look.dark || look.pattern === 'siamese';
  const line = dark ? '#FFF3D6' : INK;
  const iris = dark ? '#FFD166' : INK;
  const stroke = (d: string, w = 3) =>
    `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const roundEye = (cx: number, lookX = 0) =>
    dark
      ? `<ellipse cx="${cx}" cy="58" rx="5.5" ry="6.5" fill="${iris}"/>` +
        `<ellipse cx="${cx + lookX}" cy="58" rx="1.8" ry="5" fill="${INK}"/>` +
        `<circle cx="${cx + lookX - 1.6}" cy="55.5" r="1.3" fill="#fff"/>`
      : `<ellipse cx="${cx + lookX}" cy="58" rx="5" ry="6" fill="${iris}"/>` +
        `<circle cx="${cx + lookX - 1.6}" cy="55.6" r="1.9" fill="#fff"/>`;

  switch (mood) {
    case 'happy':
      return stroke('M30 60 Q36 52 42 60') + stroke('M58 60 Q64 52 70 60');
    case 'sleepy':
      return stroke('M30 58 Q36 63 42 58') + stroke('M58 58 Q64 63 70 58');
    case 'smug': {
      // half-lidded side-eye
      const lid = (x: number) =>
        `<path d="M${x - 6} 57 H${x + 6} Q${x + 6} 65 ${x} 65 Q${x - 6} 65 ${x - 6} 57 Z" fill="${iris}"/>` +
        `<circle cx="${x + 3}" cy="60.5" r="1.4" fill="#fff"/>` +
        stroke(`M${x - 7} 57 H${x + 7}`, 2.6);
      return lid(36) + lid(64);
    }
    case 'shocked': {
      const big = (x: number) =>
        `<circle cx="${x}" cy="57" r="7.5" fill="#fff" stroke="${INK}" stroke-width="2"/>` +
        `<circle cx="${x}" cy="57" r="2.6" fill="${INK}"/>`;
      return big(35) + big(65);
    }
    case 'sad':
      return (
        roundEye(36, 0) +
        roundEye(64, 0) +
        stroke('M29 49 L39 46.5', 2.4) +
        stroke('M71 49 L61 46.5', 2.4) +
        `<path d="M33 66 Q30 71 33 73 Q36 71 33 66 Z" fill="${TEAR}"/>`
      );
    default:
      return roundEye(36) + roundEye(64);
  }
}

function mouth(mood: Mood, look: CatLook): string {
  // Tuxedo's mouth sits on a white muzzle, so it keeps dark lines.
  const dark = (!!look.dark && look.pattern !== 'tuxedo') || look.pattern === 'siamese';
  const line = dark ? '#FFF3D6' : INK;
  const nose = `<path d="M46.5 65.5 H53.5 L50 69.5 Z" fill="${PINK}" stroke="${PINK}" stroke-width="1.5" stroke-linejoin="round"/>`;
  const s = (d: string) =>
    `<path d="${d}" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  switch (mood) {
    case 'shocked':
      return nose + `<ellipse cx="50" cy="77" rx="4" ry="5" fill="${INK}" stroke="${line}" stroke-width="1.4"/><ellipse cx="50" cy="79.5" rx="2.6" ry="2" fill="${BLUSH}"/>`;
    case 'sad':
      return nose + s('M44 77 Q50 72.5 56 77');
    case 'smug':
      return nose + s('M44 72 Q47 75 50 71.5 Q53 74 57 70.5');
    default:
      return nose + s('M44 71.5 Q47 75 50 71.5 Q53 75 56 71.5');
  }
}

function extras(mood: Mood, look: CatLook): string {
  const dark = !!look.dark;
  const blush =
    mood === 'sad' || mood === 'shocked'
      ? ''
      : `<ellipse cx="25" cy="69" rx="5.5" ry="3.2" fill="${BLUSH}" opacity="${dark ? 0.6 : 0.45}"/>` +
        `<ellipse cx="75" cy="69" rx="5.5" ry="3.2" fill="${BLUSH}" opacity="${dark ? 0.6 : 0.45}"/>`;
  let fx = '';
  if (mood === 'shocked') {
    fx += `<path d="M90 30 Q86 37 90 40 Q94 37 90 30 Z" fill="${TEAR}" stroke="${INK}" stroke-width="1.2"/>`;
    fx += `<g stroke="${INK}" stroke-width="2" stroke-linecap="round"><path d="M8 24 L13 29"/><path d="M5 33 L11 34"/></g>`;
  }
  if (mood === 'sleepy') {
    fx += `<g fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">` +
      '<path d="M78 8 H86 L78 16 H86"/><path d="M89 20 H94 L89 25 H94"/></g>';
  }
  if (mood === 'happy') {
    fx += `<path d="M88 24 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z" fill="#FFD166" stroke="${INK}" stroke-width="1"/>`;
  }
  return blush + fx;
}

function whiskers(look: CatLook): string {
  const c = look.dark ? '#B9AFC2' : INK;
  return (
    `<g stroke="${c}" stroke-width="1.5" stroke-linecap="round" opacity="0.75">` +
    '<path d="M22 66 L5 62"/><path d="M22 70 L4 71"/><path d="M78 66 L95 62"/><path d="M78 70 L96 71"/>' +
    '</g>'
  );
}

export interface CatOptions {
  mood?: Mood;
  /** Background circle colour; omit for transparent. */
  bg?: string;
  /** Unique suffix for clip-path ids when many cats share a DOM (web). */
  uid?: string;
  /** Draw outline strokes (sticker look). */
  outline?: boolean;
}

export function catSvg(lookOrCoat: CatLook | string, opts: CatOptions = {}): string {
  const look = typeof lookOrCoat === 'string' ? COATS[lookOrCoat] ?? COATS.ginger : lookOrCoat;
  const mood = opts.mood ?? 'neutral';
  const uid = opts.uid ?? `${look.pattern}${look.fur.slice(1)}${mood}`;
  const clip = `head-${uid}`;
  const ol = opts.outline === false ? '' : ` stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"`;
  const [earL, earR] = earColors(look);
  const bg = opts.bg ? `<circle cx="50" cy="50" r="50" fill="${opts.bg}"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
    `<defs><clipPath id="${clip}"><path d="${HEAD}"/></clipPath></defs>` +
    bg +
    `<path d="${EAR_L}" fill="${earL}"${ol}/>` +
    `<path d="${EAR_R}" fill="${earR}"${ol}/>` +
    `<path d="${EAR_L_IN}" fill="${PINK}"/>` +
    `<path d="${EAR_R_IN}" fill="${PINK}"/>` +
    `<path d="${HEAD}" fill="${look.fur}"/>` +
    patternLayer(look, clip) +
    `<path d="${HEAD}" fill="none"${ol || ` stroke="none"`}/>` +
    whiskers(look) +
    extras(mood, look) +
    eyes(mood, look) +
    mouth(mood, look) +
    `</svg>`
  );
}
