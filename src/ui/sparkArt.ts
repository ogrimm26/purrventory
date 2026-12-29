import { FOOD_ICON_BODIES, FOOD_ICON_SIZE } from './foodIcons.generated.ts';
import { iconSvg, type IconName } from './icons.ts';
import { matchFoodIcon } from '../domain/foodMatch.ts';
import { categoryById } from '../domain/categories.ts';

/**
 * The little stickers that fly about when something happens to food: an even ink line, flat colour, one highlight, like
 * the rest of the app. Pure strings, so a browser can use them as pictures and a phone can draw them (react-native-svg).
 */
export type Sprite = 'paw' | 'star' | 'heart' | 'fish' | 'sparkle' | 'crumb' | 'drop' | 'puff' | 'pow' | 'glow';
export interface Food {
  name: string;
  category: string;
}
/** `bites`: how many mouthfuls are gone (0 to 2). The bin comes in layers, so food can fall in between them. */
export type Art = { sprite: Sprite; tint: string } | { food: Food; bites: number } | { bin: 'back' | 'front' | 'lid'; shut?: boolean };

/** Bright on both themes: sparks are a moment of light, not something to read. */
export const TINT = { pink: '#FF8FA3', rose: '#FFB7C5', orange: '#FFA94D', yellow: '#FFD84D', green: '#7EDDA4', sky: '#7CCDF5', violet: '#B99CF0', cream: '#FFF3DC', toast: '#D9964F' };
/** The colours sparks go through as things are ticked one after another: they climb with the sound. */
export const CLIMB = [TINT.pink, TINT.orange, TINT.yellow, TINT.green, TINT.sky, TINT.violet];

const FACE = '#3B2A2C';
const ink = (line: string, w = 3) => `stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const shine = (d: string) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity="0.85"/>`;

