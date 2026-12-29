/**
 * A picture for each kind of storage, drawn as shapes like the icons (flat fills, a shade, one ink line), each with a
 * bit of cat in it: the Cold Cave has ears, two eyes look out of the Igloo, the High Shelf is somebody's favourite
 * spot, the Big Hoard is being searched, and the Countertop Kingdom wears a crown. Pure strings; viewBox 0 0 96 96.
 */
import type { Storage } from '@/domain/categories';

export type PlaceKind = Storage | 'store';
export const placeKind = (loc: { name: string; storage: Storage }): PlaceKind => (/store/i.test(loc.name) ? 'store' : loc.storage);

const DARK = '#3B2A2C';
const PINK = '#FF8FA3';

/** The ink stays dark at night too: cream lines on a white igloo have no edge, and the bright shapes glow without them. */
export function placeSvg(kind: PlaceKind, opacity = 1): string {
  const line = DARK;
  const ink = (d: string, w = 3) => `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const shape = (d: string, fill: string, w = 3) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fill = (d: string, colour: string, opacity = 1) => `<path d="${d}" fill="${colour}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
  const dot = (x: number, y: number, r: number, colour: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${colour}"/>`;
  const oval = (x: number, y: number, rx: number, ry: number, colour: string, opacity = 1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${colour}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
  const eyes = (x: number, y: number, gap: number) => [x - gap, x + gap].map((e) => oval(e, y, 2.7, 3.4, DARK) + dot(e + 0.9, y - 1.2, 1, '#fff')).join('');
  const mouth = (x: number, y: number) => `<path d="M${x - 3.6} ${y}q1.800 2.400 3.600 0q1.800 2.400 3.600 0" fill="none" stroke="${DARK}" stroke-width="1.900" stroke-linecap="round"/>`;
  const blush = (x: number, y: number, gap: number) => oval(x - gap, y, 3.2, 2, PINK, 0.75) + oval(x + gap, y, 3.2, 2, PINK, 0.75);
  const ground = (rx: number) => oval(48, 88, rx, 4, DARK, 0.14);

  const art: Record<PlaceKind, () => string> = {
    fridge: () =>
      ground(30) +
      // its tail
      `<path d="M71 78c12 3 16-6 12-14s2-13 6-10" fill="none" stroke="${line}" stroke-width="10" stroke-linecap="round"/><path d="M71 78c12 3 16-6 12-14s2-13 6-10" fill="none" stroke="#5DBDEB" stroke-width="4.600" stroke-linecap="round"/>` +
      shape('M25 24L27 7l14 9zM71 24L69 7l-14 9z', '#5DBDEB') +
      fill('M29.500 17l1-5.500 5.500 3.600zM66.500 17l-1-5.500-5.500 3.600z', '#FFB3C4') +
      shape('M31 14h34a8 8 0 0 1 8 8v56a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z', '#EAF8FF') +
      fill('M31 15.500h34a6.500 6.500 0 0 1 6.500 6.500v13.500h-47V22a6.500 6.500 0 0 1 6.500-6.500z', '#7ACDF4') +
      fill('M64 15.500h1a6.500 6.500 0 0 1 6.500 6.500v13.500H64zM64 38h7.500v40a6.500 6.500 0 0 1-6.500 6.500h-1z', '#2F8FC4', 0.28) +
      ink('M23 36.500h50M30.500 23v6.500M30.500 44v13') +
      `<path d="M37 21h14" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity="0.85"/>` +
      eyes(49, 54, 8) + mouth(49, 60) + blush(49, 60.500, 13) +
      // a magnet, and paws for feet
      fill('M61 76c2.500-4 8-1 5.300 3-1.300 2-3.300 3-5.300 4.500-2-1.500-4-2.500-5.300-4.500-2.700-4 2.800-7 5.300-3z', '#F4566E') +
      shape('M28 88a6 5 0 0 1 12 0zM56 88a6 5 0 0 1 12 0z', '#fff', 2.6),
    freezer: () =>
      ground(42) +
      shape('M21 42L20 18l18 11zM75 42l1-24-18 11z', '#CFE9FF') +
      fill('M25.500 31l-.4-6 5 3.200zM70.500 31l.4-6-5 3.200z', '#FFB3C4') +
      shape('M10 84V62a38 38 0 0 1 76 0v22z', '#EEF8FF') +
      fill('M66 28.500A38 38 0 0 1 84.500 62v20.500H71c5-20 5-38-5-54z', '#7FB9EE', 0.4) +
      `<path d="M12 64h17M67 64h17M17 46h62M34 30c-3 5-4 10-4 16M62 30c3 5 4 10 4 16M48 25v21M20 64V48M76 64V48" fill="none" stroke="#8FC3F0" stroke-width="2.400" stroke-linecap="round"/>` +
      shape('M28 85V68a20 20 0 0 1 40 0v17z', '#BFDFFB') +
      shape('M34 85V69a14 14 0 0 1 28 0v16z', '#3A3F7E') +
      // who's in there
      [42, 54].map((x) => oval(x, 71, 4, 4.6, '#FFC93D') + oval(x, 71.500, 1.700, 3.400, DARK) + dot(x + 1.2, 69.500, 0.9, '#fff')).join('') +
      shape('M6 86c0-6 9-8 13-4 3-3 9-2 10 3zM90 86c0-6-9-8-13-4-3-3-9-2-10 3z', '#fff', 2.6) +
      dot(8, 40, 2, '#fff') + dot(88, 34, 2.4, '#fff') + dot(12, 20, 1.700, '#fff'),
    shelf: () =>
      // the lower shelf: jars
      shape('M16 62h15v20H16z', '#F4566E') + fill('M26 63.500h3.500v17H26z', '#C93650') + shape('M14.500 57h18v5.500h-18z', '#FFE9C7') +
      shape('M39 65a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v17H39z', '#7CC4F8') + fill('M40.500 71h15v7h-15z', '#fff') + shape('M42 56h12v5H42z', '#FFE27A') +
      shape('M66 82V70c0-4 3-5 3-9v-5h7v5c0 4 3 5 3 9v12z', '#8FD16A') + fill('M75 71c0-3-1-5-1-9h1c0 4 2.500 5 2.500 9v9.500H75z', '#5E9F3E') +
      shape('M6 82h84v6H6z', '#C98548') + fill('M7.500 85h81v1.700h-81z', '#8F5528', 0.6) +
      // the upper one, and who lives there
      shape('M6 42h84v6H6z', '#C98548') + fill('M7.500 45h81v1.700h-81z', '#8F5528', 0.6) + ink('M13 48v5M83 48v5') +
      `<path d="M72 40c9 3 11 9 8 15s1 9 4 8" fill="none" stroke="${line}" stroke-width="9.500" stroke-linecap="round"/><path d="M72 40c9 3 11 9 8 15s1 9 4 8" fill="none" stroke="#FFA64D" stroke-width="4.200" stroke-linecap="round"/>` +
      shape('M20 42C18 27 34 24 48 24s28 5 26 18z', '#FFA64D') +
      ink('M56 26l-1 5M62 27.500l-1.500 5M68 31l-2.500 4', 2.6) +
      shape('M18 42c-5-6-4-14-1-19l-1-13 9.500 6q5-1.500 10 0l9.500-6-1 13c3 5 4 13-1 19z', '#FFA64D') +
      fill('M19.500 19l-.5-5 4.500 3zM41.500 19l.5-5-4.500 3z', '#FFB3C4') +
      `<path d="M22.500 29.500q2.300 2.600 4.600 0M34 29.500q2.300 2.600 4.600 0" fill="none" stroke="${DARK}" stroke-width="2.300" stroke-linecap="round"/>` + mouth(30.5, 34) + blush(30.500, 34.500, 10.500),
    counter: () =>
      ground(34) +
      // fruit, piled up
      shape('M22 50c-8-14 2-24 12-20 6-6 18-3 18 8l-4 14z', '#F4566E') + `<path d="M25 41c0-4 2-6.500 5-7.500" fill="none" stroke="#FFB3C0" stroke-width="3.500" stroke-linecap="round"/>` +
      shape('M46 52c-3-16 8-22 17-18s13 12 8 20z', '#FFB13D') + `<path d="M53 42c1-3 3-5 6-5" fill="none" stroke="#FFE3A3" stroke-width="3.500" stroke-linecap="round"/>` +
      shape('M73 54c10-4 13-13 10-22l4-3-6-3c-5 2-3 6-3 11 0 6-6 9-12 11z', '#FFE04F') +
      // the crown
      shape('M31 27L27.500 9l9.500 6.500L45 5l8 10.500L62.500 9 59 27z', '#FFD23F') + fill('M52 25.500l3.500-9 5-3.500-2.700 12.500z', '#D99A12', 0.6) + dot(45, 20, 3, '#F4566E') + dot(36.500, 21, 2, '#7CC4F8') + dot(53.500, 21, 2, '#7CC4F8') +
      shape('M9 48h78c0 19-10 34-26 36H35C19 82 9 67 9 48z', '#6FD6AE') +
      fill('M74 49.500h11.500c0 17-9.500 31-24.500 33h-5c11-5 18-17 18-33z', '#2E9E76', 0.45) +
      `<path d="M16 54c1 6 3 11 6 15" fill="none" stroke="#C8F5E0" stroke-width="4" stroke-linecap="round"/>` +
      ink('M7 48h82', 3.4) + eyes(47, 61, 9) + mouth(47, 67) + blush(47, 67.500, 14.500) + shape('M36 84h24l3 5H33z', '#3FB489'),
    store: () =>
      ground(40) +
      // the loot
      shape('M60 40L74 10c2-5 10-3 10 3L78 42z', '#F0B25C') + ink('M72 19l7 3M69 26l8 3M66 33l9 3', 2.4) +
      shape('M12 40l-1-20c0-3 2-4 4-4h9c2 0 4 1 4 4l-1 20z', '#8FD16A') + shape('M12.500 11h14v6h-14z', '#fff') + fill('M12.500 25h14.600v8H12.700z', '#fff', 0.9) +
      // somebody is looking for something
      shape('M28 44c-3-7-2-13 1-17l-1-13 10 6q7-2 14 0l10-6-1 13c3 4 4 10 1 17z', '#B9A6E8') + fill('M32 23l-.5-5 5 3zM58 23l.5-5-5 3z', '#FFB3C4') +
      eyes(45, 33, 7.500) +
      shape('M10 42h76v40a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z', '#F0B25C') + fill('M70 43.500h14.500V82a2.500 2.500 0 0 1-2.500 2.500H70z', '#C97F2E', 0.45) +
      shape('M10 42L2 52l14 4 8-12zM86 42l8 10-14 4-8-12z', '#FFD08A') +
      fill('M41 43.500h14v13l-3.500-2.500-3.500 2.500-3.500-2.500-3.500 2.500z', '#FFF1D6') +
      // paws over the edge, and a paw stamped on the side
      shape('M31 46a4.500 4.500 0 0 1 9 0v3a4.500 4.500 0 0 1-9 0zM51 46a4.500 4.500 0 0 1 9 0v3a4.500 4.500 0 0 1-9 0z', '#D3C5F7', 2.6) +
      `<g fill="${DARK}" opacity="0.55"><ellipse cx="48" cy="74" rx="5.600" ry="4.400"/><circle cx="40.800" cy="68.500" r="2.300"/><circle cx="45.600" cy="65" r="2.300"/><circle cx="50.900" cy="65" r="2.300"/><circle cx="55.600" cy="68.500" r="2.300"/></g>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${opacity < 1 ? `<g opacity="${opacity}">${art[kind]()}</g>` : art[kind]()}</svg>`;
}
