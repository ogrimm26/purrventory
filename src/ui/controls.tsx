import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, View, type KeyDownEvent, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { C, R } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Icon, Squish, T } from './components';
import { Light } from './light';
import { SPRING, useReducedMotion } from './motion';
import type { IconName } from './icons';
import { burst, spotOf, touched } from './spark';
import { TINT } from './sparkArt';

/** ms, read when a finger moves, never while drawing. */
const clock = () => Date.now();

const NATIVE = Platform.OS !== 'web';

/** Follow `to` with a spring, or just go there with reduced motion. */
function useSpring(to: number) {
  const reducedMotion = useReducedMotion();
  const [v] = useState(() => new Animated.Value(to));
  useEffect(() => {
    if (reducedMotion) v.setValue(to);
    else Animated.spring(v, { toValue: to, ...SPRING.snap, useNativeDriver: NATIVE }).start();
  }, [to, v, reducedMotion]);
  return v;
}

/**
 * The same, for something that stretches as it travels and lands a little squashed: `pull` (0 at rest, 1 for a move of
 * `far` or more) swells as it sets off and springs back as it arrives.
 */
function useGlide(to: number, far = 1) {
  const reducedMotion = useReducedMotion();
  const pos = useSpring(to);
  const [pull] = useState(() => new Animated.Value(0));
  const was = useRef(to);
  useEffect(() => {
    const by = Math.min(1, Math.abs(to - was.current) / far);
    was.current = to;
    if (!by || reducedMotion) return;
    Animated.sequence([
      Animated.timing(pull, { toValue: by, duration: 60, useNativeDriver: NATIVE }),
      Animated.spring(pull, { toValue: 0, ...SPRING.pop, useNativeDriver: NATIVE }),
    ]).start();
  }, [to, far, pull, reducedMotion]);
  return { pos, pull };
}
/** Longer by up to `most`, and thinner to match: it keeps its volume. */
const stretch = (pull: Animated.Value, most: number) => [
  { scaleX: pull.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + most] }) },
  { scaleY: pull.interpolate({ inputRange: [0, 1], outputRange: [1, 1 - most * 0.55] }) },
];

