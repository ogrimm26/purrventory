import { CatHead } from './SpriteCat';
import { useMe } from './useMe';
import type { SpriteName } from '@/cats/sprites';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { MUTED, tabIconLayers } from './icons';
import { C } from './theme';
import { useTheme } from './settings';
import { Squish } from './components';
import { D, EASE, SPRING, useReducedMotion } from './motion';

const NATIVE = Platform.OS !== 'web';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));
const t = (v: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.quad)) => Animated.timing(v, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
const pct = ([x, y]: [number, number]) => `${x}% ${y}%`;

/**
 * Tab icons whose *parts* react when the tab is selected:
 * home — ears twitch one after the other, then a blink;
 * search (Shopping) — the basket swings by its handle and the cat on it glances left and right;
 * places — a cat pops its head out of the box;
 * cats — the toe beans press down in turn, then the pad.
 */
export function TabIcon({ name, focused, size = 30 }: { name: 'home' | 'search' | 'places' | 'cats'; focused: boolean; size?: number }) {
  const scheme = useTheme();
  const reducedMotion = useReducedMotion();
  const [blink, setBlink] = useState(false);
  const [a] = useState(() => ({ e1: new Animated.Value(0), e2: new Animated.Value(0), x: new Animated.Value(0), pop: new Animated.Value(focused ? 1 : 0), t: [0, 1, 2, 3, 4].map(() => new Animated.Value(0)) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const L = useMemo(() => tabIconLayers(name, C.catLine, false, blink), [name, blink, scheme]);

  useEffect(() => {
    if (reducedMotion) {
      a.e1.setValue(0);
      a.e2.setValue(0);
      a.x.setValue(0);
      a.pop.setValue(focused ? 1 : 0);
      a.t.forEach((v) => v.setValue(0));
      return;
    }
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
      setBlink(false); // left mid-blink: or its eyes stay shut
    };
  }, [focused, name, a, reducedMotion]);

  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const svg = (xml: string) => <SvgXml xml={xml} width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} />;
  const u = size / 48;

  // faded as one picture: layer by layer, each part shows through the next
  const box: ViewStyle = { width: size, height: size, opacity: focused ? 1 : MUTED };

  if (name === 'home')
    return (
      <View style={box}>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earL), transform: [{ rotate: a.e1.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-22deg'] }) }] }]}>{svg(L.layers.earL)}</Animated.View>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earR), transform: [{ rotate: a.e2.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] }) }] }]}>{svg(L.layers.earR)}</Animated.View>
        <View style={fill}>{svg(L.layers.base)}</View>
        <View style={fill}>{svg(L.layers.eyes)}</View>
      </View>
    );
  if (name === 'search')
    return (
      <View style={box}>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.base), transform: [{ rotate: a.x.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] }) }] }]}>
          {svg(L.layers.base)}
          <Animated.View style={[fill, { transform: [{ translateX: a.x.interpolate({ inputRange: [-1, 1], outputRange: [-2.5 * u, 2.5 * u] }) }] }]}>{svg(L.layers.face)}</Animated.View>
        </Animated.View>
      </View>
    );
  if (name === 'places')
    return (
      <View style={[box, { overflow: 'hidden' }]}>
        <Animated.View style={[fill, { transform: [{ translateY: a.pop.interpolate({ inputRange: [0, 1], outputRange: [3 * u, 0] }) }] }]}>{svg(L.layers.cat)}</Animated.View>
        <View style={fill}>{svg(L.layers.box)}</View>
      </View>
    );
  return (
    <View style={box}>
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

/** A tab's icon in the bar; the chosen one sits on a peach pill. */
export function TabBarIcon({ name, active }: { name: 'home' | 'search' | 'places' | 'cats'; active: boolean }) {
  const dark = useTheme() === 'dark';
  const reducedMotion = useReducedMotion();
  const [v] = useState(() => new Animated.Value(active ? 1 : 0));
  useEffect(() => {
    if (reducedMotion) v.setValue(active ? 1 : 0);
    else if (active) Animated.spring(v, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }).start();
    else t(v, 0, D.micro).start();
  }, [active, reducedMotion, v]);
  return (
    <View style={{ width: 56, height: 32, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          borderRadius: 16,
          backgroundColor: dark ? C.peach : C.butter, // the house icon is peach itself
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
        }}
      />
      <TabIcon name={name} focused={active} size={28} />
    </View>
  );
}

