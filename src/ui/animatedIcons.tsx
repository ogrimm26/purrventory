import { CatHead } from './SpriteCat';
import { useMe } from './useMe';
import type { SpriteName } from '@/cats/sprites';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Platform, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { MUTED, tabIconLayers } from './icons';
import { C } from './theme';
import { useTheme } from './settings';
import { Squish } from './components';
import { D, EASE, SPRING, useReducedMotion } from './motion';
import { onTouch, useOnStage } from './companionState';
import { catClock } from './catClock';

const NATIVE = Platform.OS !== 'web';
const t = (v: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.quad)) => Animated.timing(v, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
const pct = ([x, y]: [number, number]) => `${x}% ${y}%`;

/** A part's way through a move: [when, value], when from 0 to 1. Between them it eases, so few are enough. */
type Way = [number, number][];
const FINE = 4; // steps between two keys
/** As interpolate() takes it. Every way ends where it began: the icon at rest is the plain icon. */
function way(keys: Way) {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  keys.forEach(([at, v], i) => {
    const [from, was] = keys[Math.max(0, i - 1)];
    for (let k = i ? 1 : FINE; k <= FINE; k++) {
      const u = k / FINE;
      inputRange.push(from + (at - from) * u);
      outputRange.push(was + (v - was) * u * u * (3 - 2 * u));
    }
  });
  return unit ? { inputRange, outputRange: outputRange.map((v) => `${v}deg`) } : { inputRange, outputRange };
}
/** The same, for a turn. */
function turns(keys: Way) {
  const { inputRange, outputRange } = way(keys);
  return { inputRange, outputRange: outputRange.map((v) => `${v}deg`) };
}

/** How long each icon's move takes, ms. */
const PLAY = { home: 400, search: 420, places: 400, cats: 380 };
const HOUSE = {
  sy: way([[0, 1], [0.2, 0.84], [0.48, 1.1], [0.74, 0.96], [1, 1]]),
  sx: way([[0, 1], [0.2, 1.1], [0.48, 0.95], [0.74, 1.03], [1, 1]]),
  y: way([[0, 0], [0.2, 0], [0.48, -3], [0.74, 0], [1, 0]]),
  earL: turns([[0, 0], [0.2, 12], [0.5, -24], [0.78, 7], [1, 0]]),
  earR: turns([[0, 0], [0.24, -12], [0.58, 24], [0.84, -7], [1, 0]]),
  eyes: way([[0, 1], [0.12, 0.1], [0.34, 0.1], [0.5, 1], [1, 1]]),
};
const BASKET = {
  swing: turns([[0, 0], [0.22, -15], [0.5, 11], [0.76, -6], [1, 0]]),
  face: way([[0, 0], [0.3, -2.6], [0.58, 2.2], [0.82, -1], [1, 0]]), // a beat behind the basket
};
const BOX = {
  cat: way([[0, 0], [0.24, 9], [0.4, 9], [0.68, -4], [0.86, 1], [1, 0]]), // down out of sight, a breath, and up
  sy: way([[0, 1], [0.24, 0.92], [0.62, 1.07], [0.84, 0.98], [1, 1]]),
  sx: way([[0, 1], [0.24, 1.05], [0.62, 0.97], [0.84, 1.01], [1, 1]]),
};
/** Kneading: the pad presses in while the toes spread, twice, the second time softer; the toes one after another. */
const PAD = way([[0, 1], [0.22, 0.84], [0.46, 1.04], [0.68, 0.93], [1, 1]]);
const TOES = [0, 1, 2, 3].map((i) => {
  const d = 0.035 * i;
  return { s: way([[0, 1], [0.2 + d, 1.2], [0.46 + d, 0.95], [0.68 + d, 1.08], [1, 1]]), out: way([[0, 0], [0.2 + d, 1], [0.46 + d, -0.2], [0.68 + d, 0.4], [1, 0]]) };
});
const SPREAD = [
  [-2, -0.6],
  [-0.8, -2],
  [0.8, -2],
  [2, -0.6],
];

/**
 * Tab icons whose *parts* move when the tab is chosen, once and briefly:
 * home: the house squats and springs up, its ears flop after it, it blinks;
 * search (Shopping): the basket swings by its handle and the cat on it looks where it goes;
 * places: the cat ducks into the box and pops up again;
 * cats: the paw kneads, toes spreading.
 */
export function TabIcon({ name, focused, size = 30 }: { name: 'home' | 'search' | 'places' | 'cats'; focused: boolean; size?: number }) {
  const scheme = useTheme();
  const reducedMotion = useReducedMotion();
  const [p] = useState(() => new Animated.Value(1)); // through the move: 1 is at rest
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const L = useMemo(() => tabIconLayers(name, C.catLine, false), [name, scheme]);
  const was = useRef(focused);
  useEffect(() => {
    const chosen = focused && !was.current;
    was.current = focused;
    if (!chosen || reducedMotion) return;
    p.setValue(0);
    const move = Animated.timing(p, { toValue: 1, duration: PLAY[name], easing: Easing.linear, useNativeDriver: NATIVE });
    move.start();
    return () => {
      move.stop();
      p.setValue(1);
    };
  }, [focused, name, p, reducedMotion]);

  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const layers = useMemo(() => Object.fromEntries(Object.entries(L.layers).map(([k, xml]) => [k, <SvgXml key={k} xml={xml} width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} />])), [L, size]);
  const u = size / 48;
  const at = (w: ReturnType<typeof way>) => p.interpolate(w);
  const turn = (w: ReturnType<typeof turns>) => p.interpolate(w);
  /** a way in the icon's own units */
  const by = (w: ReturnType<typeof way>, k = u) => p.interpolate({ inputRange: w.inputRange, outputRange: w.outputRange.map((v) => v * k) });

  // faded as one picture: layer by layer, each part shows through the next
  const box: ViewStyle = { width: size, height: size, opacity: focused ? 1 : MUTED };

  if (name === 'home')
    return (
      <View style={box}>
        <Animated.View style={[fill, { transformOrigin: '50% 86%', transform: [{ translateY: by(HOUSE.y) }, { scaleX: at(HOUSE.sx) }, { scaleY: at(HOUSE.sy) }] }]}>
          <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earL), transform: [{ rotate: turn(HOUSE.earL) }] }]}>{layers.earL}</Animated.View>
          <Animated.View style={[fill, { transformOrigin: pct(L.pivots.earR), transform: [{ rotate: turn(HOUSE.earR) }] }]}>{layers.earR}</Animated.View>
          <View style={fill}>{layers.base}</View>
          <Animated.View style={[fill, { transformOrigin: '50% 54%', transform: [{ scaleY: at(HOUSE.eyes) }] }]}>{layers.eyes}</Animated.View>
        </Animated.View>
      </View>
    );
  if (name === 'search')
    return (
      <View style={box}>
        <Animated.View style={[fill, { transformOrigin: pct(L.pivots.base), transform: [{ rotate: turn(BASKET.swing) }] }]}>
          {layers.base}
          <Animated.View style={[fill, { transform: [{ translateX: by(BASKET.face) }] }]}>{layers.face}</Animated.View>
        </Animated.View>
      </View>
    );
  if (name === 'places')
    return (
      <View style={[box, { overflow: 'hidden' }]}>
        <Animated.View style={[fill, { transform: [{ translateY: by(BOX.cat) }] }]}>{layers.cat}</Animated.View>
        <Animated.View style={[fill, { transformOrigin: '50% 88%', transform: [{ scaleX: at(BOX.sx) }, { scaleY: at(BOX.sy) }] }]}>{layers.box}</Animated.View>
      </View>
    );
  return (
    <View style={box}>
      <Animated.View style={[fill, { transformOrigin: pct(L.pivots.pad), transform: [{ scale: at(PAD) }] }]}>{layers.pad}</Animated.View>
      {(['t1', 't2', 't3', 't4'] as const).map((k, i) => (
        <Animated.View key={k} style={[fill, { transformOrigin: pct(L.pivots[k]), transform: [{ translateX: by(TOES[i].out, SPREAD[i][0] * u) }, { translateY: by(TOES[i].out, SPREAD[i][1] * u) }, { scale: at(TOES[i].s) }] }]}>
          {layers[k]}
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
/** How far the head is down in the button: 0 in full, DOWN with only the ears and the flower over the rim. */
const DOWN = 0.62;

/**
 * The add button: my cat in a round hole with a plus. Pressed, the button squashes like a cushion and the cat ducks;
 * let go, it pops up again, pleased. Left alone it blinks, tilts its head, or sinks to its ears and peeks up again; its
 * face only ever changes while the head is on the move, as a cat's does. It sits in the middle of the tab bar, inside
 * it, so it never covers the list or the buttons at the bottom of a page.
 */
export function CatFab({ onPress, size = 54 }: { onPress: () => void; size?: number }) {
  useTheme();
  const reducedMotion = useReducedMotion();
  const onStage = useOnStage();
  const { data: me } = useMe();
  const [face, setFace] = useState<SpriteName>('face_neutral');
  const [a] = useState(() => ({ pop: new Animated.Value(fabShown ? 1 : 0), squash: new Animated.Value(0), down: new Animated.Value(0), tilt: new Animated.Value(0) }));
  const [clock] = useState(catClock);
  const popUp = useRef<(() => void) | null>(null);
  const box = useRef<ComponentRef<typeof View>>(null);
  const lives = onStage && !reducedMotion;

  useEffect(() => {
    const first = !fabShown;
    fabShown = true;
    if (first && !reducedMotion) t(a.pop, 1, D.enter, EASE.in).start();
    else a.pop.setValue(1);
  }, [a, reducedMotion]);

  useEffect(() => {
    if (!lives) return;
    const spring = (v: Animated.Value, toValue: number, bounce: { stiffness: number; damping: number; mass: number } = SPRING.pop) => Animated.spring(v, { toValue, ...bounce, useNativeDriver: NATIVE });
    const SOFT = { stiffness: 210, damping: 15, mass: 0.9 };
    /** A quick nod, and up again as someone else. */
    const change = async (to: SpriteName, live: () => boolean, tilt = 0) => {
      t(a.down, 0.24, 110, Easing.in(Easing.quad)).start();
      await clock.sleep(110);
      if (!live()) return;
      setFace(to);
      spring(a.down, 0, SOFT).start();
      spring(a.tilt, tilt, SOFT).start();
    };
    const idle = async (wait: number) => {
      const live = clock.start();
      await clock.sleep(wait);
      while (live()) {
        const r = Math.random();
        if (r < 0.3) {
          await change('face_curious', live, 1);
          await clock.sleep(1300 + Math.random() * 900);
          if (!live()) return;
          await change('face_neutral', live);
        } else if (r < 0.5) {
          await change(Math.random() < 0.5 ? 'face_wink' : 'face_happy', live);
          await clock.sleep(950);
          if (!live()) return;
          await change('face_neutral', live);
        } else if (r < 0.75) {
          // sinks to its ears, waits, eyes over the rim, then all of it
          t(a.down, DOWN, 420).start();
          await clock.sleep(420 + 500 + Math.random() * 500);
          if (!live()) return;
          t(a.down, 0.3, 300, Easing.out(Easing.cubic)).start();
          await clock.sleep(300 + 550);
          if (!live()) return;
          setFace('face_happy');
          spring(a.down, 0, SOFT).start();
          await clock.sleep(900);
          if (!live()) return;
          await change('face_neutral', live);
        } // else it only blinks, as every face does
        await clock.sleep(6000 + Math.random() * 7000);
      }
    };
    popUp.current = () => {
      setFace('face_happy');
      spring(a.squash, 0, { stiffness: 420, damping: 12, mass: 0.8 }).start();
      spring(a.down, 0, { stiffness: 320, damping: 13, mass: 0.8 }).start();
      spring(a.tilt, 0).start();
      const live = clock.start();
      clock.sleep(900).then(async () => {
        if (!live()) return;
        await change('face_neutral', live);
        if (live()) idle(6000);
      });
    };
    let held = false;
    let turn = 0; // let go before the answer to where the button is: nothing to do any more
    // in a browser: the first sign of the finger, before the button knows it is a press
    const stop = onTouch((touch) => {
      if (touch.kind !== 'move') turn++;
      const mine = turn;
      if (touch.kind === 'down')
        box.current?.measure((_x: number, _y: number, w: number, h: number, x: number, y: number) => {
          if (mine !== turn || touch.x < x || touch.x > x + w || touch.y < y || touch.y > y + h) return;
          held = true;
          clock.stop();
          t(a.squash, 1, 80, EASE.in).start();
          t(a.down, 0.34, 80, EASE.in).start();
        });
      else if (touch.kind === 'up' && held) {
        held = false;
        popUp.current?.();
      }
    });
    idle(2500 + Math.random() * 3000);
    return () => {
      stop();
      clock.stop();
      popUp.current = null;
      setFace('face_neutral');
      for (const v of [a.squash, a.down, a.tilt]) {
        v.stopAnimation();
        v.setValue(0);
      }
    };
  }, [a, clock, lives]);

  /** On phones the button gives by itself, and the cat answers once it is let go. */
  const press = () => {
    if (NATIVE && lives) {
      a.down.setValue(0.34);
      popUp.current?.();
    }
    onPress();
  };

  const sits = IN_RING[face] ?? { x: 0, y: 0, scale: 1 };
  const plus = size * 0.3;
  // kept between frames: only the views round it move
  const cat = useMemo(
    () =>
      me ? (
        <View style={{ transformOrigin: '50% 90%', transform: [{ translateX: (sits.x * size) / 54 }, { translateY: (sits.y * size) / 54 }, { scale: sits.scale }] }}>
          <CatHead coat={me.coat} size={size * 0.86} face={face} />
        </View>
      ) : null,
    [me, face, size, sits.x, sits.y, sits.scale],
  );
  return (
    <Animated.View style={{ alignItems: 'center', marginTop: -4, opacity: a.pop, transform: [{ scale: a.pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
      <View ref={box} collapsable={false}>
        <Squish onPress={press} sfx="open" accessibilityLabel="Add item" scaleTo={NATIVE ? 0.92 : 1}>
          <Animated.View
            style={{
              transformOrigin: '50% 100%',
              transform: [{ scaleX: a.squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }, { scaleY: a.squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.87] }) }],
            }}
          >
            <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.card, borderWidth: 2.5, borderColor: C.catLine, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
              <Animated.View
                style={{
                  transformOrigin: '50% 100%',
                  transform: [
                    // popping up it stretches its neck: lifted off the rim, the cut edge of its scarf would show
                    { translateY: a.down.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, 0.72 * size] }) },
                    { scaleY: a.down.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.8, 1, 1] }) },
                    { rotate: a.tilt.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-7deg'] }) },
                  ],
                }}
              >
                {cat}
              </Animated.View>
            </View>
            <Animated.View
              style={{
                position: 'absolute',
                right: -2,
                top: -2,
                width: plus,
                height: plus,
                borderRadius: plus / 2,
                backgroundColor: C.card,
                borderWidth: 2,
                borderColor: C.catLine,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: a.squash.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }],
              }}
            >
              <View style={{ position: 'absolute', width: plus * 0.5, height: 3, borderRadius: 2, backgroundColor: C.catLine }} />
              <View style={{ position: 'absolute', width: 3, height: plus * 0.5, borderRadius: 2, backgroundColor: C.catLine }} />
            </Animated.View>
          </Animated.View>
        </Squish>
      </View>
    </Animated.View>
  );
}
