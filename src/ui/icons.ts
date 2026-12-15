/**
 * Hand-drawn "riso" icons: colour fill printed slightly off-register under a
 * round ink line, matching the cats. Food icons get tiny kawaii faces.
 * Pure strings (no React) so scripts can render them too. viewBox 0 0 48 48.
 */

export type IconName =
  | 'dairy' | 'produce' | 'grains' | 'spices' | 'sauces' | 'snacks' | 'bakery' | 'meat'
  | 'frozen' | 'drinks' | 'prep' | 'other'
  | 'fridge' | 'freezer' | 'shelf' | 'counter'
  | 'home' | 'search' | 'places' | 'cats' | 'paw' | 'gear' | 'pin' | 'clock' | 'sparkle' | 'trash' | 'move' | 'edit' | 'open' | 'cart';

const FACE_INK = '#3B2A2C';
const BLUSH = '#FF8FA3';
const OFF = 'translate(1.4 1.2)';

function make(line: string) {
  const shape = (d: string, fill: string) =>
    `<path d="${d}" fill="${fill}" transform="${OFF}"/><path d="${d}" fill="none" stroke="${line}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>`;
  const fillOnly = (d: string, fill: string) => `<path d="${d}" fill="${fill}" transform="${OFF}"/>`;
  // Inner details sit on light fills, so they default to dark ink in both themes;
  // lines drawn over the background pass `line` explicitly.
  const st = (d: string, colour = FACE_INK, w = 2.2) =>
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const face = (cx: number, cy: number, s = 1) =>
    dot(cx - 3.6 * s, cy, 1.35 * s, FACE_INK) +
    dot(cx + 3.6 * s, cy, 1.35 * s, FACE_INK) +
    `<path d="M${cx - 2 * s} ${cy + 2.2 * s}q${s} ${1.3 * s} ${2 * s} 0q${s} ${1.3 * s} ${2 * s} 0" fill="none" stroke="${FACE_INK}" stroke-width="${1.3 * s}" stroke-linecap="round"/>` +
    `<ellipse cx="${cx - 6.4 * s}" cy="${cy + 2 * s}" rx="${1.7 * s}" ry="${1.1 * s}" fill="${BLUSH}" opacity="0.8"/>` +
    `<ellipse cx="${cx + 6.4 * s}" cy="${cy + 2 * s}" rx="${1.7 * s}" ry="${1.1 * s}" fill="${BLUSH}" opacity="0.8"/>`;
  return { shape, fillOnly, st, dot, face };
}

