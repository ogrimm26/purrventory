import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { C } from './theme';
import { useTheme } from './settings';

/**
 * The small things that belong to a cat: hearts when it is stroked, a puff of dust where it lands, a sparkle when it is
 * delighted, z's while it sleeps. Each mote is one element on one path. In a browser the path is handed over whole (Web
 * Animations: the compositor moves it, React renders nothing meanwhile); on phones the native driver runs it.
 */
const WEB = Platform.OS === 'web';

/** A place on a path: when (0 to 1), where (pt), how big, turned how far (degrees), how solid. */
interface Spot {
  t: number;
  x: number;
  y: number;
  s: number;
  r: number;
  o: number;
}
type Path = Spot[];

function Mote({ path, ms, delay = 0, loop, style, onEnd, children }: { path: Path; ms: number; delay?: number; loop?: boolean; style?: ViewStyle; onEnd?: () => void; children: ReactNode }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [v] = useState(() => new Animated.Value(0));
  const [way] = useState(path); // a mote keeps the path it set out on
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    if (WEB) {
      const el = box.current as unknown as HTMLElement | null;
      if (!el?.animate) return;
      const move = el.animate(
        way.map((p) => ({ offset: p.t, opacity: p.o, transform: `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg) scale(${p.s})` })),
        { duration: ms, delay, iterations: loop ? Infinity : 1, fill: 'both', easing: 'linear' },
      );
      move.onfinish = () => end.current?.();
      return () => move.cancel();
    }
    const once = Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true });
    const move = Animated.sequence([Animated.delay(delay), loop ? Animated.loop(once) : once]);
    move.start(({ finished }) => finished && end.current?.());
    return () => move.stop();
  }, [way, ms, delay, loop, v]);
  if (WEB)
    return (
      <View ref={box} style={[{ position: 'absolute', opacity: 0 }, style]}>
        {children}
      </View>
    );
  const at = (pick: (p: Spot) => number) => v.interpolate({ inputRange: way.map((p) => p.t), outputRange: way.map(pick) });
  const turn = v.interpolate({ inputRange: way.map((p) => p.t), outputRange: way.map((p) => `${p.r}deg`) });
  return <Animated.View style={[{ position: 'absolute', opacity: at((p) => p.o), transform: [{ translateX: at((p) => p.x) }, { translateY: at((p) => p.y) }, { rotate: turn }, { scale: at((p) => p.s) }] }, style]}>{children}</Animated.View>;
}

/** `n + 1` spots along a path given as functions of the time. */
const along = (n: number, at: (t: number) => Omit<Spot, 't'>): Path => Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, ...at(i / n) }));
/** In over the first `a`, out over the last `b`. */
const inOut = (t: number, a: number, b: number) => Math.min(1, t / a, (1 - t) / b);
const settle = (t: number) => 1 - (1 - t) ** 2.2; // quick at first, then drifting

/** Up like a bubble: a pop at the start, then swaying, each on its own way. */
export function heartPath(rise: number, way: number, sway: number, turns: number): Path {
  return along(12, (t) => ({
    x: way * settle(t) + sway * Math.sin(turns * Math.PI * t) * t,
    y: -rise * settle(t),
    s: t < 0.17 ? 0.35 + (t / 0.17) * 0.8 : 1.15 - 0.15 * Math.min(1, (t - 0.17) / 0.15) - 0.12 * Math.max(0, t - 0.6),
    r: way * 0.5 + 9 * Math.sin(turns * Math.PI * t + 0.5),
    o: inOut(t, 0.06, 0.32),
  }));
}