const FILL: ViewStyle = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 };
/** What is left, as a colour: plenty, getting on, nearly out. */
const PLENTY = '#74CF90';
const LESS = '#FFC24D';
const LITTLE = '#FF8791';
const juiceAt = (f: number) => (f > 0.55 ? PLENTY : f > 0.22 ? LESS : LITTLE);
/** What the tube holds: colour, a light along its top, a few bubbles that ride with it. `level` (0 to 1): it changes colour as it runs out. */
function Juice({ color, level }: { color: string; level?: Animated.Value }) {
  const bubble = (right: number, top: number, size: number): ViewStyle => ({ position: 'absolute', right, top, width: size, height: size, borderRadius: size, backgroundColor: '#fff', opacity: 0.55 });
  return (
    <>
      <View style={[FILL, { backgroundColor: level ? LITTLE : color }]} />
      {level ? <Animated.View style={[FILL, { backgroundColor: LESS, opacity: level.interpolate({ inputRange: [0.15, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }) }]} /> : null}
      {level ? <Animated.View style={[FILL, { backgroundColor: PLENTY, opacity: level.interpolate({ inputRange: [0.45, 0.65], outputRange: [0, 1], extrapolate: 'clamp' }) }]} /> : null}
      <View style={{ position: 'absolute', left: 6, right: 8, top: 2, height: 3, borderRadius: 2, backgroundColor: '#fff', opacity: 0.6 }} />
      <View style={bubble(34, 7, 4)} />
      <View style={bubble(58, 6, 3)} />
      <View style={bubble(81, 8, 3)} />
      <View style={bubble(122, 6, 4)} />
    </>
  );
}

/** How much is left, as juice in a tube. When some is used it runs out to the left and sloshes, a moment late so that a closing sheet doesn't hide it. */
export function JuiceBar({ fill }: { fill: number }) {
  useTheme();
  const reducedMotion = useReducedMotion();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [w, setW] = useState(0);
  const [v] = useState(() => new Animated.Value(fill));
  const was = useRef(fill);
  useEffect(() => {
    const less = fill < was.current;
    was.current = fill;
    if (reducedMotion) return v.setValue(fill);
    Animated.spring(v, { toValue: fill, stiffness: 130, damping: 11, mass: 1, delay: 160, useNativeDriver: NATIVE }).start();
    if (!less) return;
    const t = setTimeout(() => spotOf(box.current, (at, wide) => burst({ x: at.x - wide / 2 + wide * fill, y: at.y - 4 }, 'drip', { tint: juiceAt(fill) })), 330);
    return () => clearTimeout(t);
  }, [fill, v, reducedMotion]);
  return (
    <View ref={box} onLayout={(e) => setW(e.nativeEvent.layout.width - 4)} style={{ height: 16, borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: C.track, overflow: 'hidden', marginLeft: 30 }}>
      {w > 0 ? (
        <Animated.View style={[FILL, { borderRadius: 6, overflow: 'hidden', transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }]}>
          <Juice color={PLENTY} level={v} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * A slider with a paw for a thumb. It snaps to `stops` (any values, any spacing),
 * ticks with a haptic + sound on every stop it passes, and shows the current
 * stop's label above the track.
 */
export function PawSlider<V extends string | number>({ name, stops, value, onChange, label, color, juice, marks, ends }: {
  /** what it sets, for a screen reader */
  name?: string;
  stops: readonly V[];
  value: V;
  onChange: (v: V) => void;
  label: (v: V) => string;
  color?: string;
  /** it says how much is left: its colour goes from plenty to nearly out */
  juice?: boolean;
  /** stops that splash more than the rest */
  marks?: readonly V[];
  /** Captions under the two ends of the track. */
  ends?: [string, string];
}) {
  useTheme();
  const track = useRef<ComponentRef<typeof View>>(null);
  const [width, setWidth] = useState(0);
  const geom = useRef({ x: 0, y: 0, w: 1 });
  const idx = Math.max(0, stops.indexOf(value));
  const n = stops.length - 1;
  const { pos, pull } = useGlide(idx / Math.max(1, n), 0.12); // drives transforms only, so it can share a node with `grab`
  const [held, setHeld] = useState(false);
  const grab = useSpring(held ? 1 : 0);
  const last = useRef(idx);

  useEffect(() => {
    last.current = idx;
  }, [idx]);

  const pick = (pageX: number) => {
    const { x, w } = geom.current;
    const f = Math.min(1, Math.max(0, (pageX - x) / w));
    const i = Math.round(f * n);
    if (i !== last.current) {
      last.current = i;
      fx.tick();
      onChange(stops[i]);
      splash(i);
    }
  };
  /** A few drops where the paw goes by; more at a stop with a name. */
  const drops = useRef(0);
  const splash = (i: number) => {
    const big = i === 0 || i === n || marks?.includes(stops[i]);
    const t = clock();
    if (!big && t - drops.current < 70) return; // dragged fast, the stops fly by
    drops.current = t;
    const f = i / Math.max(1, n);
    burst({ x: geom.current.x + f * geom.current.w, y: geom.current.y - 10 }, 'drip', { n: big ? 4 : 2, tint: juice ? juiceAt(f) : fill });
  };

  const go = (to: number) => {
    const i = Math.min(n, Math.max(0, to));
    if (i === idx) return;
    fx.tick();
    onChange(stops[i]);
  };
  // the web's sliders move by the arrow keys; a phone has its own gesture for it (accessibilityActions)
  const keys =
    Platform.OS === 'web'
      ? {
          tabIndex: 0 as const,
          onKeyDown: (e: KeyDownEvent) => {
            const to = { ArrowLeft: idx - 1, ArrowDown: idx - 1, ArrowRight: idx + 1, ArrowUp: idx + 1, PageDown: idx - 3, PageUp: idx + 3, Home: 0, End: n }[e.nativeEvent.key];
            if (to == null) return;
            e.preventDefault(); // or the page scrolls too
            go(to);
          },
        }
      : null;

  const fill = color ?? C.peachDeep;
  const THUMB = 38;

  return (
    <View style={{ gap: 4 }}>
      <T weight="bold" size={15} style={{ textAlign: 'center' }}>
        {label(value)}
      </T>
      <View
        ref={track}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        // on the web the browser would take a sideways drag for a scroll or a back swipe
        style={[{ height: THUMB + 8, justifyContent: 'center' }, Platform.OS === 'web' ? ({ touchAction: 'pan-y' } as object) : null]}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          const pageX = e.nativeEvent.pageX;
          setHeld(true);
          track.current?.measure((_x: number, _y: number, w: number, h: number, px: number, py: number) => {
            geom.current = { x: px + THUMB / 2, y: py + h / 2, w: Math.max(1, w - THUMB) };
            pick(pageX);
          });
        }}
        onResponderMove={(e) => pick(e.nativeEvent.pageX)}
        onResponderRelease={() => setHeld(false)}
        onResponderTerminate={() => setHeld(false)}
        {...keys}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={name}
        aria-valuemin={0}
        aria-valuemax={n}
        aria-valuenow={idx}
        aria-valuetext={label(value)}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => go(idx + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      >
        {/* track: the fill is as wide as the track and slides in from the left */}
        <View style={{ marginHorizontal: THUMB / 2 - 4, height: 18, borderRadius: R.pill, borderWidth: 2, borderColor: C.ink, backgroundColor: C.track, overflow: 'hidden' }}>
          <Animated.View
            style={{
              height: 14,
              borderRadius: R.pill,
              overflow: 'hidden',
              opacity: width > 0 ? 1 : 0,
              transform: [{ translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [-Math.max(0, width - THUMB), 0] }) }],
            }}
          >
            <Juice color={fill} level={juice ? pos : undefined} />
          </Animated.View>
        </View>
        {/* stop dots */}
        <View pointerEvents="none" style={{ position: 'absolute', left: THUMB / 2, right: THUMB / 2, flexDirection: 'row', justifyContent: 'space-between' }}>
          {n <= 12 ? stops.map((s, i) => <View key={String(s)} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: i <= idx ? C.card : C.inkSoft, opacity: 0.7 }} />) : null}
        </View>
        {/* paw thumb */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: C.card,
            borderWidth: 2,
            borderColor: C.ink,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [
              { translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, width - THUMB)] }) },
              ...stretch(pull, 0.3),
              { scale: grab.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) },
              { rotate: grab.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-12deg'] }) },
            ],
          }}
        >
          <Icon name="paw" size={26} />
        </Animated.View>
      </View>
      {ends ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
          <T size={12} color={C.inkSoft}>
            {ends[0]}
          </T>
          <T size={12} color={C.inkSoft}>
            {ends[1]}
          </T>
        </View>
      ) : null}
    </View>
  );
}

