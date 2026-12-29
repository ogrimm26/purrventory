import { useId, useState, type ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Screen } from './components';
import { useTheme } from './settings';
import { tintOf, type Tint } from './tints';
import { C } from './theme';
import { useColumn } from './wide';

/** How far the hill rises and falls under a band, pt. */
const HILL = 26;

/** The page itself, rising in a soft hill over the foot of the band, with a deeper line along its top like the edge of a sticker. */
function hillSvg(w: number, page: string, edge: string) {
  const top = `M0 7C${w * 0.22} ${HILL - 4} ${w * 0.4} ${HILL - 6} ${w * 0.58} ${HILL * 0.4}S${w * 0.88} 3 ${w} ${HILL * 0.58}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${HILL}"><path d="${top}V${HILL}H0z" fill="${edge}"/><path d="${top}V${HILL}H0z" fill="${page}" transform="translate(0 3)"/></svg>`;
}

const BEAMS = Array.from({ length: 11 }, (_, i) => {
  const at = (t: number) => `${(900 * Math.cos(t)).toFixed(0)} ${(900 * Math.sin(t)).toFixed(0)}`;
  const a = ((i + 0.2) * 2 * Math.PI) / 11;
  return `M0 0L${at(a)}L${at(a + Math.PI / 11)}z`;
}).join('');
/** Sunbeams from behind something `x` from the window's left edge, half way down. They come out of the header's plain colour softly. */
function Beams({ x, width, face, color }: { x: number; width: number; face: string; color: string }) {
  const id = `beams${useId().replace(/\W/g, '')}`; // two pages can be on the screen, each with its own
  const reach = Math.max(x, width - x);
  return (
    <>
      <View style={{ position: 'absolute', left: x - reach, width: 2 * reach, top: ABOVE, bottom: 6, opacity: 0.24 }}>
        <SvgXml xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-300 -300 600 600" preserveAspectRatio="xMidYMid slice"><path d="${BEAMS}" fill="${color}"/></svg>`} width="100%" height="100%" />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: ABOVE - 1, height: 70 }}>
        <SvgXml
          xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${face}" stop-opacity="1"/><stop offset="1" stop-color="${face}" stop-opacity="0"/></linearGradient></defs><path d="M0 0h10v10H0z" fill="url(#${id})"/></svg>`}
          width="100%"
          height="100%"
        />
      </View>
    </>
  );
}

/** The band goes on up out of sight, for a page pulled down past its top. */
const ABOVE = 400;
/** A page's own padding, which the band reaches over. */
const PAD = 16;

/**
 * The top of a page: what stands on a band of colour, which is the header's, carried on to the window's edges and
 * ending in a hill. It is as tall as what is on it and scrolls away with the page. The first child of a Page. `beams`:
 * sunbeams from behind something, so far from the left (0 to 1).
 */
export function Top({ tint, pair, beams, style, children }: { tint: Tint; pair?: boolean; beams?: number; style?: ViewStyle; children: ReactNode }) {
  useTheme();
  const { width, side } = useColumn(pair);
  const [face, edge] = tintOf(tint);
  return (
    <View style={{ gap: 12, paddingBottom: HILL + 8, marginBottom: -4, ...style }}>
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: -side - PAD, width, top: -ABOVE, bottom: 0, overflow: 'hidden' }}>
        {/* it ends under the hill: reaching the very edge, a hair of it showed below */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 6, backgroundColor: face }} />
        {beams === undefined ? null : <Beams x={side + PAD + beams * (width - 2 * (side + PAD))} width={width} face={face} color={edge} />}
        <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
          <SvgXml xml={hillSvg(width, C.bg, edge)} width={width} height={HILL} />
        </View>
      </View>
      {children}
    </View>
  );
}

/** What the page has scrolled under a header: a line and a soft shade, only while there is something under it. */
function HeadShade({ on, edge }: { on: boolean; edge: string }) {
  const line = (top: number, height: number, opacity: number): ViewStyle => ({ position: 'absolute', left: 0, right: 0, top, height, backgroundColor: C.shadow, opacity });
  return (
    <View pointerEvents="none" aria-hidden style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 12, opacity: on ? 1 : 0 }, FADES]}>
      <View style={line(0, 12, 0.03)} />
      <View style={line(0, 8, 0.04)} />
      <View style={line(0, 5, 0.05)} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: edge }} />
    </View>
  );
}
/** Browsers fade it by themselves; a phone shows it at once, which a soft shade can stand. */
const FADES = (Platform.OS === 'web' ? { transitionProperty: 'opacity', transitionDuration: '140ms' } : {}) as ViewStyle;

/**
 * A page that opens on top of the tabs: its column in the middle of a wide window, and a header that lifts off the page
 * as soon as something slides under it. `tint`: of the header and the Top. `pair`: two columns where there is room.
 */
export function Page({ tint, pair, style, onScroll, scroller, children }: { tint: Tint; pair?: boolean; style?: ViewStyle; children: ReactNode } & Pick<Parameters<typeof Screen>[0], 'onScroll' | 'scroller'>) {
  useTheme();
  const [under, setUnder] = useState(false);
  const { max } = useColumn(pair);
  return (
    <View style={{ flex: 1 }}>
      <Screen style={{ paddingTop: 8, maxWidth: max, ...style }} scroller={scroller} onScroll={(y) => (setUnder(y > 4), onScroll?.(y))}>
        {children}
      </Screen>
      <HeadShade on={under} edge={tintOf(tint)[1]} />
    </View>
  );
}
