import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Alive } from './Alive';
import { useOnStage } from './companionState';
import { useReducedMotion } from './motion';
import { useTheme } from './settings';
import { R, type Scheme } from './theme';

type Hour = 'morning' | 'day' | 'dusk' | 'night';
interface Look {
  /** the sky, and its paler part low down */
  sky: string;
  low: string;
  /** the sun or moon behind the cat, and the light round it */
  disc: string;
  glow: string;
  far: string;
  near: string;
  tree: string;
  wall: string;
  roof: string;
  /** the little houses' windows: lit in the evening */
  pane: string;
  cloud: string;
  star?: string;
  sill: string;
  lip: string;
  cushion: [string, string];
}

/** Words stand on `sky`, `low`, `far` and `cloud`: 4.5:1 with the ink (day) or the cream (night), measured. */
const LOOKS: Record<Scheme, Record<Hour, Look>> = {
  light: {
    morning: { sky: '#FFDCCB', low: '#FFF0C9', disc: '#FFE583', glow: '#FFFBE8', far: '#DDE8BE', near: '#B2DDA4', tree: '#7CC488', wall: '#FFF7E8', roof: '#F0798C', pane: '#8FCBEF', cloud: '#FFF6EF', sill: '#F0BE86', lip: '#CF8C4C', cushion: ['#FF9FB4', '#E36C8A'] },
    day: { sky: '#AFE2FA', low: '#DDF4FF', disc: '#FFE77A', glow: '#F3FBFF', far: '#BFE8C8', near: '#94D99A', tree: '#5FBE7A', wall: '#FFF7E8', roof: '#F0798C', pane: '#7FC3EC', cloud: '#FFFFFF', sill: '#F0BE86', lip: '#CF8C4C', cushion: ['#FF9FB4', '#E36C8A'] },
    dusk: { sky: '#FFB59B', low: '#FFD999', disc: '#FFF2B8', glow: '#FFE6B0', far: '#E3A9C4', near: '#C490CE', tree: '#9670BA', wall: '#FBDCC6', roof: '#B9507A', pane: '#FFE76B', cloud: '#FFD2BC', sill: '#E5A672', lip: '#B9713C', cushion: ['#B79CF5', '#8A6BD6'] },
    night: { sky: '#BDB2F6', low: '#D6CDFF', disc: '#FFF6D2', glow: '#EDE7FF', far: '#B4A8F0', near: '#A194E6', tree: '#6E60BE', wall: '#D9CEFA', roof: '#7A5BB8', pane: '#FFE76B', cloud: '#D3CBFB', star: '#FFFFFF', sill: '#D3A183', lip: '#A06B50', cushion: ['#FF9FB4', '#D9608A'] },
  },
  dark: {
    morning: { sky: '#50336B', low: '#7D4763', disc: '#FFDDA6', glow: '#B0657A', far: '#543C78', near: '#3E3068', tree: '#2D2352', wall: '#6E5384', roof: '#8E3F63', pane: '#FFD25E', cloud: '#6B4880', sill: '#80503A', lip: '#54312B', cushion: ['#C65480', '#8C3159'] },
    day: { sky: '#23508A', low: '#2C6A99', disc: '#FFEBAE', glow: '#4E8FC0', far: '#245F78', near: '#1C4B62', tree: '#143A50', wall: '#4C7390', roof: '#8E3F63', pane: '#FFE08A', cloud: '#386AA0', sill: '#80503A', lip: '#54312B', cushion: ['#C65480', '#8C3159'] },
    dusk: { sky: '#532C74', low: '#96456A', disc: '#FFCB8A', glow: '#D36B72', far: '#66346F', near: '#4A265F', tree: '#351A4C', wall: '#7B4878', roof: '#A33F62', pane: '#FFD25E', cloud: '#754081', sill: '#80503A', lip: '#54312B', cushion: ['#7B62D6', '#4F3BA0'] },
    night: { sky: '#251D5E', low: '#352B84', disc: '#FFF0C2', glow: '#6C5CC8', far: '#2F2673', near: '#231C58', tree: '#181342', wall: '#40357F', roof: '#6B2C5C', pane: '#FFD25E', cloud: '#372D80', star: '#FFE9A8', sill: '#74483A', lip: '#4B2C2C', cushion: ['#C65480', '#8C3159'] },
  },
};

const hourOf = (hour: number): Hour => (hour >= 20 || hour < 5 ? 'night' : hour >= 17 ? 'dusk' : hour < 10 ? 'morning' : 'day');

const DARK = '#3B2A2C';
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;