/** A toggle whose knob is a little paw. */
export function Toggle({ value, onChange, label, icon }: { value: boolean; onChange: (v: boolean) => void; label: string; icon?: IconName }) {
  useTheme();
  const { pos, pull } = useGlide(value ? 1 : 0);
  const box = useRef<ComponentRef<typeof View>>(null);
  const [rings, setRings] = useState(0);
  const press = () => {
    onChange(!value);
    if (value) return;
    setRings(rings + 1);
    spotOf(box.current, (at) => burst({ x: at.x + 13, y: at.y }, 'chosen', { tint: TINT.green }));
  };
  return (
    <Squish onPress={press} sfx="select" accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} scaleTo={0.98}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
        {icon ? <Icon name={icon} size={26} /> : null}
        <T style={{ flex: 1 }}>{label}</T>
        <View ref={box}>
          {rings ? <Light id={rings} kind="ring" color={C.mint} radius={16} /> : null}
          <View style={{ width: 58, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C.ink, backgroundColor: C.line, justifyContent: 'center' }}>
            {/* the colour as a layer that comes and goes: the phones can do that without us */}
            <Animated.View style={[FILL, { borderRadius: 14, backgroundColor: C.mint, opacity: pos.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]} />
            <Animated.View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: C.card,
                borderWidth: 2,
                borderColor: C.ink,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [1, 27] }) }, ...stretch(pull, 0.42)],
              }}
            >
              <Icon name="paw" size={16} muted={!value} />
            </Animated.View>
          </View>
        </View>
      </View>
    </Squish>
  );
}