const SPRITES: Record<Sprite, (tint: string, line: string) => string> = {
  paw: (c, l) =>
    `<g fill="${c}" ${ink(l)}><path d="M24 22c7 0 13 6.5 13 13 0 5-4.6 7-7 7-2.4 0-3.6-1.2-6-1.2S20.4 42 18 42c-2.4 0-7-2-7-7 0-6.5 6-13 13-13z"/>` +
    `<ellipse cx="8.5" cy="22" rx="4.5" ry="5.6" transform="rotate(-24 8.5 22)"/><ellipse cx="18" cy="11.5" rx="4.8" ry="6.3" transform="rotate(-8 18 11.5)"/>` +
    `<ellipse cx="30" cy="11.5" rx="4.8" ry="6.3" transform="rotate(8 30 11.5)"/><ellipse cx="39.5" cy="22" rx="4.5" ry="5.6" transform="rotate(24 39.5 22)"/></g>` +
    shine('M17.5 33c.6-2.4 2-4.3 3.8-5.3'),
  star: (c, l) =>
    `<path d="M24 5.5c1.3 0 2.3.8 2.9 2.1l4 8.7 9.5 1.2c3 .4 4.1 3.7 2 5.7l-7 6.6 1.8 9.5c.5 3-2.5 5-5.1 3.6L24 38.3l-8.1 4.6c-2.6 1.4-5.6-.6-5.1-3.6l1.8-9.5-7-6.6c-2.1-2-1-5.3 2-5.7l9.5-1.2 4-8.7c.6-1.3 1.6-2.1 2.9-2.1z" fill="${c}" ${ink(l)}/>` +
    shine('M17.5 22.5l2.6-.6 1.7-3.8'),
  heart: (c, l) =>
    `<path d="M24 41.5C15 35 6 28 6 18.5 6 12 10.6 8 15.5 8c3.7 0 6.8 2 8.5 5.4C25.7 10 28.8 8 32.5 8 37.4 8 42 12 42 18.5 42 28 33 35 24 41.5z" fill="${c}" ${ink(l)}/>` + shine('M12.5 18.5c0-2.4 1.3-4 3.4-4.3'),
  fish: (c, l) =>
    `<path d="M32 24c3-4 7-7.5 11-8.5-1.5 5.5-1.5 11.5 0 17-4-1-8-4.5-11-8.5z" fill="${c}" ${ink(l)}/>` +
    `<path d="M4.5 24c3.5-7.5 9.5-11.5 16-11.5S32 17 35 24c-3 7-8 11.5-14.5 11.5S8 31.5 4.5 24z" fill="${c}" ${ink(l)}/>` +
    `<circle cx="13.5" cy="21.5" r="2.3" fill="${FACE}"/><path d="M21.5 18.5c2.3 3.5 2.3 7.5 0 11" fill="none" stroke="${FACE}" stroke-width="2.4" stroke-linecap="round"/>`,
  // four points, long and thin: a glint
  sparkle: (c, l) => `<path d="M24 4c1.6 11.5 6.5 18 20 20-13.5 2-18.4 8.5-20 20-1.6-11.5-6.5-18-20-20C17.5 22 22.4 15.5 24 4z" fill="${c}" ${ink(l, 2.6)}/><path d="M24 17c.6 4 2.6 6.2 7 7-4.4.8-6.4 3-7 7-.6-4-2.6-6.2-7-7 4.4-.8 6.4-3 7-7z" fill="#fff"/>`,
  crumb: (c, l) => `<path d="M14 11c7-4.5 17-3 21 3.5 3.5 6 2.5 14.5-3 19-6 4.6-15.5 4-19.5-1.5C7.5 26 7.5 15.5 14 11z" fill="${c}" ${ink(l, 4)}/><path d="M18 19.5l1 .8M28.5 24.5l1 .8" fill="none" ${ink(l, 3.4)}/>`,
  drop: (c, l) => `<path d="M24 5c6 9.5 12.5 16.5 12.5 24.5S31 43 24 43s-12.5-5.5-12.5-13.5S18 14.5 24 5z" fill="${c}" ${ink(l, 3.4)}/>` + shine('M17.5 30c.3 2.8 1.6 4.6 3.7 5.5'),
  puff: (c, l) => `<path d="M12 36c-5-.5-8-4-7.5-8.3C5 23.5 8.5 21 12 21.3 12.5 14.5 17.5 10 24 10s11.5 4 12.3 10.5c4.2-.2 7.4 3 7.3 7.4C43.5 33 40 36 35.5 36z" fill="${c}" ${ink(l, 2.6)}/>`,
  /** a flash of light with an edge: behind the best moment */
  pow: (c) => `<path d="M24.0 1.5L28.1 10.1L36.2 5.1L35.0 14.5L44.5 14.7L38.4 21.9L46.3 27.2L37.2 30.0L41.0 38.7L31.8 36.2L30.3 45.6L24.0 38.5L17.7 45.6L16.2 36.2L7.0 38.7L10.8 30.0L1.7 27.2L9.6 21.9L3.5 14.7L13.0 14.5L11.8 5.1L19.9 10.1z" fill="${c}" stroke="${TINT.orange}" stroke-width="1.8" stroke-linejoin="round"/>`,
  // no line: only light, for reduced motion
glow: (c) => [24, 19, 14, 9].map((r, i) => `<circle cx="24" cy="24" r="${r}" fill="${c}" opacity="${0.14 + i * 0.09}"/>`).join(''),
};

/** Bites out of the right side, then most of the rest: x, y, r on the food icons' 72 by 72 box. */
const BITES: [number, number, number][][] = [
  [],
  [
    [60, 17, 13],
    [63, 32, 11],
    [49, 7, 8],
  ],
  [
    [50, 16, 15],
    [49, 35, 13],
    [57, 53, 15],
    [36, 6, 10],
  ],
];
function foodBody(food: Food, line: string): { body: string; box: string } {
  const match = matchFoodIcon(food.name);
  if (match) return { body: FOOD_ICON_BODIES[match].replace(/#000000|#000(?![0-9a-f])/gi, line), box: `0 0 ${FOOD_ICON_SIZE} ${FOOD_ICON_SIZE}` };
  const svg = iconSvg(categoryById(food.category).id as IconName, line);
  return { body: svg.replace(/^<svg[^>]*>|<\/svg>$/g, ''), box: /viewBox="([^"]+)"/.exec(svg)?.[1] ?? '0 0 48 48' };
}
/** The food, with an inked edge where it has been bitten. */
function bitten(food: Food, bites: number, line: string): string {
  const { body, box } = foodBody(food, line);
  const [x, y, w, h] = box.split(' ').map(Number);
  const k = w / FOOD_ICON_SIZE;
  const holes = (BITES[bites] ?? []).map(([cx, cy, r]) => [x + cx * k, y + cy * k, r * k]);
  if (!holes.length) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
  const all = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`;
  const circles = (grow: number, fill: string) => holes.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r + grow * k}" fill="${fill}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><defs>` +
    `<mask id="left" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">${all}${circles(0, '#000')}</mask>` +
    `<mask id="food" mask-type="alpha" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">${body}</mask></defs>` +
    `<g mask="url(#left)">${body}<g mask="url(#food)">${circles(2.2, line)}</g></g></svg>`
  );
}