const BODIES: Record<IconName, (k: ReturnType<typeof make>, line: string) => string> = {
  dairy: ({ shape, fillOnly, st, face }) =>
    shape('M13 42V19l5-10h12l5 10v23z', '#FFFFFF') +
    fillOnly('M13 26h22v10H13z', '#9CCFEA') +
    shape('M20 9V5h8v4', '#9CCFEA') +
    st('M13 19h22M18 9l4 10') +
    face(24, 30.5, 0.9),
  produce: ({ shape, face }) =>
    shape('M24 15c9 0 15 6 15 14s-6 13-15 13S9 37 9 29s6-14 15-14z', '#F26B5B') +
    shape('M24 17l-7-4 6 0 1-6 1 6 6 0z', '#7CC47F') +
    face(24, 29),
  grains: ({ shape, st, dot, face }) =>
    shape('M12 42c-2-9 1-18 6-24l-2-7h16l-2 7c5 6 8 15 6 24z', '#F1DDB0') +
    st('M17 18h14', '#E8566F', 3) +
    dot(17, 38, 1, '#C9A46A') + dot(31, 37, 1, '#C9A46A') + dot(29, 24, 1, '#C9A46A') +
    face(24, 30),
  spices: ({ shape, st, face }) =>
    shape('M8 33c7-1 15-3 22-11 3-4 9-3 8 2-1 9-14 17-27 14-4-1-6-3-3-5z', '#E84A3C') +
    st('M34 21c0-4 2-7 6-8', '#4FA35A', 3.2) +
    face(23, 31, 0.85),
  sauces: ({ shape, fillOnly, face }) =>
    shape('M13 15h22c2 0 3 2 3 4v19c0 3-2 5-5 5H15c-3 0-5-2-5-5V19c0-2 1-4 3-4z', '#F4B860') +
    shape('M15 8h18v7H15z', '#E8566F') +
    fillOnly('M12 23h24v11H12z', '#FFF6E6') +
    face(24, 28.5, 0.9),
  snacks: ({ shape, dot, face }) =>
    shape('M24 9c9 0 16 7 16 15l-1 3c-2-1-5 0-5 3-3-1-6 1-5 4 0 2 1 4 3 5-2 1-5 2-8 2-9 0-16-7-16-16S15 9 24 9z', '#E9B26A') +
    dot(17, 16, 1.7, '#7A4B33') + dot(30, 14.5, 1.7, '#7A4B33') + dot(13.5, 29, 1.7, '#7A4B33') + dot(33, 22, 1.4, '#7A4B33') +
    face(22, 25, 0.9),
  bakery: ({ shape, face }) =>
    shape('M9 25c0-9 7-13 15-13s15 4 15 13c0 2-1 3-3 3v12c0 2-1 3-3 3H15c-2 0-3-1-3-3V28c-2 0-3-1-3-3z', '#EFC07A') +
    face(24, 32),
  meat: ({ shape, face }) =>
    shape('M10 26c-1-7 5-13 12-12 4-5 13-3 15 3 5 3 4 11 0 14-2 6-11 8-16 5-7 2-13-3-11-10z', '#FFFFFF') +
    shape('M24 17a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0-17z', '#FFC83D') +
    face(24, 25.5, 0.75),
  frozen: ({ shape, st, face }) =>
    shape('M15 12h18c2 0 3 1 3 3v18c0 2-1 3-3 3H15c-2 0-3-1-3-3V15c0-2 1-3 3-3z', '#BFE6F5') +
    st('M17 17h5', '#FFFFFF', 2.4) +
    face(24, 26),
  drinks: ({ shape, st, face }, line) =>
    st('M30 4l-3 14', '#E8566F', 3) +
    shape('M13 15h22l-3 27H16z', '#FFB7C5') +
    st('M12 15h24', line) +
    face(24, 27.5, 0.9),
  prep: ({ shape, st, face }, line) =>
    st('M18 9c-2-2 2-4 0-6M30 9c-2-2 2-4 0-6', line, 1.8) +
    shape('M9 22h30l-2 15c0 3-3 5-6 5H17c-3 0-6-2-6-5z', '#9BB7D4') +
    shape('M12 22c0-5 5-8 12-8s12 3 12 8z', '#C8D9EA') +
    st('M9 25H5M39 25h4', line) +
    face(24, 31),
  other: ({ shape }) => pawBody(shape, '#FFB7C5'),
  paw: ({ shape }) => pawBody(shape, '#FFB7C5'),

  fridge: ({ shape, st, fillOnly }) =>
    shape('M14 5h20c2 0 3 1 3 3v34c0 2-1 3-3 3H14c-2 0-3-1-3-3V8c0-2 1-3 3-3z', '#CDEBDD') +
    st('M11 18h26M16 10v4M16 23v6') +
    fillOnly('M29 31c-3-2-3-5-1-5 1 0 1 1 1 1s0-1 1-1c2 0 2 3-1 5z', '#FF8FA3'),
  freezer: ({ shape, st }) =>
    shape('M24 6a18 18 0 1 1 0 36a18 18 0 1 1 0-36z', '#BFE6F5') +
    st('M24 13v22M14.5 18.5l19 11M14.5 29.5l19-11M21 15l3 3 3-3M21 33l3-3 3 3'),
  shelf: ({ shape, st }, line) =>
    shape('M10 11h7v11h-7z', '#F4B860') +
    shape('M20 8h8v14h-8z', '#E8566F') +
    shape('M31 13h7v9h-7z', '#9CCFEA') +
    shape('M12 31h10v10H12z', '#F1DDB0') +
    shape('M27 29h9v12h-9z', '#CDEBDD') +
    st('M5 22h38M5 41h38', line, 3),
  counter: ({ shape, st }, line) =>
    shape('M17 14a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', '#F6A55B') +
    shape('M29 13a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', '#9ED27E') +
    shape('M10 22h28c0 7-6 11-14 11s-14-4-14-11z', '#E4D7F0') +
    st('M5 38h38', line, 3),

  home: ({ shape, st }) =>
    shape('M13 19l-2-10 8 6h10l8-6-2 10 3 3v19H10V22z', '#FFD8C2') +
    st('M20 41v-7a4 4 0 0 1 8 0v7') +
    `<circle cx="19.5" cy="25" r="1.4" fill="${FACE_INK}"/><circle cx="28.5" cy="25" r="1.4" fill="${FACE_INK}"/>`,
  search: ({ shape, st, face }, line) =>
    st('M31 30l9 9', line, 4) +
    shape('M12 13l-1-8 6 4h8l6-4-1 8c2 2 3 5 3 8 0 7-6 12-13 12S7 28 7 21c0-3 2-6 5-8z', '#E4D7F0') +
    face(20, 21, 0.85),
  places: ({ shape, dot }) =>
    shape('M13 25c0-7 4-11 11-11s11 4 11 11', '#B9BBCB') +
    shape('M15 19l-1-7 6 4M33 19l1-7-6 4', '#B9BBCB') +
    dot(20, 21, 1.4, FACE_INK) + dot(28, 21, 1.4, FACE_INK) +
    shape('M8 25h32v17H8z', '#EFC07A') +
    shape('M8 25l-4-6h12zM40 25l4-6H32z', '#E2AC63'),
  cats: ({ shape }) => pawBody(shape, '#FFB7C5'),
  gear: ({ shape }) =>
    shape('M21 5h6l1 5 4 2 4-3 4 4-3 4 2 4 5 1v6l-5 1-2 4 3 4-4 4-4-3-4 2-1 5h-6l-1-5-4-2-4 3-4-4 3-4-2-4-5-1v-6l5-1 2-4-3-4 4-4 4 3 4-2z', '#E4D7F0') +
    shape('M24 18a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', '#FFD8C2'),
  pin: ({ shape }) => shape('M24 43c-7-9-13-15-13-23a13 13 0 0 1 26 0c0 8-6 14-13 23z', '#FF8FA3') + shape('M24 15a5 5 0 1 1 0 10a5 5 0 1 1 0-10z', '#FFFFFF'),
  clock: ({ shape, st }) => shape('M24 6a18 18 0 1 1 0 36a18 18 0 1 1 0-36z', '#FFF0B8') + st('M24 13v11l7 5'),
  sparkle: ({ shape }) => shape('M24 4q3 17 20 20-17 3-20 20-3-17-20-20 17-3 20-20z', '#FFD166'),
  trash: ({ shape, st }, line) => shape('M12 14h24l-2 28H14z', '#FFD3DA') + st('M9 14h30M19 14V9h10v5', line) + st('M20 21v15M28 21v15'),
  move: ({ shape, st }, line) => shape('M8 24h32v17H8z', '#EFC07A') + st('M24 4v14M18 12l6 6 6-6', line, 2.6),
  edit: ({ shape, st }) => shape('M10 38l3-10 20-20 7 7-20 20z', '#FFD166') + st('M28 13l7 7M10 38l10-3'),
  open: ({ shape, st }, line) => shape('M13 18h22v24H13z', '#F4B860') + shape('M10 8h22l4 8H14z', '#E8566F') + st('M38 6l3-3', line),
  cart: ({ shape, dot }, line) => shape('M6 8h6l4 22h22l4-15H14', '#CDEBDD') + dot(19, 38, 3, line) + dot(34, 38, 3, line),
};

