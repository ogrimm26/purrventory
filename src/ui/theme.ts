import type { Freshness } from '@/domain/expiry';

export type Scheme = 'light' | 'dark';

const LIGHT = {
  bg: '#FFF8EE',
  card: '#FFFFFF',
  raised: '#FFFDF8',
  ink: '#3D2C2E',
  inkSoft: '#634F52', // at least 5:1 on every tint below
  line: '#EBCBA4', // strokes only: honey (was beige, which read as grey next to the colours)
  track: '#F7E6CF', // fills behind segmented controls (line as a fill dropped their text to 3.5:1)
  peach: '#FFD2B0',
  peachDeep: '#FF9F45',
  onAccent: '#3D2C2E',
  mint: '#B9EFD5',
  lavender: '#DCCDFF',
  butter: '#FFE895',
  rose: '#FFC6D2',
  sky: '#C3E9FB',
  danger: '#C23A4C', // 5:1 on bg (was 4:1)
  ok: '#1F7A55',
  shadow: '#3D2C2E',
  placeholder: '#7A6A67', // 4.9:1 on bg (was 3.8:1)
  catLine: '#3B2A2C',
  tabBar: '#FFFFFF',
  heroLine: '#E98A3C', // the Home card: warm accent, not the loudest ink line on the screen
  focus: '#C26A1E', // 3.7:1 on bg (the accent was 1.9:1)
  link: '#A8560F', // 5:1 on a card (the accent was 2:1)
  buttonEdge: '#3D2C2E',
  chosen: '#3D2C2E', // the outline of the chip, coat or option that is on
  // the outlines and hard edges of tinted tiles: a deeper shade of each tint
  edgeLavender: '#A98CEB',
  edgeRose: '#F088A0',
  edgeToday: '#F2904F',
  edgeButter: '#EBBF3A',
  edgeMint: '#5FC79B',
  edgeSky: '#6DBFE4',
  // light on things: the shine along the top of a button or tile, and the glint on it
  gloss: 'rgba(255,255,255,0.65)',
  glint: 'rgba(255,255,255,0.8)',
};

