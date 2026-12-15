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
        await run(Animated.sequence([t(a.e1, 1, 90), t(a.e1, 0, 140)]));
        await run(Animated.sequence([t(a.e2, 1, 90), t(a.e2, 0, 140)]));
        if (!alive) return;
        setBlink(true);
        await sleep(140);
        if (alive) setBlink(false);
      } else if (name === 'search') {
        await run(t(a.x, -1, 220));
        await sleep(160);
        await run(t(a.x, 1, 300));
        await sleep(160);
        await run(t(a.x, 0, 220));
      } else if (name === 'places') {
        a.pop.setValue(0);
        await run(Animated.spring(a.pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: NATIVE }));
      } else {
        for (const v of a.t.slice(1)) await run(Animated.sequence([t(v, 1, 70), t(v, 0, 110)]));
        await run(Animated.sequence([t(a.t[0], 1, 90), t(a.t[0], 0, 160)]));
      }
    };
    go();
    return () => {
      alive = false;
    };
  }, [focused, name, a]);

  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const svg = (xml: string) => <SvgXml xml={xml} width={size} height={size} />;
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
              transform: [{ scale: a.t[i].interpolate({ inputRange: [0, 1], outputRange: [1, i === 0 ? 0.86 : 1.22] }) }],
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
    Animated.spring(a.pop, { toValue: 1, friction: 4, tension: 80, useNativeDriver: NATIVE }).start();
    (async () => {
      await sleep(1800);
      while (alive) {
        const ear = Math.random() < 0.5 ? a.l : a.r;
        await run(Animated.sequence([t(ear, 1, 80), t(ear, 0, 130), t(ear, 0.6, 70), t(ear, 0, 120)]));
        await sleep(250);
        if (!alive) break;
        setBlink(true);
        await sleep(130);
        if (alive) setBlink(false);
        if (Math.random() < 0.5) await run(Animated.sequence([t(a.bob, 1, 220), t(a.bob, 0, 260)])); // little head tilt
        await sleep(3500 + Math.random() * 4000);
      }
    })();
    return () => {
      alive = false;
    };
  }, [a]);

  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const svg = (xml: string) => <SvgXml xml={xml} width={size} height={size} />;
  return (
    <Animated.View style={{ position: 'absolute', right: 18, bottom: 20, transform: [{ scale: a.pop }] }}>
      <Squish onPress={onPress} sfx="open" accessibilityLabel="Add item" scaleTo={0.85}>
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
