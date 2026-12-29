import { useCallback, useMemo } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import { useTheme } from './settings';
import { C, roomStyle, type Room } from './theme';

/**
 * Each tab is a room: its own wallpaper, and its own edging hanging from the title: a café awning on Home, a striped
 * market stall for Shopping, lace shelf paper in Places, bunting with paws for the Cats. All still: one drawing each,
 * made once per width and theme, and none of it can be touched.
 */

/** How far the edging hangs into the page: a page in a room starts this much lower. */
export const EDGING = 20;

const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** One tongue of cloth: straight down, then round. */
const tongue = (x: number, w: number, drop: number) => `M${r1(x)} -4V${r1(drop - w / 2)}a${r1(w / 2)} ${r1(w / 2)} 0 0 0 ${r1(w)} 0V-4z`;

function edgingSvg(room: Room, width: number): string {
  const { top, trim, edge } = roomStyle(room);
  // a whole number of pieces, whatever the width
  const piece = { home: 26, shopping: 24, places: 22, cats: 34 }[room];
  const n = Math.max(2, Math.round(width / piece / 2) * 2);
  const w = width / n;
  const all = (f: (x: number, i: number) => string) => Array.from({ length: n }, (_, i) => f(i * w, i)).join('');
  // the same shape a little lower is its shadow, and a deeper one is its hem
  const shade = (d: string) => `<path d="${d}" fill="#3D2C2E" opacity="0.1" transform="translate(0 3)"/>`;
  if (room === 'cats') {
    // bunting: a string that sags between the pennants, every pennant with a paw
    const flag = (x: number) => `M${r1(x + 2)} 1h${r1(w - 4)}l${r1(-(w - 4) / 2 + 2)} 16.500q-2 2.500-4 0z`;
    const paw = (x: number) => {
      const c = r1(x + w / 2);
      return `<ellipse cx="${c}" cy="8.600" rx="2.700" ry="2.200"/><circle cx="${r1(c - 3.4)}" cy="5.600" r="1.200"/><circle cx="${r1(c - 1.2)}" cy="4" r="1.200"/><circle cx="${r1(c + 1.2)}" cy="4" r="1.200"/><circle cx="${r1(c + 3.4)}" cy="5.600" r="1.200"/>`;
    };
    const flags = all(flag);
    return svg(
      width,
      26,
      shade(flags) +
        all((x, i) => `<path d="${flag(x)}" fill="${i % 2 ? trim : top}" stroke="${edge}" stroke-width="1.600" stroke-linejoin="round"/>`) +
        `<g fill="${edge}" opacity="0.75">${all((x) => paw(x))}</g>` +
        `<path d="M0 0h${width}v1.500H0z" fill="${edge}"/>`,
    );
  }
  if (room === 'places') {
    // lace shelf paper: scallops with a hole punched in each and little ones between
    const d = `M0 -4V8${all(() => `a${r1(w / 2)} ${r1(w / 2)} 0 0 0 ${r1(w)} 0`)}V-4z`;
    return svg(
      width,
      26,
      shade(d) +
        `<path d="${d}" fill="${trim}" stroke="${edge}" stroke-width="1.600"/><path d="M0 -4H${width}V2.500H0z" fill="${top}"/><path d="M0 2.500H${width}" stroke="${edge}" stroke-width="1.600"/>` +
        `<g fill="${edge}" opacity="0.7">${all((x) => `<path d="M${r1(x + w / 2)} 8.500c1.800-2.400 4.600-.4 3.400 1.700-.7 1.200-2 2.200-3.400 3.200-1.400-1-2.700-2-3.400-3.200-1.200-2.100 1.600-4.100 3.400-1.700z"/><circle cx="${r1(x)}" cy="6.500" r="1.100"/>`)}</g>`,
    );
  }
  const drop = room === 'home' ? 17 : 18;
  const cloth = all((x) => tongue(x, w, drop));
  return svg(
    width,
    26,
    shade(cloth) + all((x, i) => `<path d="${tongue(x, w, drop)}" fill="${i % 2 ? trim : top}" stroke="${edge}" stroke-width="1.600"/>`) + (room === 'home' ? `<path d="M0 -4H${width}V2H0z" fill="${top}"/>` : ''),
  );
}