// Everything is drawn at its true size and pinned to a corner of the card, so it fits any card: a wide one shows more
// of the hills, a tall one more of the sky. The land repeats every TILE.
const TILE = 360;
const LAND = 96;
/** How far up the card the sill comes; the cat's feet are 8 to 12 above the card's inner edge. */
const SILL = 30;

function landSvg(l: Look, tiles: number, plain?: boolean): string {
  const tree = (x: number, y: number, r: number) => `<path d="M${x} ${y}v${r + 5}" stroke="${l.tree}" stroke-width="2.600"/><circle cx="${x}" cy="${y}" r="${r}" fill="${l.tree}"/><circle cx="${x - r * 0.75}" cy="${y + r * 0.45}" r="${r * 0.7}" fill="${l.tree}"/><circle cx="${x + r * 0.75}" cy="${y + r * 0.45}" r="${r * 0.7}" fill="${l.tree}"/>`;
  const house = (x: number, y: number, s: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0h16v14H0z" fill="${l.wall}"/><path d="M-3 1L8-9 19 1z" fill="${l.roof}"/><path d="M3 4h4v4H3zM9.500 4h4v4h-4z" fill="${l.pane}"/></g>`;
  const palm = (x: number, y: number) =>
    `<path d="M${x} ${y + 26}q-1-14 4-25" fill="none" stroke="${l.tree}" stroke-width="2.600" stroke-linecap="round"/><path d="M${x + 4} ${y}q-11-6-15 3 8-3 15-3zm0 0q-5-10-14-7 9 1 14 7zm0 0q4-10 13-7-9 1-13 7zm0 0q11-5 14 4-8-4-14-4zm0 0q-6 4-6 11 5-5 6-11zm0 0q6 4 5 11-4-5-5-11z" fill="${l.tree}" stroke="${l.tree}" stroke-width="1.200" stroke-linejoin="round"/>`;
  const piece =
    `<path d="M0 44C34 30 66 22 104 34s70 2 112-6 84 2 144 16v52H0z" fill="${l.far}"/>` +
    `<path d="M0 66c40-12 76-14 116-6s84 6 128-2 82-4 116 8v30H0z" fill="${l.near}"/>` +
    // at the foot of the hill, under the words
    (plain ? '' : house(222, 63, 0.8) + house(241, 65, 0.65)) +
    tree(209, 65, 3.6) +
    tree(107, 56, 5) +
    tree(118, 59, 3.8) +
    palm(331, 36);
  return svg(TILE * tiles, LAND, Array.from({ length: tiles }, (_, i) => `<g transform="translate(${TILE * i} 0)">${piece}</g>`).join(''));
}

const cloudSvg = (l: Look) =>
  svg(250, 60, `<g fill="${l.cloud}"><path d="M20 34a9 9 0 0 1 1-18 14 14 0 0 1 26-5 11 11 0 0 1 17 8 8 8 0 0 1 0 15z"/><path d="M176 52a7 7 0 0 1 1-14 11 11 0 0 1 20-4 9 9 0 0 1 14 6 6 6 0 0 1 0 12z" opacity="0.8"/></g>`);

const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r}q${r * 0.18} ${r * 0.82} ${r} ${r}-${r * 0.82} ${r * 0.18}-${r} ${r}-${r * 0.18}-${r * 0.82}-${r}-${r} ${r * 0.82}-${r * 0.18} ${r}-${r}z`;
/** Two lots of stars that take turns to shine, so the sky twinkles for the price of two pictures. */
const STARS: [number, number, number][][] = [
  [[112, 16, 3.6], [236, 9, 2.4], [332, 20, 4.2], [12, 30, 2.6], [290, 44, 2.2]],
  [[134, 8, 2.2], [262, 22, 3.4], [346, 54, 2.8], [20, 11, 3.4], [196, 12, 2.2]],
];
const starSvg = (l: Look, lot: number, tiles: number) =>
  svg(TILE * tiles, 70, `<path fill="${l.star}" d="${Array.from({ length: tiles }, (_, i) => STARS[lot].map(([x, y, r]) => sparkle(x + TILE * i, y, r)).join('')).join('')}"/>`);

/** The sun or moon, the light round it, and in the morning the light it throws into the room. */
const sunSvg = (l: Look, hour: Hour) =>
  svg(
    360,
    200,
    `<circle cx="58" cy="122" r="88" fill="${l.glow}" opacity="0.28"/><circle cx="58" cy="122" r="64" fill="${l.glow}" opacity="0.45"/>` +
      (hour === 'morning' ? `<g fill="${l.glow}" opacity="0.4"><path d="M58 118L322 0h40v26zM58 124l302-58v40z"/></g>` : '') +
      `<circle cx="58" cy="122" r="43" fill="${l.disc}"/>` +
      (hour === 'night' ? `<g fill="${DARK}" opacity="0.06"><circle cx="34" cy="108" r="6"/><circle cx="80" cy="92" r="4.500"/><circle cx="88" cy="126" r="7"/><circle cx="46" cy="88" r="3"/></g>` : ''),
  );

function sillSvg(l: Look, width: number): string {
  const grain = Array.from({ length: Math.ceil(width / 180) }, (_, i) => `M${i * 180 + 116} 9h34M${i * 180 + 160} 14h16M${i * 180 + 60} 17h22`).join('');
  return svg(
    width,
    SILL,
    `<path d="M0 0h${width}v${SILL}H0z" fill="${l.sill}"/><path d="M0 0h${width}v2.500H0z" fill="#fff" opacity="0.4"/><path d="M0 21h${width}v${SILL - 21}H0z" fill="${l.lip}"/><path d="${grain}" stroke="${l.lip}" stroke-width="1.600" stroke-linecap="round" opacity="0.45"/>` +
      // the cat's cushion: round, so it is still a cushion while the cat is off somewhere
      `<ellipse cx="57" cy="17" rx="47" ry="10" fill="${DARK}" opacity="0.16"/><path d="M12 12c0-6 20-9 45-9s45 3 45 9v3c0 6-20 9-45 9s-45-3-45-9z" fill="${l.cushion[1]}"/><ellipse cx="57" cy="11.500" rx="44.500" ry="8" fill="${l.cushion[0]}"/><path d="M20 9.500c6-3 18-4.500 32-4.500" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.5"/>`,
  );
}