/** A row of options, one selected; the highlight slides between them. */
export function Segmented<V extends string>({ label, options, value, onChange }: {
  /** what is being chosen, for a screen reader */
  label?: string;
  options: { value: V; label: string; icon?: IconName }[];
  value: V;
  onChange: (v: V) => void;
}) {
  useTheme();
  const [w, setW] = useState(0);
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const { pos: x, pull } = useGlide(i);
  // outer width minus 2 px border and 3 px padding on each side
  const seg = Math.max(0, (w - 10) / options.length);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', backgroundColor: C.track, borderRadius: R.pill, paddingHorizontal: 3, borderWidth: 2, borderColor: C.track }}
    >
      {w > 0 ? (
        <Animated.View
          style={{
            position: 'absolute',
            top: 3,
            bottom: 3,
            left: 3,
            width: seg,
            borderRadius: R.pill,
            backgroundColor: C.card,
            borderWidth: 2,
            borderColor: C.ink,
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, seg], extrapolate: 'extend' }) }, ...stretch(pull, 0.14)],
          }}
        />
      ) : null}
      {options.map((o) => (
        <Squish key={o.value} onPress={() => (o.value === value || burst(touched(), 'chosen', { tint: TINT.orange }), onChange(o.value))} sfx="select" accessibilityRole="radio" accessibilityState={{ selected: o.value === value }} style={{ flex: 1 }} scaleTo={0.95}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44 }}>
            {o.icon ? <Icon name={o.icon} size={20} muted={o.value !== value} /> : null}
            <T size={14} weight={o.value === value ? 'bold' : 'regular'} color={o.value === value ? C.ink : C.inkSoft}>
              {o.label}
            </T>
          </View>
        </Squish>
      ))}
    </View>
  );
}

/** − n + with a little bounce on the number. */
export function Stepper({ value, onChange, min = 0, max = 99, label, name = label }: { value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; label: string; name?: string }) {
  useTheme();
  const reducedMotion = useReducedMotion();
  const [b] = useState(() => new Animated.Value(0)); // 1: hopped up (one more), -1: pressed down (one fewer)
  const bump = (next: number | null, way: 1 | -1) => {
    onChange(next);
    if (reducedMotion) return;
    b.setValue(way);
    Animated.spring(b, { toValue: 0, ...SPRING.pop, useNativeDriver: NATIVE }).start();
  };
  const v = value ?? 0;
  const btn = (txt: string, on: () => void, disabled: boolean) => (
    <Squish onPress={on} disabled={disabled} sfx="tick" scaleTo={0.9}
      accessibilityLabel={`${name}: ${txt === '+' ? 'one more' : 'one fewer'}`}
      style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
      <T weight="bold" size={22} style={{ marginTop: -2 }}>
        {txt}
      </T>
    </Squish>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <T weight="medium" size={14} color={C.inkSoft} style={{ flex: 1 }}>
        {label}
      </T>
      {btn('−', () => bump(v - 1 <= min ? (min === 0 ? null : min) : v - 1, -1), v <= min)}
      <Animated.View accessibilityLiveRegion="polite" style={{ minWidth: 36, alignItems: 'center', transform: [{ translateY: b.interpolate({ inputRange: [-1, 1], outputRange: [6, -9] }) }, { scaleX: b.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.25, 1, 1.12] }) }, { scaleY: b.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.75, 1, 1.35] }) }] }}>
        <T weight="bold" size={20}>
          {value == null ? '–' : value}
        </T>
      </Animated.View>
      {btn('+', () => bump(Math.min(max, v + 1), 1), v >= max)}
    </View>
  );
}
