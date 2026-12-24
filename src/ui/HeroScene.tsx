import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTheme } from './settings';
import { R } from './theme';

type Look = { sky: string; disc: string; floor: string; star?: string };

const LOOKS: Record<'day' | 'dusk' | 'night' | 'dark', Look> = {
  day: { sky: '#FFD8C2', disc: '#FFF0B8', floor: '#FBBE97' },
  dusk: { sky: '#FFCFC4', disc: '#FFB98A', floor: '#F7BBA5' },
  night: { sky: '#E4D7F0', disc: '#FFF8DC', floor: '#CDB9E0', star: '#FFFFFF' },
  dark: { sky: '#3A2C4A', disc: '#66507F', floor: '#2C2139', star: '#F3E2B0' },
};

const timeOfDay = (hour: number) => (hour >= 20 || hour < 6 ? 'night' : hour >= 17 ? 'dusk' : 'day');

const STARS = [
  [116, 13],
  [12, 14],
  [331, 16],
  [345, 62],
  [292, 11],
];

const pawPrint = (x: number, y: number, turn: number, scale: number) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})"><ellipse cx="0" cy="4" rx="6" ry="5"/><circle cx="-7" cy="-3" r="2.6"/><circle cx="-2.6" cy="-7" r="2.8"/><circle cx="2.8" cy="-7" r="2.8"/><circle cx="7.2" cy="-3" r="2.6"/></g>`;

function sceneSvg({ sky, disc, floor, star }: Look) {
  const extras = star
    ? `<g fill="${star}">${STARS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8"/>`).join('')}</g>`
    : `<g fill="${floor}" opacity="0.5">${pawPrint(300, 26, 20, 1)}${pawPrint(334, 48, 30, 0.9)}</g>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 354 116" preserveAspectRatio="xMinYMax slice">` +
    `<rect width="354" height="116" fill="${sky}"/>${extras}` +
    `<circle cx="58" cy="52" r="42" fill="${disc}"/>` +
    `<path d="M0 90q88 -7 177 -2t177 -3V116H0z" fill="${floor}"/></svg>`
  );
}

/**
 * What the cat on a hero card sits in: a sun (or moon) behind it, a floor under it, and the hour's own sky. The first
 * child of the card; it clips itself to the card's rounded inside, so the card needn't (the cat may leap out of it).
 */
export function HeroScene({ width }: { width?: number }) {
  const dark = useTheme() === 'dark';
  const look = LOOKS[dark ? 'dark' : timeOfDay(new Date().getHours())];
  const xml = sceneSvg(look);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: width == null ? 0 : undefined, width, top: 0, bottom: 0, borderRadius: R.md - 2, backgroundColor: look.floor, overflow: 'hidden' }}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
}