/** What stands on the sill: a plant and a cup of chai by day, a little oil lamp in the evening. */
function stillLifeSvg(l: Look, evening: boolean): string {
  const line = `stroke="${DARK}" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round"`;
  const plant =
    `<path d="M15 20c-9-1-13-7-12-13 7 0 12 5 12 13zM15 20c-1-9 3-16 10-19 3 8-1 16-10 19zM15 20c5-6 11-7 16-4-3 6-10 8-16 4z" fill="#63C184" ${line}/><path d="M15 20C13 15 10 11 7 9.500M15 20c1-6 4-11 7.500-14" fill="none" stroke="#2F8F5B" stroke-width="1.300" stroke-linecap="round"/>` +
    `<path d="M6 20h18l-2.500 15a2 2 0 0 1-2 1.600h-9a2 2 0 0 1-2-1.600z" fill="#F0798C" ${line}/><path d="M5 19h20v4.500H5z" fill="#FF9FB4" ${line}/><path d="M11 29q1 1.300 2 0M17 29q1 1.300 2 0M14 31.500q1 1 2 0" fill="none" stroke="${DARK}" stroke-width="1.200" stroke-linecap="round"/>`;
  const cup =
    `<path d="M57 24.500h2a4 4 0 0 1 0 8h-3" fill="none" stroke="${DARK}" stroke-width="4.600"/><path d="M57 24.500h2a4 4 0 0 1 0 8h-3" fill="none" stroke="#FFF7E8" stroke-width="1.700"/>` +
    `<path d="M39 21h18v9a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z" fill="#FFF7E8" ${line}/><path d="M39 21h18v2.500q-4 2.500-9 0t-9 1z" fill="#C97B45"/><path d="M39 21h18" ${line}/><path d="M43 30.500q1.500 1.600 3 0M50 30.500q1.500 1.600 3 0" fill="none" stroke="${DARK}" stroke-width="1.200" stroke-linecap="round"/>`;
  const lamp = `<path d="M36 28c7 2.500 14 2.500 20-1l6-1.500c-1 7-6 11.500-12 11.500h-3c-6 0-10-4-11-9z" fill="#E08A4A" ${line}/><path d="M36 28c7 2.500 14 2.500 20-1l6-1.500" fill="none" ${line}/><path d="M42 33.500h12" stroke="#FFD25E" stroke-width="1.800" stroke-linecap="round" stroke-dasharray="0.100 4"/>`;
  return svg(68, 40, `<ellipse cx="15" cy="36.500" rx="13" ry="2.500" fill="${DARK}" opacity="0.18"/><ellipse cx="49" cy="36.800" rx="13" ry="2.500" fill="${DARK}" opacity="0.18"/>${plant}${evening ? lamp : cup}`);
}
const STEAM = svg(16, 22, `<path d="M5 21c-4-4 3-7 0-11s2-6 0-9M11 21c-4-4 3-7 0-11" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity="0.85"/>`);
const FLAME = svg(26, 26, `<circle cx="13" cy="14" r="12" fill="#FFD25E" opacity="0.28"/><path d="M13 3c5 6 6 9 6 12a6 6 0 0 1-12 0c0-3 1-6 6-12z" fill="#FF9F45"/><path d="M13 9c2.500 3.500 3 5 3 7a3 3 0 0 1-6 0c0-2 .5-3.500 3-7z" fill="#FFF0A8"/>`);

