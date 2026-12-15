import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { catLayers, type CatLayers, type Mood } from '@/cats/catSvg';
import { fx } from './feedback';
import { C } from './theme';
import { useTheme } from './settings';

/**
 * A living cat on a 2.5D rig.
 *
 * The drawing is cut into pieces at different depths (ears behind, then head,
 * cheeks, eyes, and the nose/mouth in front). Turning the head slides each
 * depth by a different amount, so the face seems to turn in space rather than
 * slide like paper. The tail is three jointed pieces that bend in a wave from
 * base to tip; the body breathes with volume (taller ↔ narrower).
 *
 * Every motion is a spring that keeps its velocity when retargeted: moves
 * start with a small wind-up, overshoot a touch and settle, and consecutive
 * moves overlap instead of stopping dead. Blinks, yawns and the tongue are
 * scale/fade changes on their own layers, so nothing is redrawn while moving.
 * Honours the OS reduce-motion setting.
 */

const NATIVE = Platform.OS !== 'web';
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));

// Spring characters (stiffness k, damping c; ζ = c / 2√k).
type Feel = { stiffness: number; damping: number; mass?: number };
const HEAD: Feel = { stiffness: 110, damping: 13 }; // ζ≈0.62: a soft overshoot, then settles
const SOFT: Feel = { stiffness: 55, damping: 12.5 }; // ζ≈0.84: slow and heavy
const BODY: Feel = { stiffness: 70, damping: 14 }; // ζ≈0.84
const EAR: Feel = { stiffness: 420, damping: 15 }; // ζ≈0.37: a quick flick that rings a little
const PAW: Feel = { stiffness: 160, damping: 17 };
const TAIL: Feel = { stiffness: 90, damping: 9 }; // ζ≈0.47: whippy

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

// The layer strings depend only on coat, mood and ink colour.
const CACHE = new Map<string, CatLayers>();
function layersFor(coat: string, mood: Mood, line: string) {
  const key = `${coat}|${mood}|${line}`;
  let v = CACHE.get(key);
  if (!v) {
    v = catLayers(coat, { mood, pose: mood, line, uid: key });
    if (CACHE.size > 120) CACHE.clear();
    CACHE.set(key, v);
  }
  return v;
}

type Behaviour = 'look' | 'slowBlink' | 'groom' | 'knead' | 'yawn' | 'ear' | 'flick' | 'tilt' | 'sigh' | 'dream' | 'mlem';

const MENU: Record<Mood, [Behaviour, number][]> = {
  neutral: [['look', 4], ['slowBlink', 2], ['groom', 2], ['yawn', 1], ['ear', 2], ['tilt', 2], ['flick', 1]],
  happy: [['knead', 2], ['slowBlink', 2], ['tilt', 2], ['look', 2], ['ear', 1]],
  smug: [['flick', 3], ['look', 2], ['slowBlink', 3], ['ear', 1], ['yawn', 1]],
  shocked: [['look', 3], ['ear', 3], ['flick', 1]],
  sad: [['sigh', 3], ['look', 1], ['ear', 1]],
  sleepy: [['dream', 3], ['mlem', 1], ['ear', 1]],
  love: [['slowBlink', 1]],
};

