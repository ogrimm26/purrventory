import type { Freshness } from '@/domain/expiry';

export type Scheme = 'light' | 'dark';

const LIGHT = {
  bg: '#FFF8EE',
  card: '#FFFFFF',
  raised: '#FFFDF8',
  ink: '#3D2C2E',
  inkSoft: '#6B5759', // 5.1:1 on peach (was #7A6669, 4.0:1)
  line: '#E2CDB6', // strokes only (was #F0E2D2, 1.21:1 on bg)
  track: '#F0E2D2', // fills behind segmented controls (line as a fill dropped their text to 3.5:1)
  peach: '#FFD8C2',
  peachDeep: '#F6A55B',
  onAccent: '#3D2C2E',
  mint: '#CDEBDD',
  lavender: '#E4D7F0',
  butter: '#FFF0B8',
  rose: '#FFD3DA',
  danger: '#C23A4C', // 5:1 on bg (was 4:1)
  ok: '#2E6B52',
  shadow: '#3D2C2E',
  placeholder: '#7A6A67', // 4.9:1 on bg (was 3.8:1)
  catLine: '#3B2A2C',
  tabBar: '#FFFFFF',
  heroLine: '#F6A55B', // the Home card: warm accent, not the loudest ink line on the screen
  focus: '#C26A1E', // 3.7:1 on bg (the accent was 1.9:1)
  link: '#A8560F', // 5:1 on a card (the accent was 2:1)
  buttonEdge: '#3D2C2E',
  // the outlines and hard edges of tinted tiles: a deeper shade of each tint
  edgeLavender: '#C9B5DE',
  edgeRose: '#F2A9B5',
  edgeToday: '#EFA57C',
  edgeButter: '#E9D27E',
  edgeMint: '#A3D3BE',
};

const DARK: typeof LIGHT = {
  bg: '#1D1820',
  card: '#29222E',
  raised: '#30283A',
  ink: '#F6EADB',
  inkSoft: '#BBAAB2',
  line: '#4A4054',
  track: '#342C38',
  peach: '#4A2F3A', // was #4B3330 (read brown)
  peachDeep: '#F6A55B',
  onAccent: '#2A1E1A',
  mint: '#24403A',
  lavender: '#3A3152',
  butter: '#4D4220',
  rose: '#4E2834',
  danger: '#FF7D8B',
  ok: '#8FD9B6',
  shadow: '#000000',
  placeholder: '#9A8CA0', // 4.9:1 (was 3.3:1)
  catLine: '#F3E6D3',
  tabBar: '#211B26',
  heroLine: '#6B4A44',
  focus: '#F6A55B',
  link: '#F6A55B',
  buttonEdge: '#A08C82', // cream (the ink) glared round every button
  edgeLavender: '#4A4054', // the dark tints are quiet: they keep the plain line
  edgeRose: '#4A4054',
  edgeToday: '#4A4054',
  edgeButter: '#4A4054',
  edgeMint: '#4A4054',
};

export const PALETTES = { light: LIGHT, dark: DARK };

/**
 * The live palette. ThemeProvider copies the active palette into this object
 * before its children render, and every component that reads it calls
 * useTheme() so it re-renders when the scheme changes.
 */
export const C: typeof LIGHT = { ...LIGHT };

export const F = {
  regular: 'Fredoka_400Regular',
  medium: 'Fredoka_500Medium',
  bold: 'Fredoka_600SemiBold',
};

export const R = { sm: 10, md: 16, lg: 24, pill: 999 };

/** How far a sticker's hard edge shows below it, pt; leave this much room under anything that has one. */
export const EDGE = 3;
export const sticker = (color: string) => `0px ${EDGE}px 0px ${color}`;

/** Height of the tab bar, without the phone's bottom inset. */
export const TAB_BAR = 68;

const FRESH = {
  light: {
    fresh: { bg: '#CDEBDD', fg: '#2E6B52' },
    soon: { bg: '#FFF0B8', fg: '#7A5D00' }, // 5.4:1 (was 4.4:1)
    today: { bg: '#FFC9A8', fg: '#9A3B00' },
    expired: { bg: '#FFD3DA', fg: '#A12F44' },
    unknown: { bg: '#EFE9E4', fg: '#665457' }, // 5.9:1 (was 4.4:1)
  },
  dark: {
    fresh: { bg: '#24403A', fg: '#9BE3C1' },
    soon: { bg: '#4A3F22', fg: '#FFD978' },
    today: { bg: '#5A3420', fg: '#FFB27F' },
    expired: { bg: '#4E2834', fg: '#FF9CAD' },
    unknown: { bg: '#342C38', fg: '#BBAAB2' },
  },
} satisfies Record<Scheme, Record<Freshness, { bg: string; fg: string }>>;

export const FRESH_LABEL: Record<Freshness, string> = {
  fresh: 'Fresh',
  soon: 'Use soon',
  today: 'Today!',
  expired: 'Expired',
  unknown: 'No date',
};

let scheme: Scheme = 'light';
export const currentScheme = () => scheme;
export const freshStyle = (f: Freshness) => FRESH[scheme][f];

export function applyScheme(s: Scheme) {
  scheme = s;
  Object.assign(C, PALETTES[s]);
}

/**
 * On the web, a copy of the Day/Night choice that can be read before the database opens, so the first screen comes up
 * in the right colours (public/index.html reads it too).
 */
const FIRST = 'purr-theme';
export function rememberTheme(pref: string) {
  try {
    globalThis.localStorage?.setItem(FIRST, pref);
  } catch {
    // storage refused: the first moment is in the phone's own colours
  }
}
let pref: string | null = null;
if (typeof document !== 'undefined') {
  try {
    pref = globalThis.localStorage?.getItem(FIRST) ?? null;
  } catch {
    // as above
  }
  const night = pref === 'dark' || (pref !== 'light' && !!globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);
  applyScheme(night ? 'dark' : 'light');
}
/** The remembered choice: Settings starts from it until the database has answered. */
export const FIRST_THEME = pref === 'dark' || pref === 'light' ? pref : 'system';