const svg = (box: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
const PINKS = ['#FF8FA6', '#FF7A93', '#FFA9A0'];
const heartSvg = (fill: string, line: string) =>
  svg('0 0 26 24', `<path d="M13 21.6C5.6 16.4 2.2 12.5 2.2 8.2 2.2 4.8 4.7 2.4 7.7 2.4c2.2 0 4.2 1.2 5.3 3.2 1.1-2 3.1-3.2 5.3-3.2 3 0 5.5 2.4 5.5 5.8 0 4.3-3.4 8.2-10.8 13.400z" fill="${fill}" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/><path d="M6.2 8.600c.1-1.5.9-2.5 2.2-2.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`);
const starSvg = (line: string) => svg('0 0 24 24', `<path d="M12 2.2c1 5.6 3.2 8 9.8 9.8-6.6 1.8-8.8 4.2-9.8 9.8-1-5.6-3.2-8-9.8-9.8 6.6-1.8 8.8-4.2 9.8-9.800z" fill="#FFDF7E" stroke="${line}" stroke-width="2" stroke-linejoin="round"/>`);
const puffSvg = (line: string) => svg('0 0 26 16', `<path d="M4.5 13.500a4 4 0 0 1 .3-7.3 5.2 5.2 0 0 1 9-2.7 4.6 4.6 0 0 1 6.6 3 3.7 3.7 0 0 1 .6 7z" fill="#FFF8EE" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/>`);
const zSvg = (line: string) => svg('0 0 20 20', `<path d="M5 5h10L5 15h10" fill="none" stroke="${line}" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 5h10L5 15h10" fill="none" stroke="#D9C6F2" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`);

type Bit = { id: number; kind: 'heart' | 'puff' | 'star'; path: Path; ms: number; delay: number; size: number; left: number; bottom: number; fill: string };
type Made = Omit<Bit, 'id'>;
/** More than this at once is confetti, not affection. */
const MOST = 9;
const some = (a: number, b: number) => a + Math.random() * (b - a);

/** What a cat gives off. It keeps one of these and says when; its CatFx shows it, and only that renders. */
export function catMotes(height: number) {
  let show: ((made: Made[]) => void) | null = null;
  let side = 1; // hearts leave by turns to the left and to the right
  let n = 0;
  return {
    onto: (to: ((made: Made[]) => void) | null) => {
      show = to;
    },
    /** `count` hearts from between the ears (gone before the top of the page would cut them off); `x`: where the finger is, cat heights from the middle. */
    hearts: (count: number, x = 0) =>
      show?.(
        Array.from({ length: count }, (_, i): Made => {
          side *= -1;
          const size = height * some(0.15, 0.21);
          return {
            kind: 'heart',
            path: heartPath(height * some(0.36, 0.48), side * some(3, 15), some(2.5, 5.5), some(1.6, 2.6)),
            ms: some(1050, 1450),
            delay: i * some(90, 150),
            size,
            left: Math.max(-0.3, Math.min(0.3, x)) * height + side * some(4, 14) - size / 2,
            bottom: height * 0.68,
            fill: PINKS[n++ % PINKS.length],
          };
        }),
      ),
    /** One heart that only comes and goes, where movement is not wanted. */
    glow: () => show?.([{ kind: 'heart', path: along(10, (t) => ({ x: 0, y: 0, s: 1, r: -8, o: inOut(t, 0.2, 0.3) })), ms: 1400, delay: 0, size: height * 0.2, left: height * 0.2, bottom: height * 0.86, fill: PINKS[0] }]),
    /** Dust at the paws, `x` cat heights from the middle. */
    puff: (x = 0) =>
      show?.(
        [-1, 1].map(
          (d): Made => ({
            kind: 'puff',
            path: along(6, (t) => ({ x: d * 13 * settle(t), y: -5 * settle(t), s: 0.35 + 0.65 * settle(t), r: d * 14 * t, o: inOut(t, 0.08, 0.6) })),
            ms: 420,
            delay: 0,
            size: height * 0.19,
            left: x * height + d * height * 0.24 - height * 0.095,
            bottom: -1,
            fill: '',
          }),
        ),
      ),
    /** A few stars round the head. */
    sparkle: () =>
      show?.(
        [
          [-0.42, 0.74, 0.15],
          [0.4, 0.86, 0.19],
          [0.46, 0.5, 0.12],
        ].map(
          ([x, y, s], i): Made => ({
            kind: 'star',
            path: along(8, (t) => ({ x: 0, y: -4 * t, s: Math.sin(Math.PI * Math.min(1, t * 1.25)) ** 0.7 * (t < 0.8 ? 1 : 0.2), r: -25 + 50 * t, o: t < 0.8 ? 1 : 0 })),
            ms: 620,
            delay: i * 110,
            size: height * s,
            left: x * height - (height * s) / 2,
            bottom: y * height,
            fill: '',
          }),
        ),
      ),
  };
}

/** Lies over a cat that stands in the middle of its bottom edge. */
export function CatFx({ of }: { of: ReturnType<typeof catMotes> }) {
  useTheme();
  const [bits, setBits] = useState<Bit[]>([]);
  const ids = useRef(0);
  useEffect(() => {
    of.onto((made) => {
      const more = made.map((b) => ({ ...b, id: ++ids.current }));
      setBits((now) => [...now, ...more].slice(-MOST));
    });
    return () => of.onto(null);
  }, [of]);
  if (!bits.length) return null;
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: '50%', bottom: 0, width: 0, height: 0 }}>
      {bits.map((b) => (
        <Mote key={b.id} path={b.path} ms={b.ms} delay={b.delay} style={{ left: b.left, bottom: b.bottom }} onEnd={() => setBits((now) => now.filter((x) => x.id !== b.id))}>
          <SvgXml xml={b.kind === 'heart' ? heartSvg(b.fill, C.catLine) : b.kind === 'star' ? starSvg(C.catLine) : puffSvg(C.heroLine)} width={b.size} height={b.kind === 'puff' ? b.size * 0.62 : b.kind === 'heart' ? (b.size * 24) / 26 : b.size} />
        </Mote>
      ))}
    </View>
  );
}

/** Three z's on their way up from a sleeping head, over and over: small, then bigger, then gone. */
const Z_MS = 5400;
const Z_PATH = along(12, (t) => {
  const u = Math.min(1, t / 0.62); // then a rest until its turn comes round again
  return { x: 13 * u + 3 * Math.sin(2.4 * Math.PI * u), y: -26 * u, s: 0.5 + 0.55 * u, r: -10 + 16 * Math.sin(1.7 * Math.PI * u), o: t > 0.62 ? 0 : 0.95 * inOut(u, 0.16, 0.34) };
});
/** `on`: it sleeps. When it stirs they fade: nothing about a cat goes out like a light. */
export function Zzz({ on, left, bottom, size }: { on: boolean; left: number; bottom: number; size: number }) {
  useTheme();
  const [here, setHere] = useState(on);
  if (on && !here) setHere(true);
  const [seen] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (on) return seen.setValue(1);
    const fade = Animated.timing(seen, { toValue: 0, duration: 180, useNativeDriver: !WEB });
    fade.start(({ finished }) => finished && setHere(false));
    return () => fade.stop();
  }, [on, seen]);
  if (!here) return null;
  const xml = zSvg(C.catLine);
  return (
    <Animated.View pointerEvents="none" aria-hidden style={{ position: 'absolute', left, bottom, width: 0, height: 0, opacity: seen }}>
      {[0, 1, 2].map((i) => (
        <Mote key={i} path={Z_PATH} ms={Z_MS} delay={900 + (i * Z_MS) / 3} loop style={{ left: 0, bottom: 0 }}>
          <SvgXml xml={xml} width={size} height={size} />
        </Mote>
      ))}
    </Animated.View>
  );
}