function pawBody(shape: (d: string, f: string) => string, fill: string) {
  return (
    shape('M24 23c6 0 11 6 11 11 0 4-4 7-11 7s-11-3-11-7c0-5 5-11 11-11z', fill) +
    shape('M11 17a4 5 0 1 1 0 10a4 5 0 1 1 0-10z', fill) +
    shape('M18 7a4 5 0 1 1 0 10a4 5 0 1 1 0-10z', fill) +
    shape('M30 7a4 5 0 1 1 0 10a4 5 0 1 1 0-10z', fill) +
    shape('M37 17a4 5 0 1 1 0 10a4 5 0 1 1 0-10z', fill)
  );
}

export function iconSvg(name: IconName, line: string, muted = false): string {
  const body = BODIES[name](make(line), line);
  const g = muted ? `<g opacity="0.45">${body}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${g}</svg>`;
}

export const ICON_NAMES = Object.keys(BODIES) as IconName[];

/** The add button: a cat head with a plus nose. viewBox 0 0 64 64. */
export function fabSvg(fill: string, line: string): string {
  const o = 'translate(1.6 1.6)';
  const head = 'M10 30l-2-20 14 9c3-1 7-2 10-2s7 1 10 2l14-9-2 20c2 4 3 8 3 12 0 12-11 19-25 19S7 54 7 42c0-4 1-8 3-12z';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<path d="${head}" fill="${fill}" transform="${o}"/>` +
    `<path d="${head}" fill="none" stroke="${line}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M14 18l-1-5 6 4M50 18l1-5-6 4" fill="#F59AB0"/>` +
    `<path d="M32 33v16M24 41h16" stroke="${FACE_INK}" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M14 45l-9-2M14 49l-8 2M50 45l9-2M50 49l8 2" stroke="${line}" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>` +
    `</svg>`
  );
}
