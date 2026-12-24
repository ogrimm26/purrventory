import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, View, type KeyDownEvent, type LayoutChangeEvent } from 'react-native';
import { C, R } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Icon, Squish, T } from './components';
import { SPRING, useReducedMotion } from './motion';
import type { IconName } from './icons';

const NATIVE = Platform.OS !== 'web';

/** Follow `to` with a spring, or just go there with reduced motion. */
function useSpring(to: number, native = NATIVE) {
  const reducedMotion = useReducedMotion();
  const [v] = useState(() => new Animated.Value(to));
  useEffect(() => {
    if (reducedMotion) v.setValue(to);
    else Animated.spring(v, { toValue: to, ...SPRING.snap, useNativeDriver: native }).start();
  }, [to, v, reducedMotion, native]);
  return v;
}

/**
 * A slider with a paw for a thumb. It snaps to `stops` (any values, any spacing),
 * ticks with a haptic + sound on every stop it passes, and shows the current
 * stop's label above the track.
 */
export function PawSlider<V extends string | number>({ name, stops, value, onChange, label, color, ends }: {
  /** what it sets, for a screen reader */
  name?: string;
  stops: readonly V[];
  value: V;
  onChange: (v: V) => void;
  label: (v: V) => string;
  color?: string;
  /** Captions under the two ends of the track. */
  ends?: [string, string];
}) {
  useTheme();
  const track = useRef<ComponentRef<typeof View>>(null);
  const [width, setWidth] = useState(0);
  const geom = useRef({ x: 0, w: 1 });
  const idx = Math.max(0, stops.indexOf(value));
  const n = stops.length - 1;
  const pos = useSpring(idx / Math.max(1, n)); // drives transforms only, so it can share a node with `grab`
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
    }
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
          track.current?.measure((_x: number, _y: number, w: number, _h: number, px: number) => {
            geom.current = { x: px + THUMB / 2, w: Math.max(1, w - THUMB) };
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
        <View style={{ marginHorizontal: THUMB / 2, height: 12, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
          <Animated.View
            style={{
              height: 12,
              borderRadius: R.pill,
              backgroundColor: fill,
              opacity: width > 0 ? 1 : 0,
              transform: [{ translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [-Math.max(0, width - THUMB), 0] }) }],
            }}
          />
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
  const v = useSpring(value ? 1 : 0, false); // also drives a colour, which the native driver can't
  return (
    <Squish onPress={() => onChange(!value)} sfx="select" accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} scaleTo={0.98}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
        {icon ? <Icon name={icon} size={26} /> : null}
        <T style={{ flex: 1 }}>{label}</T>
        <Animated.View
          style={{
            width: 58,
            height: 32,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: C.ink,
            backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [C.line, C.mint] }),
            justifyContent: 'center',
          }}
        >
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
              transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [1, 27] }) }],
            }}
          >
            <Icon name="paw" size={16} muted={!value} />
          </Animated.View>
        </Animated.View>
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
  const x = useSpring(i);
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
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, seg], extrapolate: 'extend' }) }],
          }}
        />
      ) : null}
      {options.map((o) => (
        <Squish key={o.value} onPress={() => onChange(o.value)} sfx="select" accessibilityRole="radio" accessibilityState={{ selected: o.value === value }} style={{ flex: 1 }} scaleTo={0.95}>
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
  const [b] = useState(() => new Animated.Value(1));
  const bump = (next: number | null) => {
    onChange(next);
    if (reducedMotion) return;
    b.setValue(1.2);
    Animated.spring(b, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }).start();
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
      {btn('−', () => bump(v - 1 <= min ? (min === 0 ? null : min) : v - 1), v <= min)}
      <Animated.View accessibilityLiveRegion="polite" style={{ minWidth: 36, alignItems: 'center', transform: [{ scale: b }] }}>
        <T weight="bold" size={20}>
          {value == null ? '–' : value}
        </T>
      </Animated.View>
      {btn('+', () => bump(Math.min(max, v + 1)), v >= max)}
    </View>
  );
}
