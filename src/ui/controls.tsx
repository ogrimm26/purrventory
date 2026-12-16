import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, View, type LayoutChangeEvent } from 'react-native';
import { C, R } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Icon, Squish, T } from './components';
import type { IconName } from './icons';

const NATIVE = Platform.OS !== 'web';

/**
 * A slider with a paw for a thumb. It snaps to `stops` (any values, any spacing),
 * ticks with a haptic + sound on every stop it passes, and shows the current
 * stop's label above the track.
 */
export function PawSlider<V extends string | number>({ stops, value, onChange, label, color, ends }: {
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
  const [pos] = useState(() => new Animated.Value(idx / Math.max(1, n)));
  const [grab] = useState(() => new Animated.Value(0));
  const last = useRef(idx);

  useEffect(() => {
    Animated.spring(pos, { toValue: idx / Math.max(1, n), friction: 7, tension: 160, useNativeDriver: false }).start();
    last.current = idx;
  }, [idx, n, pos]);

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
        style={{ height: THUMB + 8, justifyContent: 'center' }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          const pageX = e.nativeEvent.pageX;
          Animated.spring(grab, { toValue: 1, friction: 5, useNativeDriver: NATIVE }).start();
          track.current?.measure((_x: number, _y: number, w: number, _h: number, px: number) => {
            geom.current = { x: px + THUMB / 2, w: Math.max(1, w - THUMB) };
            pick(pageX);
          });
        }}
        onResponderMove={(e) => pick(e.nativeEvent.pageX)}
        onResponderRelease={() => Animated.spring(grab, { toValue: 0, friction: 4, useNativeDriver: NATIVE }).start()}
        accessibilityRole="adjustable"
        accessibilityValue={{ text: label(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const i = Math.min(n, Math.max(0, idx + (e.nativeEvent.actionName === 'increment' ? 1 : -1)));
          onChange(stops[i]);
        }}
      >
        {/* track */}
        <View style={{ marginHorizontal: THUMB / 2, height: 12, borderRadius: R.pill, backgroundColor: C.line, overflow: 'hidden' }}>
          <Animated.View
            style={{
              height: 12,
              borderRadius: R.pill,
              backgroundColor: fill,
              width: pos.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, width - THUMB)] }),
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
  const [v] = useState(() => new Animated.Value(value ? 1 : 0));
  useEffect(() => {
    Animated.spring(v, { toValue: value ? 1 : 0, friction: 6, tension: 180, useNativeDriver: false }).start();
  }, [value, v]);
  return (
    <Squish onPress={() => onChange(!value)} sfx="select" accessibilityRole="switch" accessibilityLabel={label} scaleTo={0.97}>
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
export function Segmented<V extends string>({ options, value, onChange }: { options: { value: V; label: string; icon?: IconName }[]; value: V; onChange: (v: V) => void }) {
  useTheme();
  const [w, setW] = useState(0);
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const [x] = useState(() => new Animated.Value(i));
  useEffect(() => {
    Animated.spring(x, { toValue: i, friction: 7, tension: 170, useNativeDriver: NATIVE }).start();
  }, [i, x]);
  // outer width minus 2 px border and 3 px padding on each side
  const seg = Math.max(0, (w - 10) / options.length);
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', backgroundColor: C.track, borderRadius: R.pill, padding: 3, borderWidth: 2, borderColor: C.track }}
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
        <Squish key={o.value} onPress={() => onChange(o.value)} sfx="select" accessibilityRole="radio" style={{ flex: 1 }} scaleTo={0.92}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8 }}>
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
export function Stepper({ value, onChange, min = 0, max = 99, label }: { value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; label: string }) {
  useTheme();
  const [b] = useState(() => new Animated.Value(1));
  const bump = (next: number | null) => {
    onChange(next);
    b.setValue(1.3);
    Animated.spring(b, { toValue: 1, friction: 4, useNativeDriver: NATIVE }).start();
  };
  const v = value ?? 0;
  const btn = (txt: string, on: () => void, disabled: boolean) => (
    <Squish onPress={on} disabled={disabled} sfx="tick" scaleTo={0.85}
      style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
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
      <Animated.View style={{ minWidth: 36, alignItems: 'center', transform: [{ scale: b }] }}>
        <T weight="bold" size={20}>
          {value == null ? '–' : value}
        </T>
      </Animated.View>
      {btn('+', () => bump(Math.min(max, v + 1)), v >= max)}
    </View>
  );
}