type PetHow = 'purr' | 'lean' | 'bonk' | 'blink';
const PET_MENU: PetHow[] = ['purr', 'purr', 'lean', 'lean', 'bonk', 'blink'];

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
  const [v] = useState(() => {
    const val = (x = 0) => new Animated.Value(x);
    return {
      breath: val(),
      look: val(), // −1 … 1: head turned left … right
      tilt: val(), // −1 … 1: ±10°
      headY: val(), // + is down
      crouch: val(),
      earL: val(), // + rotates outward/back
      earR: val(),
      eye: val(1), // 1 open … 0 shut
      squint: val(),
      yawn: val(),
      tongue: val(),
      pawL: val(),
      pawR: val(),
      groom: val(),
      shiver: val(),
      bonk: val(),
      sway: [val(), val(), val()], // tail idle wave per joint
      flick: [val(), val(), val()], // tail flick per joint (springs, staggered)
    };
  });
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
    () => layersFor(coat, mood, C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, mood, scheme],
  );
  const R = L.rig;
  const canPaw = L.paws.length > 0;
  const canBlink = !!R.eyesClosed;

  // ---- continuous: breathing, a lazy wave down the tail
  useEffect(() => {
    if (!lively) return;
    const sine = (val: Animated.Value, to: number, ms: number) => Animated.timing(val, { toValue: to, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE });
    const breathMs = { sleepy: 2800, sad: 2500, shocked: 1000, happy: 1900, smug: 2300, neutral: 2100, love: 1800 }[mood];
    const [amp, period] = (
      { sleepy: [0.15, 3600], sad: [0.12, 3400], shocked: [0.5, 900], smug: [0.45, 3800], happy: [0.7, 2600], neutral: [0.55, 3000], love: [0.6, 2800] } as const
    )[mood];
    const loops = [Animated.loop(Animated.sequence([sine(v.breath, 1, breathMs), sine(v.breath, 0, breathMs)]))];
    v.sway.forEach((s, i) => {
      // each joint lags the one before it, so a wave travels to the tip
      s.setValue(-amp);
      loops.push(Animated.sequence([Animated.delay(i * period * 0.12), Animated.loop(Animated.sequence([sine(s, amp, period), sine(s, -amp, period)]))]));
    });
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [lively, mood, v]);

  // ---- behaviours
  useEffect(() => {
    if (!lively) return;
    let cancelled = false;
    const ok = () => !cancelled && alive.current;
    const go = (val: Animated.Value, to: number, feel: Feel = HEAD) => Animated.spring(val, { toValue: to, ...feel, useNativeDriver: NATIVE }).start();
    const ease = (val: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.cubic)) => run(Animated.timing(val, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE }));
    const wait = (ms: number) => sleep(ms);
    const flickTail = (k = 1) => v.flick.forEach((f, i) => setTimeout(() => ok() && (go(f, k, TAIL), setTimeout(() => ok() && go(f, 0, TAIL), 260)), i * 70));

    const behave: Record<Behaviour, () => Promise<void>> = {
      look: async () => {
        const slow = mood === 'sad' ? 1.6 : mood === 'shocked' ? 0.6 : 1;
        const d = Math.random() < 0.5 ? -1 : 1;
        go(v.look, -0.12 * d, SOFT); // wind-up: a tiny glance the other way
        await wait(140 * slow);
        go(v.look, 0.9 * d);
        go(v.tilt, 0.15 * d, SOFT);
        go(v.earL, d < 0 ? -0.25 : 0.15, SOFT);
        go(v.earR, d > 0 ? -0.25 : 0.15, SOFT);
        await wait(rand(1100, 1900) * slow);
        if (Math.random() < 0.45 && ok()) {
          go(v.look, -0.8 * d);
          go(v.tilt, -0.1 * d, SOFT);
          go(v.earL, d > 0 ? -0.25 : 0.15, SOFT);
          go(v.earR, d < 0 ? -0.25 : 0.15, SOFT);
          await wait(rand(900, 1500) * slow);
        }
        go(v.look, 0);
        go(v.tilt, 0, SOFT);
        go(v.earL, 0, SOFT);
        go(v.earR, 0, SOFT);
        await wait(700);
      },
      slowBlink: async () => {
        if (!canBlink) return;
        go(v.headY, 0.45, SOFT);
        go(v.tilt, Math.random() < 0.5 ? -0.12 : 0.12, SOFT);
        await ease(v.eye, 0, 420);
        await wait(650);
        await ease(v.eye, 1, 560, Easing.out(Easing.cubic));
        go(v.headY, 0, SOFT);
        go(v.tilt, 0, SOFT);
        await wait(500);
      },
      groom: async () => {
        go(v.headY, -0.25, SOFT); // wind-up: head lifts before going down to the paw
        await wait(180);
        go(v.groom, 1, PAW);
        go(v.tilt, 0.65);
        go(v.headY, 1);
        go(v.look, 0.25, SOFT);
        if (canBlink) ease(v.eye, 0.35, 300);
        await wait(450);
        for (let i = 0; i < 3 && ok(); i++) {
          go(v.tongue, 1, PAW);
          go(v.headY, 1.45, PAW);
          go(v.groom, 0.88, PAW);
          await wait(230);
          go(v.tongue, 0, PAW);
          go(v.headY, 1, PAW);
          go(v.groom, 1, PAW);
          await wait(300);
        }
        go(v.groom, 0, BODY);
        go(v.tilt, 0, SOFT);
        go(v.headY, 0, SOFT);
        go(v.look, 0, SOFT);
        if (canBlink) ease(v.eye, 1, 400);
        await wait(700);
      },
      knead: async () => {
        // making biscuits: eyes half shut, paws alternate, head bobs with each push
        if (canBlink) ease(v.eye, 0.35, 400);
        for (let i = 0; i < 6 && ok(); i++) {
          const a = i % 2 ? v.pawL : v.pawR;
          go(a, 0.85, PAW);
          go(v.tilt, i % 2 ? -0.12 : 0.12, SOFT);
          go(v.headY, 0.25, PAW);
          await wait(260);
          go(a, 0, PAW);
          go(v.headY, 0, PAW);
          await wait(220);
        }
        go(v.tilt, 0, SOFT);
        if (canBlink) ease(v.eye, 1, 400);
        await wait(500);
      },
      yawn: async () => {
        go(v.headY, 0.4, SOFT); // wind-up: dip
        await wait(260);
        go(v.headY, -1.1, SOFT);
        go(v.tilt, -0.4, SOFT);
        go(v.earL, 0.7, SOFT);
        go(v.earR, 0.7, SOFT);
        ease(v.squint, 1, 300);
        await ease(v.yawn, 1, 560, Easing.out(Easing.cubic));
        await wait(650);
        ease(v.squint, 0, 300);
        await ease(v.yawn, 0, 320, Easing.in(Easing.quad));
        go(v.headY, 0.15);
        go(v.tilt, 0);
        go(v.earL, 0, EAR);
        go(v.earR, 0, EAR);
        await wait(300);
        go(v.headY, 0, SOFT);
        await wait(500);
      },
      ear: async () => {
        const e = Math.random() < 0.5 ? v.earL : v.earR;
        go(e, 1, EAR);
        await wait(120);
        go(e, 0, EAR);
        if (Math.random() < 0.35) {
          await wait(260);
          go(e, 0.8, EAR);
          await wait(110);
          go(e, 0, EAR);
        }
        await wait(500);
      },
      flick: async () => {
        flickTail(mood === 'smug' ? 1.4 : 1);
        await wait(900);
      },
      tilt: async () => {
        const d = Math.random() < 0.5 ? -1 : 1;
        go(v.tilt, -0.12 * d, SOFT); // wind-up
        await wait(150);
        go(v.tilt, 1 * d);
        go(v.look, 0.2 * d, SOFT);
        go(d < 0 ? v.earR : v.earL, -0.3, EAR); // the high ear perks
        await wait(rand(1100, 1600));
        go(v.tilt, 0);
        go(v.look, 0, SOFT);
        go(v.earL, 0, SOFT);
        go(v.earR, 0, SOFT);
        await wait(700);
      },
      sigh: async () => {
        go(v.headY, -0.6, SOFT);
        go(v.crouch, -0.4, SOFT);
        await wait(900);
        go(v.headY, 1.3, SOFT);
        go(v.crouch, 0.45, SOFT);
        go(v.tilt, 0.35, SOFT);
        if (canBlink) ease(v.eye, 0.5, 700);
        await wait(1500);
        go(v.headY, 0, SOFT);
        go(v.crouch, 0, SOFT);
        go(v.tilt, 0, SOFT);
        if (canBlink) ease(v.eye, 1, 700);
        await wait(900);
      },
      dream: async () => {
        const e = Math.random() < 0.5 ? v.earL : v.earR;
        go(e, 0.6, EAR);
        await wait(110);
        go(e, 0, EAR);
        if (Math.random() < 0.5) flickTail(0.4);
        if (Math.random() < 0.4) {
          go(v.tilt, 0.2, SOFT);
          await wait(800);
          go(v.tilt, 0, SOFT);
        }
        await wait(600);
      },
      mlem: async () => {
        go(v.tongue, 1, PAW);
        await wait(rand(500, 900));
        go(v.tongue, 0, PAW);
        await wait(400);
      },
    };

    // little unscheduled blinks between behaviours
    const blinker = async () => {
      while (ok()) {
        await sleep(rand(2800, 6500));
        if (!ok() || busy.current || !canBlink) continue;
        await ease(v.eye, 0, 75, Easing.in(Easing.quad));
        await ease(v.eye, 1, 140, Easing.out(Easing.quad));
      }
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
        await sleep(mood === 'sleepy' ? rand(5000, 9000) : rand(3500, 7500));
      }
    };
    loop();
    blinker();
    return () => {
      cancelled = true;
    };
  }, [lively, mood, canPaw, canBlink, v]);

  const pet = async () => {
    if (noPet || busy.current) return;
    const choices = PET_MENU.filter((h) => h !== lastPet.current && (canBlink || (h !== 'blink' && h !== 'purr')));
    const how = choices[Math.floor(Math.random() * choices.length)] ?? 'lean';
    lastPet.current = how;
    fx.pet(how);
    onPet?.();
    if (reduce) return;
    busy.current = true;
    const go = (val: Animated.Value, to: number, feel: Feel = HEAD) => Animated.spring(val, { toValue: to, ...feel, useNativeDriver: NATIVE }).start();
    const ease = (val: Animated.Value, to: number, ms: number) => run(Animated.timing(val, { toValue: to, duration: ms, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE }));
    try {
      if (how === 'purr') {
        // eyes melt shut, the faintest vibration, tail rises and curls
        const purr = Animated.loop(
          Animated.sequence([
            Animated.timing(v.shiver, { toValue: 1, duration: 40, easing: Easing.linear, useNativeDriver: NATIVE }),
            Animated.timing(v.shiver, { toValue: -1, duration: 40, easing: Easing.linear, useNativeDriver: NATIVE }),
          ]),
        );
        purr.start();
        go(v.headY, 0.35, SOFT);
        go(v.tilt, 0.25, SOFT);
        v.flick.forEach((f, i) => go(f, 0.9 + i * 0.1, SOFT));
        await ease(v.eye, 0, 500);
        await sleep(1300);
        purr.stop();
        v.shiver.setValue(0);
        go(v.headY, 0, SOFT);
        go(v.tilt, 0, SOFT);
        v.flick.forEach((f) => go(f, 0, SOFT));
        await ease(v.eye, 1, 500);
      } else if (how === 'lean') {
        // eases its cheek into your hand, eyes closing as it goes
        go(v.tilt, -0.15, SOFT); // wind-up
        await sleep(160);
        go(v.tilt, 1.1);
        go(v.look, 0.35, SOFT);
        go(v.headY, 0.45, SOFT);
        go(v.earR, 0.35, SOFT);
        if (canBlink) ease(v.eye, 0.1, 600);
        await sleep(900);
        go(v.tilt, 1.35, SOFT); // rubs a little further
        await sleep(700);
        go(v.tilt, 0);
        go(v.look, 0, SOFT);
        go(v.headY, 0, SOFT);
        go(v.earR, 0, SOFT);
        if (canBlink) ease(v.eye, 1, 500);
        await sleep(700);
      } else if (how === 'bonk') {
        // a head-bonk: dips, then pushes up into your hand
        go(v.headY, 0.7, SOFT);
        go(v.earL, 0.4, SOFT);
        go(v.earR, 0.4, SOFT);
        if (canBlink) ease(v.eye, 0.2, 250);
        await sleep(280);
        go(v.headY, -0.9);
        go(v.bonk, 1);
        await sleep(450);
        go(v.bonk, 0, SOFT);
        go(v.headY, 0, SOFT);
        go(v.earL, 0, EAR);
        go(v.earR, 0, EAR);
        if (canBlink) ease(v.eye, 1, 400);
        await sleep(700);
      } else {
        // slow blink back at you
        go(v.headY, 0.45, SOFT);
        await ease(v.eye, 0, 450);
        await sleep(650);
        await ease(v.eye, 1, 600);
        go(v.headY, 0, SOFT);
        await sleep(400);
      }
    } finally {
      busy.current = false;
    }
  };

  // ---- geometry → transforms (a pivot's % equals its viewBox units, as the viewBox is 0..100)
  const u = size / 100;
  const origin = ([x, y]: [number, number]) => `${x}% ${y}%`;
  const fill: ViewStyle = { position: 'absolute', left: 0, top: 0, width: size, height: size };
  // each layer is pinned to the full box (stacked siblings would otherwise share the height on web)
  const svg = (xml: string) => (xml ? <SvgXml xml={xml} width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }} /> : null);
  const lr = (val: Animated.Value, k: number) => val.interpolate({ inputRange: [-1, 1], outputRange: [-k * u, k * u] });
  const deg = (val: Animated.Value, k: number) => val.interpolate({ inputRange: [-2, 2], outputRange: [`${-2 * k}deg`, `${2 * k}deg`] });
  const breathY = v.breath.interpolate({ inputRange: [0, 1], outputRange: [0, -1.1 * u] });

  // tail: three nested pieces, each turning about its own joint (so the bend accumulates to the tip)
  const tailChain = (pieces: string[]) => {
    const amp = L.tailFront ? [3, 5, 8] : [5, 8, 12];
    const flickAmp = L.tailFront ? [6, 9, 12] : [9, 14, 18];
    const build = (i: number): ReactNode =>
      i >= pieces.length ? null : (
        <Animated.View
          style={[
            fill,
            {
              transformOrigin: origin(R.pivots.tailJoints[i]),
              transform: [{ rotate: Animated.add(Animated.multiply(v.sway[i], amp[i] / 10), Animated.multiply(v.flick[i], flickAmp[i] / 10)).interpolate({ inputRange: [-10, 10], outputRange: ['-100deg', '100deg'] }) }],
            },
          ]}
        >
          {svg(pieces[i])}
          {build(i + 1)}
        </Animated.View>
      );
    return build(0);
  };
  const tail = (
    <>
      {tailChain(R.tailSegs)}
      {tailChain(R.tailInks)}
    </>
  );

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
            opacity: grooming ? v.groom.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0, 0], extrapolate: 'clamp' }) : 1,
            transform: [{ translateY: own.interpolate({ inputRange: [0, 1], outputRange: [0, -5.5 * u] }) }, { translateX: lr(v.look, 0.4) }],
          },
        ]}
      >
        {svg(p)}
      </Animated.View>
    );
  };
  const pawFrom = L.paws.length ? L.pivot.paws[L.paws.length - 1][1] - L.pivot.groomPaw[1] : 0;

  // eyes: open lids squash shut, then the closed arcs take over; a yawn swaps in squeezed eyes
  const notSquint = v.squint.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const openShown = canBlink ? v.eye.interpolate({ inputRange: [0, 0.16, 0.22, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' }) : 1;
  const closedShown = v.eye.interpolate({ inputRange: [0, 0.16, 0.22, 1], outputRange: [1, 1, 0, 0], extrapolate: 'clamp' });

  return (
    <Pressable onPress={pet} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? undefined : 'Pet the cat'}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={[fill, { transform: [{ translateX: v.shiver.interpolate({ inputRange: [-1, 1], outputRange: [-0.15 * u, 0.15 * u] }) }] }]}>
          {!L.tailFront ? tail : null}
          {/* body: breathes with volume, leans a touch with the head */}
          <Animated.View
            style={[
              fill,
              {
                transformOrigin: '50% 92%',
                transform: [
                  { translateX: lr(v.look, 0.5) },
                  { skewX: v.look.interpolate({ inputRange: [-1, 1], outputRange: ['2deg', '-2deg'] }) },
                  { scaleY: Animated.add(v.breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }), v.crouch.interpolate({ inputRange: [-1, 1], outputRange: [0.04, -0.07] })) },
                  { scaleX: Animated.add(v.breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.992] }), v.crouch.interpolate({ inputRange: [-1, 1], outputRange: [-0.015, 0.035] })) },
                ],
              },
            ]}
          >
            {svg(L.body)}
          </Animated.View>
          {L.paws.map((p, i) => pawView(p, i))}
          {L.tailFront ? tail : null}
          {/* head: turns about the neck, rides the breath; inside, depth layers parallax */}
          <Animated.View
            style={[
              fill,
              {
                transformOrigin: origin(L.pivot.neck),
                transform: [
                  { translateY: Animated.add(Animated.add(breathY, v.headY.interpolate({ inputRange: [-2, 2], outputRange: [-3.2 * u, 3.2 * u] })), v.crouch.interpolate({ inputRange: [-1, 1], outputRange: [-1.5 * u, 2.5 * u] })) },
                  { translateX: lr(v.look, 1.1) },
                  { rotate: deg(v.tilt, 10) },
                  { scale: v.bonk.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
                ],
              },
            ]}
          >
            {svg(L.neck)}
            {(['earL', 'earR'] as const).map((k) => (
              <Animated.View
                key={k}
                style={[
                  fill,
                  {
                    transformOrigin: origin(R.pivots[k]),
                    transform: [
                      { translateX: lr(v.look, -2) }, // the back of the head moves against the turn
                      { rotate: v[k].interpolate({ inputRange: [-1, 1], outputRange: k === 'earL' ? ['18deg', '-18deg'] : ['-18deg', '18deg'] }) },
                    ],
                  },
                ]}
              >
                {svg(R[k])}
              </Animated.View>
            ))}
            <Animated.View
              style={[
                fill,
                {
                  transformOrigin: origin(L.pivot.face),
                  transform: [{ translateX: lr(v.look, 0.8) }, { scaleX: v.look.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.95, 1, 0.95] }) }],
                },
              ]}
            >
              {svg(R.headOnly)}
            </Animated.View>
            <Animated.View style={[fill, { transform: [{ translateX: lr(v.look, 3.0) }] }]}>{svg(R.cheeks)}</Animated.View>
            {/* eyes */}
            <Animated.View style={[fill, { transform: [{ translateX: lr(v.look, 3.9) }] }]}>
              <Animated.View
                style={[
                  fill,
                  {
                    opacity: Animated.multiply(openShown, notSquint),
                    transformOrigin: origin(R.pivots.eyes),
                    transform: [{ scaleY: canBlink ? v.eye.interpolate({ inputRange: [0, 1], outputRange: [0.08, 1] }) : 1 }],
                  },
                ]}
              >
                {svg(R.eyesOpen)}
              </Animated.View>
              {canBlink ? <Animated.View style={[fill, { opacity: Animated.multiply(closedShown, notSquint) }]}>{svg(R.eyesClosed)}</Animated.View> : null}
              <Animated.View style={[fill, { opacity: v.squint }]}>{svg(R.eyesSquint)}</Animated.View>
            </Animated.View>
            {/* nose & mouth sit furthest forward */}
            <Animated.View style={[fill, { transform: [{ translateX: lr(v.look, 4.8) }] }]}>
              <Animated.View style={[fill, { opacity: v.yawn.interpolate({ inputRange: [0, 0.25], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>{svg(R.muzzle)}</Animated.View>
              <Animated.View
                style={[
                  fill,
                  {
                    opacity: v.yawn.interpolate({ inputRange: [0, 0.08], outputRange: [0, 1], extrapolate: 'clamp' }),
                    transformOrigin: origin(R.pivots.mouth),
                    transform: [{ scaleY: v.yawn.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1] }) }, { scaleX: v.yawn.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
                  },
                ]}
              >
                {svg(R.yawnMouth)}
              </Animated.View>
              <Animated.View
                style={[
                  fill,
                  {
                    opacity: v.tongue.interpolate({ inputRange: [0, 0.1], outputRange: [0, 1], extrapolate: 'clamp' }),
                    transformOrigin: origin(R.pivots.mouth),
                    transform: [{ scaleY: v.tongue.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) }],
                  },
                ]}
              >
                {svg(R.tongue)}
              </Animated.View>
            </Animated.View>
          </Animated.View>
          {/* while grooming, the raised paw comes up beside the mouth */}
          {L.groomPaw ? (
            <Animated.View
              pointerEvents="none"
              style={[
                fill,
                {
                  opacity: v.groom.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
                  transformOrigin: origin(L.pivot.groomPaw),
                  transform: [
                    { translateY: v.groom.interpolate({ inputRange: [0, 1], outputRange: [pawFrom * u, 0] }) },
                    { translateX: lr(v.look, 3.6) },
                    { rotate: v.groom.interpolate({ inputRange: [0, 0.88, 1], outputRange: ['20deg', '-6deg', '0deg'] }) },
                  ],
                },
              ]}
            >
              {svg(L.groomPaw)}
            </Animated.View>
          ) : null}
        </Animated.View>
      </View>
    </Pressable>
  );
}