/** Where each face sits in the round button, pt at 54: the drawings differ, and an ear or cheek would touch the ring. */
const IN_RING: Partial<Record<SpriteName, { x: number; y: number; scale: number }>> = {
  face_happy: { x: 2.4, y: 1.1, scale: 0.97 },
  face_wink: { x: 1.7, y: 1.1, scale: 1 },
  face_curious: { x: -1.5, y: 1.1, scale: 0.94 },
};

/** The add button's entrance plays once per launch; the bar is redrawn on every item page. */
let fabShown = false;

/**
 * The add button: my cat's face in a round button with a plus; now and then it
 * blinks, winks or tilts its head. It sits in the middle of the tab bar, inside
 * it, so it never covers the list or the buttons at the bottom of a page.
 */
export function CatFab({ onPress, size = 54 }: { onPress: () => void; size?: number }) {
  useTheme();
  const reducedMotion = useReducedMotion();
  const { data: me } = useMe();
  const [face, setFace] = useState<SpriteName>('face_neutral');
  const [a] = useState(() => ({ pop: new Animated.Value(fabShown ? 1 : 0), bob: new Animated.Value(0) }));

  useEffect(() => {
    const first = !fabShown;
    fabShown = true;
    if (reducedMotion) {
      a.pop.setValue(1);
      a.bob.setValue(0);
      return;
    }
    let alive = true;
    if (first) t(a.pop, 1, D.enter, EASE.in).start();
    (async () => {
      await sleep(3000);
      while (alive) {
        const r = Math.random();
        if (r < 0.55) {
          // a slow blink, or now and then a wink
          setFace(r < 0.42 ? 'face_happy' : 'face_wink');
          await sleep(r < 0.42 ? 700 : 900);
          if (alive) setFace('face_neutral');
        } else {
          setFace('face_curious');
          await run(Animated.sequence([t(a.bob, 1, 600), t(a.bob, 1, 700), t(a.bob, 0, 700)])); // curious head tilt
          if (alive) setFace('face_neutral');
        }
        await sleep(6000 + Math.random() * 6000);
      }
    })();
    return () => {
      alive = false;
    };
  }, [a, reducedMotion]);

  const shows = reducedMotion ? 'face_neutral' : face;
  const sits = IN_RING[shows] ?? { x: 0, y: 0, scale: 1 };
  const plus = size * 0.3;
  return (
    <Animated.View style={{ alignItems: 'center', marginTop: -4, opacity: a.pop, transform: [{ scale: a.pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
      <Squish onPress={onPress} sfx="open" accessibilityLabel="Add item" scaleTo={0.92}>
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.card, borderWidth: 2.5, borderColor: C.catLine, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
          <Animated.View style={{ transformOrigin: '50% 90%', transform: [{ rotate: a.bob.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-7deg'] }) }] }}>
            {me ? (
              <View style={{ transformOrigin: '50% 90%', transform: [{ translateX: (sits.x * size) / 54 }, { translateY: (sits.y * size) / 54 }, { scale: sits.scale }] }}>
                <CatHead coat={me.coat} size={size * 0.86} face={shows} />
              </View>
            ) : null}
          </Animated.View>
        </View>
        <View style={{ position: 'absolute', right: -2, top: -2, width: plus, height: plus, borderRadius: plus / 2, backgroundColor: C.card, borderWidth: 2, borderColor: C.catLine, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: plus * 0.5, height: 3, borderRadius: 2, backgroundColor: C.catLine }} />
          <View style={{ position: 'absolute', width: 3, height: plus * 0.5, borderRadius: 2, backgroundColor: C.catLine }} />
        </View>
      </Squish>
    </Animated.View>
  );
}
