import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { catLayers, type CatLayers, type Mood } from '@/cats/catSvg';
import { fx } from './feedback';
import { C } from './theme';
import { useTheme } from './settings';

/**
 * A living cat, drawn as stacked layers (tail, body, paws, head, face, doodles)
 * that move independently around real pivots (tail base, neck, paws), with
 * cat behaviours scheduled by mood: breathing, tail sway, look-around, slow
 * blink, grooming with a little blep, kneading, yawn + head shake, curious head
 * tilt, judgemental tail flick, startle crouch, sigh, dream twitches.
 * Petting: leans into the hand, heart eyes, purr shiver, tail up, hearts.
 * Honours the OS reduce-motion setting (still; petting still changes the face).
 */

const NATIVE = Platform.OS !== 'web';
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

interface Frame {
  blink?: boolean;
  yawn?: boolean;
  blep?: boolean;
}

// Layers repeat constantly (boil × frames), so cache the generated strings.
const CACHE = new Map<string, CatLayers>();
function layersFor(coat: string, mood: Mood, pose: Mood, frame: Frame, twitch: 'l' | 'r' | undefined, boil: number, line: string) {
  const key = `${coat}|${mood}|${pose}|${frame.blink ? 1 : 0}${frame.yawn ? 1 : 0}${frame.blep ? 1 : 0}|${twitch ?? ''}|${boil}|${line}`;
  let v = CACHE.get(key);
  if (!v) {
    v = catLayers(coat, { mood, pose, blink: frame.blink, yawn: frame.yawn, blep: frame.blep, twitch, boil, line, uid: key });
    if (CACHE.size > 400) CACHE.clear();
    CACHE.set(key, v);
  }
  return v;
}

type Behaviour = 'look' | 'slowBlink' | 'groom' | 'knead' | 'yawn' | 'ear' | 'flick' | 'quiver' | 'tilt' | 'startle' | 'sigh' | 'dream' | 'mlem';

const MENU: Record<Mood, [Behaviour, number][]> = {
  neutral: [['look', 3], ['slowBlink', 2], ['groom', 2], ['yawn', 1], ['ear', 2], ['flick', 1], ['tilt', 2]],
  happy: [['knead', 3], ['tilt', 2], ['quiver', 2], ['look', 1], ['ear', 1]],
  smug: [['flick', 3], ['look', 2], ['slowBlink', 2], ['ear', 1], ['yawn', 1]],
  shocked: [['look', 3], ['ear', 2], ['startle', 2], ['quiver', 1]],
  sad: [['sigh', 3], ['look', 1], ['ear', 1]],
  sleepy: [['dream', 3], ['mlem', 1], ['ear', 1]],
  love: [['quiver', 1]],
};

function pick(mood: Mood, canPaw: boolean): Behaviour {
  const opts = MENU[mood].filter(([b]) => canPaw || (b !== 'groom' && b !== 'knead'));
  const total = opts.reduce((s, [, w]) => s + w, 0);
  let x = Math.random() * total;
  for (const [b, w] of opts) if ((x -= w) <= 0) return b;
  return opts[0][0];
}

export interface AnimatedCatProps {
  coat: string;
  mood?: Mood;
  size?: number;
  /** Disable tap-to-pet. */
  noPet?: boolean;
  onPet?: () => void;
}