/**
 * What the cat on a hero card sits in: a window at this hour, with its cushion on the sill, the sun or moon behind it,
 * hills and little houses, something on the sill beside it. The first child of the card; it clips itself to the card's
 * rounded inside, so the card needn't (the cat may leap out of it). Its life (a cloud, the stars, the steam or the
 * flame) is slow and stops when nobody can see it. `plain`: nothing beside the cat, because something of the
 * page's own is there (the food, on the item page).
 */
export function HeroScene({ width, plain }: { width?: number; plain?: boolean }) {
  const scheme = useTheme();
  const screen = useWindowDimensions().width;
  const calm = useReducedMotion();
  const alive = useOnStage() && !calm;
  const hour = hourOf(new Date().getHours());
  const across = Math.max(TILE, width ?? screen);
  const tiles = Math.ceil(across / TILE);
  const art = useMemo(() => {
    const l = LOOKS[scheme][hour];
    return {
      l,
      sun: sunSvg(l, hour),
      land: landSvg(l, tiles, plain),
      cloud: cloudSvg(l),
      stars: l.star ? [starSvg(l, 0, tiles), starSvg(l, 1, tiles)] : [],
      sill: sillSvg(l, TILE * tiles),
      still: stillLifeSvg(l, hour === 'dusk' || hour === 'night'),
    };
  }, [scheme, hour, tiles, plain]);
  const { l } = art;
  const evening = hour === 'dusk' || hour === 'night';
  const roomy = !plain && screen >= 350; // on a very small phone the words need all of it
  return (
    <View
      pointerEvents="none"
      aria-hidden
      style={{ position: 'absolute', left: 0, right: width == null ? 0 : undefined, width, top: 0, bottom: 0, borderRadius: R.md - 2, backgroundColor: l.sky, overflow: 'hidden' }}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 74, backgroundColor: l.low }} />
      <View style={{ position: 'absolute', left: -20, right: -20, bottom: 62, height: 24, borderRadius: 12, backgroundColor: l.sky }} />
      <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
        <SvgXml xml={art.sun} width={360} height={200} />
      </View>
      {art.stars.map((xml, i) => (
        <Alive key={i} on={alive} ms={2600 + i * 700} delay={i * 1700} move={{ opacity: i ? [0.25, 1] : [1, 0.35] }} style={{ position: 'absolute', left: 0, top: 0 }}>
          <SvgXml xml={xml} width={TILE * tiles} height={70} />
        </Alive>
      ))}
      <Alive on={alive} ms={48000} delay={14000} move={{ x: [-70, 60] }} style={{ position: 'absolute', right: 0, top: 2 }}>
        <SvgXml xml={art.cloud} width={250} height={60} />
      </Alive>
      <View style={{ position: 'absolute', left: 0, bottom: SILL - 22 }}>
        <SvgXml xml={art.land} width={TILE * tiles} height={LAND} />
      </View>
      <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
        <SvgXml xml={art.sill} width={TILE * tiles} height={SILL} />
      </View>
      {roomy ? (
        <View style={{ position: 'absolute', right: 8, bottom: 11, width: 68, height: 40 }}>
          <SvgXml xml={art.still} width={68} height={40} />
          {evening ? (
            <Alive on={alive} ms={1100} move={{ scale: [0.94, 1.08], turn: [-3, 3] }} style={{ position: 'absolute', left: 48, top: 3, width: 26, height: 26 }}>
              <SvgXml xml={FLAME} width={26} height={26} />
            </Alive>
          ) : (
            <Alive on={alive} ms={3200} move={{ y: [3, -4], opacity: [0.35, 1] }} style={{ position: 'absolute', left: 40, top: -2, width: 16, height: 22 }}>
              <SvgXml xml={STEAM} width={16} height={22} />
            </Alive>
          )}
        </View>
      ) : null}
    </View>
  );
}