/** A bin that is a bit of a cat: ears on its lid, and it likes being fed. 64 wide, 72 high, hinged at the left. */
const BIN: Record<'back' | 'front' | 'lid', (line: string, shut?: boolean) => string> = {
  back: (l) => `<path d="M11 27h42l-1.5 9h-39z" fill="#6E5A7E" ${ink(l, 2.6)}/>`,
  front: (l, shut) =>
    `<path d="M10.5 29.5h43l-3.6 34.3c-.3 2.8-2.3 4.7-5 4.7H19.1c-2.7 0-4.7-1.9-5-4.7z" fill="#CDB8EA" ${ink(l, 2.6)}/>` +
    `<path d="M45.5 31h6.6l-3.5 33c-.2 1.9-1.7 3-3.6 3h-3.3z" fill="#B39ADB"/>` +
    (shut
      ? `<path d="M19 45.5c1.8-2.2 4.7-2.2 6.5 0M36.5 45.5c1.8-2.2 4.7-2.2 6.5 0" fill="none" ${ink(FACE, 2.6)}/>`
      : `<ellipse cx="22.3" cy="44.5" rx="2.7" ry="3.4" fill="${FACE}"/><ellipse cx="39.7" cy="44.5" rx="2.7" ry="3.4" fill="${FACE}"/><circle cx="21.4" cy="43.2" r="1" fill="#fff"/><circle cx="38.8" cy="43.2" r="1" fill="#fff"/>`) +
    `<path d="M26.5 50.5q2.250 2.8 4.5 0q2.250 2.8 4.5 0" fill="none" ${ink(FACE, 2.2)}/><path d="M29.7 48.3h2.6l-1.3 1.5z" fill="#FF8FA3" ${ink('#FF8FA3', 1)}/>` +
    `<ellipse cx="16.8" cy="50" rx="2.9" ry="1.8" fill="#FF8FA3" opacity="0.8"/><ellipse cx="45.2" cy="50" rx="2.9" ry="1.8" fill="#FF8FA3" opacity="0.8"/>`,
  lid: (l) =>
    `<path d="M13 21L12.5 7.5 25 17zM51 21l.5-13.5L39 17z" fill="#CDB8EA" ${ink(l, 2.6)}/><path d="M16.3 17.5l-.3-4.5 4.3 3.3zM47.7 17.5l.3-4.5-4.3 3.3z" fill="#FF9DB0"/>` +
    `<path d="M10 20c4-3.6 12-5.4 22-5.4S50 16.4 54 20c1.7 1.5 2.5 3.3 2.5 5.3 0 2.3-1.3 3.7-3.5 3.7H11c-2.2 0-3.5-1.4-3.5-3.7 0-2 .8-3.8 2.5-5.3z" fill="#E6D9F7" ${ink(l, 2.6)}/>`,
};
export const BIN_BOX = { w: 64, h: 72 };

const kept = new Map<string, string>();
/** `line`: the ink, which is cream at night. */
export function artSvg(art: Art, line: string): string {
  const key = 'sprite' in art ? `${art.sprite}${art.tint}${line}` : 'food' in art ? `${art.food.name}|${art.food.category}|${art.bites}${line}` : `${art.bin}${art.shut ?? ''}${line}`;
  let svg = kept.get(key);
  if (!svg) {
    svg = 'sprite' in art ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${SPRITES[art.sprite](art.tint, line)}</svg>`
      : 'food' in art ? bitten(art.food, art.bites, line)
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BIN_BOX.w} ${BIN_BOX.h}">${BIN[art.bin](line, art.shut)}</svg>`;
    if (kept.size > 120) kept.clear(); // names are endless, room isn't
    kept.set(key, svg);
  }
  return svg;
}