export function AnimatedCat({ coat, mood = 'neutral', size = 96, noPet, onPet }: AnimatedCatProps) {
  const scheme = useTheme();
  const reduce = useReduceMotion();
  const lively = !reduce && size >= 48;
  const [v] = useState(() => ({
    breath: new Animated.Value(0),
    tail: new Animated.Value(0),
    headRot: new Animated.Value(0),
    headY: new Animated.Value(0),
    faceX: new Animated.Value(0),
    pawL: new Animated.Value(0),
    pawR: new Animated.Value(0),
    groom: new Animated.Value(0),
    crouch: new Animated.Value(0),
    shiver: new Animated.Value(0),
    fxA: new Animated.Value(0),
    pop: new Animated.Value(0),
    heart: new Animated.Value(0),
  }));
  const [frame, setFrame] = useState<Frame>({});
  const [twitch, setTwitch] = useState<'l' | 'r' | undefined>();
  const [boil, setBoil] = useState(0);
  const [petted, setPetted] = useState(false);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const shownMood: Mood = petted ? 'love' : mood;
  const L = useMemo(
    () => layersFor(coat, shownMood, mood, frame, twitch, lively && size >= 64 ? boil : 0, C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, shownMood, mood, frame, twitch, boil, lively, size, scheme],
  );
  const canPaw = L.paws.length > 0;

  // ---- continuous loops: breathing, tail sway, doodle animation, line boil
  useEffect(() => {
    if (!lively) return;
    const breathMs = { sleepy: 2600, sad: 2300, shocked: 420, happy: 1500, smug: 1900, neutral: 1700, love: 1200 }[mood];
    const t = (val: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.sin)) => Animated.timing(val, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
    const loops = [
      Animated.loop(Animated.sequence([t(v.breath, 1, breathMs), t(v.breath, 0, breathMs)])),
      mood === 'shocked'
        ? Animated.loop(Animated.sequence([t(v.tail, 0.18, 60, Easing.linear), t(v.tail, -0.18, 60, Easing.linear)]))
        : mood === 'sad'
          ? Animated.loop(Animated.sequence([t(v.tail, 0.08, 2600), t(v.tail, -0.04, 2600)]))
          : Animated.loop(Animated.sequence([t(v.tail, mood === 'sleepy' ? 0.12 : 0.5, mood === 'smug' ? 3200 : 2200), t(v.tail, mood === 'sleepy' ? -0.06 : -0.45, mood === 'smug' ? 3200 : 2200)])),
      Animated.loop(Animated.sequence([t(v.fxA, 1, mood === 'sleepy' ? 2400 : 1100, Easing.inOut(Easing.quad)), t(v.fxA, 0, mood === 'sleepy' ? 0 : 1100)])),
    ];
    loops.forEach((l) => l.start());
    const b = size >= 64 ? setInterval(() => setBoil((x) => (x + 1) % 3), 190) : null;
    return () => {
      loops.forEach((l) => l.stop());
      if (b) clearInterval(b);
    };
  }, [lively, mood, size, v]);

  // ---- behaviours: one at a time, every few seconds
  useEffect(() => {
    if (!lively) return;
    let cancelled = false;
    const ok = () => !cancelled && alive.current;
    const t = (val: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.quad)) => Animated.timing(val, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
    const spring = (val: Animated.Value, to: number) => Animated.spring(val, { toValue: to, friction: 5, tension: 90, useNativeDriver: NATIVE });
    const face = async (f: Frame, ms: number) => {
      if (!ok()) return;
      setFrame(f);
      await sleep(ms);
      if (ok()) setFrame({});
    };
    const ear = async (side: 'l' | 'r', ms = 170) => {
      if (!ok()) return;
      setTwitch(side);
      await sleep(ms);
      if (ok()) setTwitch(undefined);
    };

    const behave: Record<Behaviour, () => Promise<void>> = {
      look: async () => {
        const fast = mood === 'shocked' ? 0.45 : mood === 'sad' ? 1.6 : 1;
        const dir = Math.random() < 0.5 ? -1 : 1;
        await run(Animated.parallel([t(v.faceX, dir, 320 * fast), t(v.headRot, dir * 0.35, 360 * fast)]));
        await sleep(700 * fast);
        await run(Animated.parallel([t(v.faceX, -dir, 520 * fast), t(v.headRot, -dir * 0.35, 560 * fast)]));
        await sleep(600 * fast);
        await run(Animated.parallel([t(v.faceX, 0, 380 * fast), t(v.headRot, 0, 420 * fast)]));
      },
      slowBlink: async () => {
        // the cat "I love you": slow close, hold, slow open; sometimes twice
        await run(t(v.headY, 0.5, 300));
        await face({ blink: true }, 520);
        if (Math.random() < 0.5) {
          await sleep(260);
          await face({ blink: true }, 520);
        }
        await run(t(v.headY, 0, 300));
      },
      groom: async () => {
        await run(Animated.parallel([spring(v.groom, 1), t(v.headRot, 0.9, 380), t(v.headY, 1, 380)]));
        for (let i = 0; i < 3 && ok(); i++) {
          setFrame({ blep: true });
          await run(Animated.parallel([t(v.headY, 1.6, 140), t(v.groom, 0.88, 140)]));
          setFrame({});
          await run(Animated.parallel([t(v.headY, 1, 160), t(v.groom, 1, 160)]));
        }
        await sleep(200);
        await run(Animated.parallel([t(v.groom, 0, 380, Easing.out(Easing.quad)), t(v.headRot, 0, 420), t(v.headY, 0, 420)]));
      },
      knead: async () => {
        // making biscuits: paws alternate, body gives a tiny purr shiver
        const shiver = Animated.loop(Animated.sequence([t(v.shiver, 1, 45, Easing.linear), t(v.shiver, -1, 45, Easing.linear)]));
        shiver.start();
        // weight shifts onto the other side as each paw pushes down
        for (let i = 0; i < 6 && ok(); i++) {
          const a = i % 2 ? v.pawL : v.pawR;
          await run(Animated.parallel([Animated.sequence([t(a, 1, 170), t(a, 0, 170)]), Animated.sequence([t(v.headRot, i % 2 ? -0.3 : 0.3, 170), t(v.headRot, 0, 170)])]));
        }
        shiver.stop();
        v.shiver.setValue(0);
      },
      yawn: async () => {
        await run(Animated.parallel([t(v.headRot, -0.6, 420), t(v.headY, -1.2, 420)]));
        await face({ yawn: true }, 950);
        await run(Animated.parallel([t(v.headRot, 0, 260), t(v.headY, 0, 260)]));
        // little head shake
        for (const d of [0.5, -0.5, 0.3, 0]) await run(t(v.headRot, d, 70, Easing.linear));
        if (Math.random() < 0.6) await ear(Math.random() < 0.5 ? 'l' : 'r');
      },
      ear: async () => {
        await ear(Math.random() < 0.5 ? 'l' : 'r');
        if (Math.random() < 0.35) {
          await sleep(120);
          await ear(Math.random() < 0.5 ? 'l' : 'r');
        }
      },
      flick: async () => {
        await run(Animated.sequence([t(v.tail, 1.6, 110, Easing.out(Easing.quad)), t(v.tail, -0.7, 170), t(v.tail, 0, 340)]));
      },
      quiver: async () => {
        for (let i = 0; i < 7 && ok(); i++) await run(t(v.tail, i % 2 ? 0.3 : -0.3, 55, Easing.linear));
        await run(t(v.tail, 0, 150));
      },
      tilt: async () => {
        // curious head tilt, ears follow a moment later
        const d = Math.random() < 0.5 ? -1 : 1;
        await run(spring(v.headRot, d * 1.2));
        await sleep(160);
        await ear(d < 0 ? 'l' : 'r', 200);
        await sleep(800);
        await run(spring(v.headRot, 0));
      },
      startle: async () => {
        await run(Animated.parallel([t(v.crouch, 1, 160, Easing.out(Easing.quad)), t(v.headY, 1.5, 160)]));
        await ear('l', 120);
        await sleep(240);
        await run(Animated.parallel([spring(v.crouch, 0), spring(v.headY, 0)]));
      },
      sigh: async () => {
        await run(Animated.parallel([t(v.headY, -0.8, 900), t(v.crouch, -0.4, 900)]));
        await run(Animated.parallel([t(v.headY, 1.4, 1300, Easing.out(Easing.quad)), t(v.crouch, 0.4, 1300), t(v.headRot, 0.4, 1300)]));
        await sleep(600);
        await run(Animated.parallel([t(v.headY, 0, 900), t(v.crouch, 0, 900), t(v.headRot, 0, 900)]));
      },
      dream: async () => {
        await ear(Math.random() < 0.5 ? 'l' : 'r', 140);
        await run(Animated.sequence([t(v.tail, 0.5, 120), t(v.tail, 0, 260)]));
        if (Math.random() < 0.4) await run(Animated.sequence([t(v.headRot, 0.25, 200), t(v.headRot, 0, 400)]));
      },
      mlem: async () => {
        await face({ blep: true }, 1100);
      },
    };

    const loop = async () => {
      await sleep(rand(1200, 2600));
      while (ok()) {
        if (!busy.current) {
          busy.current = true;
          try {
            await behave[pick(mood, canPaw)]();
          } finally {
            busy.current = false;
          }
        }
        await sleep(mood === 'sleepy' ? rand(3500, 7000) : rand(2600, 5600));
      }
    };
    loop();
    return () => {
      cancelled = true;
    };
  }, [lively, mood, canPaw, v]);

  const pet = async () => {
    if (noPet) return;
    fx.pet();
    onPet?.();
    setPetted(true);
    v.heart.setValue(0);
    if (reduce) {
      await sleep(1100);
      setPetted(false);
      return;
    }
    busy.current = true;
    const t = (val: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.quad)) => Animated.timing(val, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
    const shiver = Animated.loop(Animated.sequence([t(v.shiver, 1, 40, Easing.linear), t(v.shiver, -1, 40, Easing.linear)]));
    shiver.start();
    await run(
      Animated.parallel([
        Animated.spring(v.pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: NATIVE }),
        Animated.spring(v.headRot, { toValue: 1.4, friction: 5, tension: 80, useNativeDriver: NATIVE }), // lean into the hand
        t(v.faceX, 0, 150),
        t(v.tail, 0.8, 300),
        t(v.heart, 1, 1100, Easing.out(Easing.quad)),
      ]),
    );
    await sleep(350);
    shiver.stop();
    v.shiver.setValue(0);
    await run(Animated.parallel([t(v.pop, 0, 260), Animated.spring(v.headRot, { toValue: 0, friction: 6, useNativeDriver: NATIVE }), t(v.tail, 0, 400)]));
    if (alive.current) setPetted(false);
    busy.current = false;
  };

  // ---- geometry → transforms (pivot % == viewBox units, as the viewBox is 0..100)
  const u = size / 100;
  const origin = ([x, y]: [number, number]) => `${x}% ${y}%`;
  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  const layer = (xml: string) => (xml ? <SvgXml xml={xml} width={size} height={size} /> : null);
  const deg = (val: Animated.Value, k: number) => val.interpolate({ inputRange: [-2, 2], outputRange: [`${-2 * k}deg`, `${2 * k}deg`] });
  const lift = (val: Animated.Value, k: number) => val.interpolate({ inputRange: [-2, 2], outputRange: [-2 * k * u, 2 * k * u] });
  const breathY = v.breath.interpolate({ inputRange: [0, 1], outputRange: [0, -1.1 * u] });

  const pawView = (p: string, i: number) => {
    const own = i === 0 ? v.pawL : v.pawR;
    const grooming = i === L.paws.length - 1;
    return (
      <Animated.View
        key={i}
        pointerEvents="none"
        style={[
          fill,
          {
            // the grooming paw leaves the floor (and reappears as the raised mitten)
            opacity: grooming ? v.groom.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0, 0] }) : 1,
            transform: [
              { translateY: own.interpolate({ inputRange: [0, 1], outputRange: [0, -5.5 * u] }) },
              ...(grooming ? [{ translateY: v.groom.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, -3 * u, -3 * u] }) }] : []),
            ],
          },
        ]}
      >
        {layer(p)}
      </Animated.View>
    );
  };
  const pawFrom = L.paws.length ? L.pivot.paws[L.paws.length - 1][1] - L.pivot.groomPaw[1] : 0;
  const groomPawView = L.groomPaw ? (
    <Animated.View
      pointerEvents="none"
      style={[
        fill,
        {
          opacity: v.groom.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
          transformOrigin: origin(L.pivot.groomPaw),
          transform: [
            { translateY: v.groom.interpolate({ inputRange: [0, 1], outputRange: [pawFrom * u, 0] }) },
            { rotate: v.groom.interpolate({ inputRange: [0, 0.88, 1], outputRange: ['20deg', '-6deg', '0deg'] }) },
          ],
        },
      ]}
    >
      {layer(L.groomPaw)}
    </Animated.View>
  ) : null;

  const tailView = (
    <Animated.View style={[fill, { transformOrigin: origin(L.pivot.tail), transform: [{ rotate: deg(v.tail, L.tailFront ? 4 : 9) }] }]}>{layer(L.tail)}</Animated.View>
  );

  return (
    <Pressable onPress={pet} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? undefined : 'Pet the cat'}>
      <View style={{ width: size, height: size }}>
        <Animated.View
          style={[
            fill,
            {
              transformOrigin: '50% 92%',
              transform: [
                { translateX: v.shiver.interpolate({ inputRange: [-1, 1], outputRange: [-0.35 * u, 0.35 * u] }) },
                { scale: v.pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
              ],
            },
          ]}
        >
          {!L.tailFront ? tailView : null}
          {/* body breathes from the floor up and squashes when crouching */}
          <Animated.View
            style={[
              fill,
              {
                transformOrigin: '50% 92%',
                transform: [
                  { scaleY: Animated.add(v.breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }), v.crouch.interpolate({ inputRange: [-1, 1], outputRange: [0.04, -0.08] })) },
                  { scaleX: v.crouch.interpolate({ inputRange: [-1, 1], outputRange: [0.99, 1.04] }) },
                ],
              },
            ]}
          >
            {layer(L.body)}
          </Animated.View>
          {L.paws.map((p, i) => pawView(p, i))}
          {L.tailFront ? tailView : null}
          {/* head group: rotates about the neck, rides on the breath */}
          <Animated.View
            style={[
              fill,
              {
                transformOrigin: origin(L.pivot.neck),
                transform: [{ translateY: Animated.add(breathY, lift(v.headY, 1.6)) }, { rotate: deg(v.headRot, 7) }],
              },
            ]}
          >
            {layer(L.neck)}
            {layer(L.head)}
            {/* the face drifts a little ahead of the head when looking around */}
            <Animated.View style={[fill, { transform: [{ translateX: lift(v.faceX, 2.4) }] }]}>{layer(L.face)}</Animated.View>
          </Animated.View>
          {/* while grooming, the raised paw sits above the face, beside the mouth */}
          {groomPawView}
          {/* mood doodles: twinkle, float, drip */}
          <Animated.View
            style={[
              fill,
              {
                opacity: v.fxA.interpolate({ inputRange: [0, 1], outputRange: mood === 'sleepy' ? [1, 0.15] : [0.65, 1] }),
                transform: [
                  { translateY: v.fxA.interpolate({ inputRange: [0, 1], outputRange: mood === 'sleepy' ? [0, -7 * u] : mood === 'sad' ? [0, 1.5 * u] : [0, -1 * u] }) },
                  { translateX: mood === 'shocked' ? v.fxA.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.8 * u, 0] }) : 0 },
                ],
              },
            ]}
          >
            {layer(L.fx)}
          </Animated.View>
        </Animated.View>
        {petted && !reduce
          ? [0, 1].map((k) => (
              <Animated.Text
                key={k}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: size * (k ? 0.22 : 0.04),
                  [k ? 'left' : 'right']: size * 0.04,
                  fontSize: size * (k ? 0.15 : 0.22),
                  color: k ? '#FF8FB1' : '#FF6B8A',
                  opacity: v.heart.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [{ translateY: v.heart.interpolate({ inputRange: [0, 1], outputRange: [0, -size * (k ? 0.35 : 0.45)] }) }],
                }}
              >
                ♥
              </Animated.Text>
            ))
          : null}
      </View>
    </Pressable>
  );
}