/** Night: a kitchen with one lamp on. Deep violet-blue all round, and every colour glows out of it. */
const DARK: typeof LIGHT = {
  bg: '#1A1530',
  card: '#282047',
  raised: '#322856',
  ink: '#FFF1DC',
  inkSoft: '#D3C6E4', // at least 4.8:1 on every tint below
  line: '#4E4184',
  track: '#362C5E',
  peach: '#7D4030',
  peachDeep: '#FFA64D',
  onAccent: '#2A1E1A',
  mint: '#1C5A50',
  lavender: '#4B3A94',
  butter: '#6F4B0E',
  rose: '#74294E',
  sky: '#1F5079',
  danger: '#FF8A98',
  ok: '#6FE3B0',
  shadow: '#000000',
  placeholder: '#A596C2', // 5.6:1 on a card
  catLine: '#F3E6D3',
  tabBar: '#211A3C',
  heroLine: '#7A5BC9',
  focus: '#FFA64D',
  link: '#FFB566',
  chosen: '#FFC27A', // lamplight: the cream ink all round a chip shouted
  buttonEdge: '#B8652A', // a deeper orange: cream (the ink) glared round every button, and grey went dull
  edgeLavender: '#7A62D6',
  edgeRose: '#B8487A',
  edgeToday: '#C06A34',
  edgeButter: '#C78F2B',
  edgeMint: '#2F9A83',
  edgeSky: '#3B85BD',
  gloss: 'rgba(255,255,255,0.14)',
  glint: 'rgba(255,255,255,0.4)',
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
export const EDGE = 4;
/** The hard edge below, and a thin shine inside the top: what makes a card a sticker. */
export const sticker = (color: string) => `0px ${EDGE}px 0px ${color}, inset 0px 2px 0px ${C.gloss}`;

/** Height of the tab bar, without the phone's bottom inset. */
export const TAB_BAR = 68;

/**
 * `bg` and `fg`: the pill. `card`, `edge`: the row it is on. `plate`: under the food, a lit plate at night too, so the
 * food keeps its own colours and dark lines. `ring`: how long is left, round the plate.
 */
interface FreshLook {
  bg: string;
  fg: string;
  card: string;
  edge: string;
  plate: string;
  ring: string;
}
const FRESH: Record<Scheme, Record<Freshness, FreshLook>> = {
  light: {
    fresh: { bg: '#BDF0D8', fg: '#1C6547', card: '#F6FDF9', edge: '#97DDBC', plate: '#CDF5E2', ring: '#2FBF83' },
    soon: { bg: '#FFE58A', fg: '#6B4E00', card: '#FFFBE9', edge: '#F0CE62', plate: '#FFEDB0', ring: '#F2AE00' },
    today: { bg: '#FFBE93', fg: '#852F00', card: '#FFF3E8', edge: '#F7A56C', plate: '#FFD3B3', ring: '#F56E1E' },
    expired: { bg: '#FFC4D1', fg: '#96203D', card: '#FFF0F3', edge: '#F299AE', plate: '#F7D3DC', ring: '#E8577D' },
    unknown: { bg: '#ECE5F5', fg: '#5C4F6B', card: '#FFFFFF', edge: '#E3D3EC', plate: '#F1EAFA', ring: '#C9B8DC' },
  },
  dark: {
    fresh: { bg: '#185448', fg: '#92F5CB', card: '#212C4A', edge: '#2C7468', plate: '#8ED8BB', ring: '#3DDCA0' },
    soon: { bg: '#6E4B0C', fg: '#FFE08A', card: '#352842', edge: '#A3752A', plate: '#F2D37E', ring: '#FFC93D' },
    today: { bg: '#743A1B', fg: '#FFC198', card: '#3B2540', edge: '#A3592F', plate: '#F4AE82', ring: '#FF8B42' },
    expired: { bg: '#6E2447', fg: '#FFB0C4', card: '#371D44', edge: '#9A3A68', plate: '#C98AA6', ring: '#FF6F96' },
    unknown: { bg: '#3B3068', fg: '#CFC0E6', card: '#282047', edge: '#4E4184', plate: '#B7A8DC', ring: '#6B5BA6' },
  },
};

export const FRESH_LABEL: Record<Freshness, string> = {
  fresh: 'Fresh',
  soon: 'Use soon',
  today: 'Today!',
  expired: 'Expired',
  unknown: 'No date',
};

/**
 * Each tab is a room of its own: `top` is its wall behind the title, `trim` and `edge` the edging that hangs from it,
 * `motif` its wallpaper (hardly there: words stand on it), `mark` the swash under its headings.
 */
export type Room = 'home' | 'shopping' | 'places' | 'cats';
interface RoomLook {
  top: string;
  trim: string;
  edge: string;
  motif: string;
  mark: string;
}
const ROOMS: Record<Scheme, Record<Room, RoomLook>> = {
  light: {
    home: { top: '#FFC278', trim: '#FFE9C7', edge: '#EFA24A', motif: '#FFEDD3', mark: '#FFD894' },
    shopping: { top: '#FFAFC2', trim: '#FFE6EC', edge: '#EE7F9B', motif: '#FFE9E6', mark: '#FFC6D2' },
    places: { top: '#8FDDD0', trim: '#DDF6EF', edge: '#4FB9A8', motif: '#EAF3E4', mark: '#B5EADF' },
    cats: { top: '#C9B3FA', trim: '#EDE4FF', edge: '#9A7DE3', motif: '#F5EBF3', mark: '#DCCDFF' },
  },
  dark: {
    home: { top: '#8A3D28', trim: '#DB783C', edge: '#5C261C', motif: '#251D3D', mark: '#8A4A22' },
    shopping: { top: '#7A2850', trim: '#A63E6C', edge: '#4B1937', motif: '#271A3C', mark: '#7A2C55' },
    places: { top: '#17605F', trim: '#268A80', edge: '#0E3C42', motif: '#1B2140', mark: '#1D6663' },
    cats: { top: '#4C38A0', trim: '#6E57CC', edge: '#2F2268', motif: '#231C44', mark: '#5340A8' },
  },
};

const PLACE_TINTS = {
  fridge: ['sky', 'edgeSky'],
  freezer: ['lavender', 'edgeLavender'],
  shelf: ['butter', 'edgeButter'],
  store: ['peach', 'edgeToday'],
  counter: ['mint', 'edgeMint'],
} as const;
/** A colour for every kind of storage, on its card, its chip and its disc: the face and its edge. */
export const placeTint = (kind: keyof typeof PLACE_TINTS): [string, string] => [C[PLACE_TINTS[kind][0]], C[PLACE_TINTS[kind][1]]];

let scheme: Scheme = 'light';
export const currentScheme = () => scheme;
export const freshStyle = (f: Freshness) => FRESH[scheme][f];
export const roomStyle = (r: Room) => ROOMS[scheme][r];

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
