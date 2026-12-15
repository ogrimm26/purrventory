import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { fabLayers, tabIconLayers } from './icons';
import { C } from './theme';
import { useTheme } from './settings';
import { Squish } from './components';

const NATIVE = Platform.OS !== 'web';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));
const t = (v: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.quad)) => Animated.timing(v, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
const pct = ([x, y]: [number, number]) => `${x}% ${y}%`;

/**
 * Tab icons whose *parts* react when the tab is selected:
 * home — ears twitch one after the other, then a blink;
 * search — the lens-cat glances left and right;
 * places — a cat pops its head out of the box;
 * cats — the toe beans press down in turn, then the pad.
 */
export function TabIcon({ name, focused, size = 30 }: { name: 'home' | 'search' | 'places' | 'cats'; focused: boolean; size?: number }) {
  const scheme = useTheme();
  const [blink, setBlink] = useState(false);
  const [a] = useState(() => ({ e1: new Animated.Value(0), e2: new Animated.Value(0), x: new Animated.Value(0), pop: new Animated.Value(focused ? 1 : 0), t: [0, 1, 2, 3, 4].map(() => new Animated.Value(0)) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const L = useMemo(() => tabIconLayers(name, C.catLine, !focused, blink), [name, focused, blink, scheme]);

  useEffect(() => {
    let alive = true;
    const go = async () => {
      if (!focused) {
        await run(t(a.pop, 0, 160));
        return;
      }
      if (name === 'home') {
        await run(Animated.sequence([t(a.e1, 1, 160), t(a.e1, 0, 260)]));
        if (!alive) return;
        setBlink(true);
        await sleep(260);
        if (alive) setBlink(false);
      } else if (name === 'search') {
        await run(t(a.x, -1, 380));
        await sleep(300);
        await run(t(a.x, 1, 520));
        await sleep(300);
        await run(t(a.x, 0, 400));
      } else if (name === 'places') {
        a.pop.setValue(0);
        await run(t(a.pop, 1, 520, Easing.out(Easing.cubic)));
      } else {
        for (const v of a.t.slice(1)) await run(Animated.sequence([t(v, 1, 120), t(v, 0, 180)]));
      }
    };
    go();
    return () => {
      alive = false;
    };
  }, [focused, name, a]);

  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const svg = (xml: string) => <SvgXml xml={xml} width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} />;
  const u = size / 48;

  if (name === 'home')
    return (
      <View style={{ width: size, height: size }}>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earL), transform: [{ rotate: a.e1.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-22deg'] }) }] }]}>{svg(L.layers.earL)}</Animated.View>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earR), transform: [{ rotate: a.e2.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] }) }] }]}>{svg(L.layers.earR)}</Animated.View>
        <View style={fill}>{svg(L.layers.base)}</View>
        <View style={fill}>{svg(L.layers.eyes)}</View>
      </View>
    );
  if (name === 'search')
    return (
      <View style={{ width: size, height: size }}>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.base), transform: [{ rotate: a.x.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] }) }] }]}>
          {svg(L.layers.base)}
          <Animated.View style={[fill, { transform: [{ translateX: a.x.interpolate({ inputRange: [-1, 1], outputRange: [-2.5 * u, 2.5 * u] }) }] }]}>{svg(L.layers.face)}</Animated.View>
        </Animated.View>
      </View>
    );
  if (name === 'places')
    return (
      <View style={{ width: size, height: size, overflow: 'hidden' }}>
        <Animated.View style={[fill, { transform: [{ translateY: a.pop.interpolate({ inputRange: [0, 1], outputRange: [9 * u, 0] }) }] }]}>{svg(L.layers.cat)}</Animated.View>
        <View style={fill}>{svg(L.layers.box)}</View>
      </View>
    );
  return (
    <View style={{ width: size, height: size }}>
      {(['pad', 't1', 't2', 't3', 't4'] as const).map((k, i) => (
        <Animated.View
          key={k}
          style={[
            fill,
            {
              transformOrigin: pct(L.pivots[k]),
              transform: [{ scale: a.t[i].interpolate({ inputRange: [0, 1], outputRange: [1, i === 0 ? 0.92 : 1.12] }) }],
            },
          ]}
        >
          {svg(L.layers[k])}
        </Animated.View>
      ))}
    </View>
  );
}

/** The add button: a cat head that pops in, then now and then flicks an ear and blinks. */
export function CatFab({ onPress, size = 78 }: { onPress: () => void; size?: number }) {
  const scheme = useTheme();
  const [blink, setBlink] = useState(false);
  const [a] = useState(() => ({ pop: new Animated.Value(0), l: new Animated.Value(0), r: new Animated.Value(0), bob: new Animated.Value(0) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const L = useMemo(() => fabLayers(C.peachDeep, C.catLine, blink), [blink, scheme]);

  useEffect(() => {
    let alive = true;
    t(a.pop, 1, 420, Easing.out(Easing.cubic)).start();
    (async () => {
      await sleep(3000);
      while (alive) {
        const r = Math.random();
        if (r < 0.4) {
          const ear = Math.random() < 0.5 ? a.l : a.r;
          await run(Animated.sequence([t(ear, 1, 160), t(ear, 0, 280)]));
        } else if (r < 0.75) {
          // slow blink
          setBlink(true);
          await sleep(700);
          if (alive) setBlink(false);
        } else {
          await run(Animated.sequence([t(a.bob, 1, 600), t(a.bob, 1, 700), t(a.bob, 0, 700)])); // curious head tilt
        }
        await sleep(6000 + Math.random() * 6000);
      }
    })();
    return () => {
      alive = false;
    };
  }, [a]);

  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const svg = (xml: string) => <SvgXml xml={xml} width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} />;
  return (
    <Animated.View style={{ position: 'absolute', right: 18, bottom: 20, opacity: a.pop, transform: [{ scale: a.pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
      <Squish onPress={onPress} sfx="open" accessibilityLabel="Add item" scaleTo={0.96}>
        <Animated.View style={{ width: size, height: size, transformOrigin: '50% 90%', transform: [{ rotate: a.bob.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-7deg'] }) }] }}>
          <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earL), transform: [{ rotate: a.l.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-18deg'] }) }] }]}>{svg(L.layers.earL)}</Animated.View>
          <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earR), transform: [{ rotate: a.r.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '18deg'] }) }] }]}>{svg(L.layers.earR)}</Animated.View>
          <View style={fill}>{svg(L.layers.head)}</View>
          <View style={fill}>{svg(L.layers.eyes)}</View>
        </Animated.View>
      </Squish>
    </Animated.View>
  );
}
