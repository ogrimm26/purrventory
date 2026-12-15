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
 * Petting gets one of the things real cats do: purr with eyes closed, ease
 * into your hand, turn a little circle, or slow-blink back at you.
 * Everything is slow and eased; no doodles fly off the cat.
 * Honours the OS reduce-motion setting.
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

type Behaviour = 'look' | 'slowBlink' | 'groom' | 'knead' | 'yawn' | 'ear' | 'flick' | 'tilt' | 'sigh' | 'dream' | 'mlem';

const MENU: Record<Mood, [Behaviour, number][]> = {
  neutral: [['look', 3], ['slowBlink', 3], ['groom', 2], ['yawn', 1], ['ear', 2], ['tilt', 1]],
  happy: [['knead', 2], ['slowBlink', 3], ['tilt', 1], ['look', 1], ['ear', 1]],
  smug: [['flick', 2], ['look', 2], ['slowBlink', 3], ['ear', 1], ['yawn', 1]],
  shocked: [['look', 3], ['ear', 2], ['flick', 1]],
  sad: [['sigh', 3], ['look', 1], ['ear', 1]],
  sleepy: [['dream', 3], ['mlem', 1], ['ear', 1]],
  love: [['slowBlink', 1]],
};

type PetHow = 'purr' | 'lean' | 'twirl' | 'blink';
const PET_MENU: PetHow[] = ['purr', 'purr', 'lean', 'lean', 'blink', 'twirl'];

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
    turn: new Animated.Value(1),
  }));
  const [frame, setFrame] = useState<Frame>({});
  const [twitch, setTwitch] = useState<'l' | 'r' | undefined>();
  const lastPet = useRef<PetHow | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const L = useMemo(
    () => layersFor(coat, mood, mood, frame, twitch, 0, C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, mood, frame, twitch, scheme],
  );
  const canPaw = L.paws.length > 0;

  // ---- continuous loops: slow breathing and a lazy tail
  useEffect(() => {
    if (!lively) return;
    const breathMs = { sleepy: 2800, sad: 2500, shocked: 900, happy: 1900, smug: 2200, neutral: 2000, love: 1800 }[mood];
    const t = (val: Animated.Value, to: number, ms: number) => Animated.timing(val, { toValue: to, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE });
    const sway = { sleepy: [0.1, -0.05, 3400], sad: [0.06, -0.03, 3200], shocked: [0.25, -0.25, 700], smug: [0.3, -0.25, 3600], happy: [0.4, -0.35, 2600], neutral: [0.3, -0.28, 3000], love: [0.35, -0.3, 2800] }[mood];
    const loops = [
      Animated.loop(Animated.sequence([t(v.breath, 1, breathMs), t(v.breath, 0, breathMs)])),
      Animated.loop(Animated.sequence([t(v.tail, sway[0], sway[2]), t(v.tail, sway[1], sway[2])])),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [lively, mood, v]);

  // ---- behaviours: one at a time, every few seconds
  useEffect(() => {
    if (!lively) return;
    let cancelled = false;
    const ok = () => !cancelled && alive.current;
    const t = (val: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.cubic)) => Animated.timing(val, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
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
        await run(Animated.parallel([t(v.faceX, dir, 520 * fast), t(v.headRot, dir * 0.25, 600 * fast)]));
        await sleep(1100 * fast);
        if (Math.random() < 0.5) {
          await run(Animated.parallel([t(v.faceX, -dir, 800 * fast), t(v.headRot, -dir * 0.25, 860 * fast)]));
          await sleep(900 * fast);
        }
        await run(Animated.parallel([t(v.faceX, 0, 600 * fast), t(v.headRot, 0, 650 * fast)]));
      },
      slowBlink: async () => {
        // the cat "I love you": slow close, hold, slow open; sometimes twice
        await run(t(v.headY, 0.4, 500));
        await face({ blink: true }, 900);
        await run(t(v.headY, 0, 600));
      },
      groom: async () => {
        await run(Animated.parallel([t(v.groom, 1, 520), t(v.headRot, 0.7, 560), t(v.headY, 1, 560)]));
        for (let i = 0; i < 3 && ok(); i++) {
          setFrame({ blep: true, blink: true });
          await run(Animated.parallel([t(v.headY, 1.45, 240), t(v.groom, 0.9, 240)]));
          setFrame({ blink: true });
          await run(Animated.parallel([t(v.headY, 1, 260), t(v.groom, 1, 260)]));
        }
        setFrame({});
        await sleep(300);
        await run(Animated.parallel([t(v.groom, 0, 560), t(v.headRot, 0, 600), t(v.headY, 0, 600)]));
      },
      knead: async () => {
        // making biscuits: eyes half shut, paws alternate, weight shifts with each push
        setFrame({ blink: true });
        for (let i = 0; i < 6 && ok(); i++) {
          const a = i % 2 ? v.pawL : v.pawR;
          await run(Animated.parallel([Animated.sequence([t(a, 0.8, 300), t(a, 0, 300)]), Animated.sequence([t(v.headRot, i % 2 ? -0.18 : 0.18, 300), t(v.headRot, 0, 300)])]));
        }
        setFrame({});
      },
      yawn: async () => {
        await run(Animated.parallel([t(v.headRot, -0.45, 600), t(v.headY, -1, 600)]));
        await face({ yawn: true }, 1200);
        await run(Animated.parallel([t(v.headRot, 0, 500), t(v.headY, 0, 500)]));
        if (Math.random() < 0.5) await ear(Math.random() < 0.5 ? 'l' : 'r');
      },
      ear: async () => {
        await ear(Math.random() < 0.5 ? 'l' : 'r');
        if (Math.random() < 0.35) {
          await sleep(120);
          await ear(Math.random() < 0.5 ? 'l' : 'r');
        }
      },
      flick: async () => {
        // a slow, judgemental swish of the tail tip
        await run(Animated.sequence([t(v.tail, 1, 380), t(v.tail, -0.4, 520), t(v.tail, 0, 600)]));
      },
      tilt: async () => {
        // curious head tilt, ears follow a moment later
        const d = Math.random() < 0.5 ? -1 : 1;
        await run(t(v.headRot, d * 0.9, 650));
        await ear(d < 0 ? 'l' : 'r', 220);
        await sleep(1000);
        await run(t(v.headRot, 0, 700));
      },
      sigh: async () => {
        await run(Animated.parallel([t(v.headY, -0.8, 900), t(v.crouch, -0.4, 900)]));
        await run(Animated.parallel([t(v.headY, 1.4, 1300, Easing.out(Easing.quad)), t(v.crouch, 0.4, 1300), t(v.headRot, 0.4, 1300)]));
        await sleep(600);
        await run(Animated.parallel([t(v.headY, 0, 900), t(v.crouch, 0, 900), t(v.headRot, 0, 900)]));
      },
      dream: async () => {
        await ear(Math.random() < 0.5 ? 'l' : 'r', 140);
        await run(Animated.sequence([t(v.tail, 0.35, 300), t(v.tail, 0, 500)]));
        if (Math.random() < 0.4) await run(Animated.sequence([t(v.headRot, 0.2, 500), t(v.headRot, 0, 700)]));
      },
      mlem: async () => {
        await face({ blep: true }, 1100);
      },
    };

    const loop = async () => {
      await sleep(rand(2000, 4000));
      while (ok()) {
        if (!busy.current) {
          busy.current = true;
          try {
            await behave[pick(mood, canPaw)]();
          } finally {
            busy.current = false;
          }
        }
        await sleep(mood === 'sleepy' ? rand(5000, 9000) : rand(4500, 9000));
      }
    };
    loop();
    return () => {
      cancelled = true;
    };
  }, [lively, mood, canPaw, v]);

  const pet = async () => {
    if (noPet || busy.current) return;
    // never the same reaction twice in a row
    const choices = PET_MENU.filter((h) => h !== lastPet.current && (h !== 'twirl' || !reduce));
    const how = choices[Math.floor(Math.random() * choices.length)];
    lastPet.current = how;
    fx.pet(how);
    onPet?.();
    busy.current = true;
    const t = (val: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.cubic)) => Animated.timing(val, { toValue: to, duration: reduce ? 0 : ms, easing: e, useNativeDriver: NATIVE });
    try {
      if (how === 'purr') {
        // eyes shut, the faintest vibration, tail rises
        setFrame({ blink: true });
        const purr = reduce ? null : Animated.loop(Animated.sequence([t(v.shiver, 1, 38, Easing.linear), t(v.shiver, -1, 38, Easing.linear)]));
        purr?.start();
        await run(Animated.parallel([t(v.tail, 0.7, 700), t(v.headY, 0.4, 700)]));
        await sleep(1100);
        purr?.stop();
        v.shiver.setValue(0);
        await run(Animated.parallel([t(v.tail, 0, 800), t(v.headY, 0, 800)]));
      } else if (how === 'lean') {
        // eases its head into your hand, eyes closing as it goes
        await run(Animated.parallel([t(v.headRot, 1.1, 700), t(v.headY, 0.5, 700), t(v.faceX, 0, 400)]));
        setFrame({ blink: true });
        await run(Animated.sequence([t(v.headRot, 1.3, 700), t(v.headRot, 1.05, 700)]));
        setFrame({});
        await run(Animated.parallel([t(v.headRot, 0, 800), t(v.headY, 0, 800)]));
      } else if (how === 'twirl') {
        // turns around once (seen side-on: flips and back), settling with a tail swish
        await run(Animated.parallel([t(v.turn, -1, 450), t(v.crouch, 0.4, 450)]));
        await run(Animated.parallel([t(v.turn, 1, 450), t(v.crouch, 0, 450), t(v.tail, 0.8, 450)]));
        await run(t(v.tail, 0, 700));
      } else {
        // slow blink back at you
        await run(t(v.headY, 0.4, 500));
        await face({ blink: true }, 1000);
        await run(t(v.headY, 0, 600));
      }
    } finally {
      if (alive.current) setFrame({});
      busy.current = false;
    }
  };
  const face = async (f: Frame, ms: number) => {
    setFrame(f);
    await sleep(ms);
    if (alive.current) setFrame({});
  };

  // ---- geometry → transforms (pivot % == viewBox units, as the viewBox is 0..100)
  const u = size / 100;
  const origin = ([x, y]: [number, number]) => `${x}% ${y}%`;
  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  // each layer is pinned to the full box: stacked siblings would otherwise share
  // the height (web flex-shrinks them), squashing e.g. the head under a scarf
  const layer = (xml: string) => (xml ? <SvgXml xml={xml} width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} /> : null);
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
                { translateX: v.shiver.interpolate({ inputRange: [-1, 1], outputRange: [-0.15 * u, 0.15 * u] }) },
                { scaleX: v.turn },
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
        </Animated.View>
      </View>
    </Pressable>
  );
}