export function Edging({ room }: { room: Room }) {
  const scheme = useTheme();
  const { width } = useWindowDimensions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const xml = useMemo(() => edgingSvg(room, width), [room, width, scheme]);
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 26 }}>
      <SvgXml xml={xml} width={width} height={26} />
    </View>
  );
}

// ------------------------------------------------------------------ wallpaper

const oval = (x: number, y: number, rx: number, ry: number) => `M${r1(x - rx)} ${r1(y)}a${rx} ${ry} 0 1 0 ${r1(rx * 2)} 0a${rx} ${ry} 0 1 0 ${r1(-rx * 2)} 0z`;
/** Little shapes about 26 wide, as path data round (x, y). */
const SHAPES = {
  paw: (x: number, y: number) => oval(x, y + 4, 7, 5.6) + oval(x - 8.5, y - 3, 2.8, 3.4) + oval(x - 3.2, y - 8, 2.8, 3.6) + oval(x + 3.2, y - 8, 2.8, 3.6) + oval(x + 8.5, y - 3, 2.8, 3.4),
  fish: (x: number, y: number) => `M${x - 14} ${y}q9-10 19-2l7-6q-2 8 0 16l-7-6q-10 8-19-2z`,
  heart: (x: number, y: number) => `M${x} ${y - 4}c4-7 13-2 9 5-2 4-6 6-9 9-3-3-7-5-9-9-4-7 5-12 9-5z`,
  carrot: (x: number, y: number) => `M${x - 11} ${y + 11}l8-17q5-3 8 1t0 8zM${x + 5} ${y - 8}q0-6 4-8 1 4-1 7 4-2 7 0-3 4-8 4z`,
  flake: (x: number, y: number) => [0, 60, 120].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); const p = (u: number, v: number) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`; return `M${p(-11, -1.6)}L${p(11, -1.6)}L${p(11, 1.6)}L${p(-11, 1.6)}z`; }).join(''),
  jar: (x: number, y: number) => `M${x - 6} ${y - 11}h12v4h-12zM${x - 8} ${y - 5}h16q2 0 2 2v11q0 3-3 3h-14q-3 0-3-3v-11q0-2 2-2z`,
  yarn: (x: number, y: number) => oval(x, y, 10, 10) + `M${x + 7} ${y + 8}q8 5 13-1l1.500 1.500q-7 8-17 2z`,
};
const PAPERS: Record<Room, (keyof typeof SHAPES)[]> = {
  home: ['paw', 'fish'],
  shopping: ['carrot', 'heart'],
  places: ['jar', 'flake'],
  cats: ['yarn', 'paw'],
};
const STEP = 86;

/** The room's wallpaper: one path for the whole screen, so it costs one shape to draw and doesn't move with the page. */
export function Wallpaper({ room }: { room: Room }) {
  const scheme = useTheme();
  const { width, height } = useWindowDimensions();
  const xml = useMemo(() => {
    let d = '';
    for (let row = 0; row * STEP < height; row++)
      for (let col = 0; col * STEP < width + STEP; col++) d += SHAPES[PAPERS[room][(row + col) % 2]](Math.round(col * STEP + (row % 2 ? 0 : STEP / 2)), row * STEP + 40);
    return svg(width, height, `<path d="${d}" fill="${roomStyle(room).motif}"/>`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, width, height, scheme]);
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      <SvgXml xml={xml} width={width} height={height} />
    </View>
  );
}

/** In a browser: the phone's own bar above the page takes the room's colour while you are in it (index.html and _layout.tsx set the rest). */
export function useRoomBar(room: Room) {
  const scheme = useTheme();
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      const paint = (color: string) => document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => (m.content = color));
      const t = setTimeout(() => paint(roomStyle(room).top)); // after _layout.tsx, which paints the page's colour when the theme changes
      return () => {
        clearTimeout(t);
        paint(C.bg);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [room, scheme]),
  );
}
