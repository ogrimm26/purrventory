import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { fx } from './feedback';
import { C } from './theme';
import { useTheme } from './settings';
import { catSvg, type Mood } from '@/cats/catSvg';

const NATIVE = Platform.OS !== 'web';

/** Follows the OS "reduce motion" accessibility setting. */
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

const rand = (a: number, b: number) => a + Math.random() * (b - a);

// Frames repeat constantly (boil × blink × twitch), so keep a small cache of SVG strings.
const CACHE = new Map<string, string>();
function cachedCat(coat: string, mood: Mood, bg: string | undefined, blink: boolean, twitch: 'l' | 'r' | undefined, boil: number, pose: Mood, line: string) {
  const key = `${coat}|${mood}|${bg ?? ''}|${blink ? 1 : 0}|${twitch ?? ''}|${boil}|${pose}|${line}`;
  let xml = CACHE.get(key);
  if (!xml) {
    xml = catSvg(coat, { mood, bg, blink, twitch, boil, pose, line, uid: key });
    if (CACHE.size > 300) CACHE.clear();
    CACHE.set(key, xml);
  }
  return xml;
}

/** Idle motion per mood: a looping 0→1→0 driver and how to map it to transforms. */
function idleLoop(mood: Mood, v: Animated.Value): Animated.CompositeAnimation {
  const t = (to: number, ms: number, easing = Easing.inOut(Easing.sin)) =>
    Animated.timing(v, { toValue: to, duration: ms, easing, useNativeDriver: NATIVE });
  switch (mood) {
    case 'happy': // little hops
      return Animated.loop(Animated.sequence([t(1, 260, Easing.out(Easing.quad)), t(0, 320, Easing.bounce), Animated.delay(1100)]));
    case 'shocked': // nervous shiver
      return Animated.loop(
        Animated.sequence([t(1, 55), t(-1, 55), t(1, 55), t(-1, 55), t(1, 55), t(0, 55), Animated.delay(1300)]),
      );
    case 'smug': // slow judgemental head tilt
      return Animated.loop(Animated.sequence([t(1, 1700), t(-1, 1700)]));
    case 'sad': // droopy sigh
      return Animated.loop(Animated.sequence([t(1, 1900), t(0, 1900)]));
    case 'sleepy': // deep slow breaths
      return Animated.loop(Animated.sequence([t(1, 2200), t(0, 2200)]));
    default: // gentle breathing
      return Animated.loop(Animated.sequence([t(1, 1400), t(0, 1400)]));
  }
}

function idleTransforms(mood: Mood, v: Animated.Value, size: number) {
  switch (mood) {
    case 'happy':
      return [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.07] }) },
        { scaleY: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [1, 0.95, 1.02] }) },
      ];
    case 'shocked':
      return [{ translateX: v.interpolate({ inputRange: [-1, 1], outputRange: [-size * 0.025, size * 0.025] }) }];
    case 'smug':
      return [{ rotate: v.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] }) }];
    case 'sad':
      return [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.035] }) },
        { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) },
      ];
    case 'sleepy':
      return [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }];
    default:
      return [{ scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }];
  }
}

export interface AnimatedCatProps {
  coat: string;
  mood?: Mood;
  size?: number;
  bg?: string;
  /** Disable tap-to-pet. */
  noPet?: boolean;
  onPet?: () => void;
}

/**
 * A living cat: mood-specific idle motion, random blinks and ear twitches,
 * and tap-to-pet (heart eyes, a bounce, floating hearts and a light haptic).
 * Honours the OS reduce-motion setting (no loops, no blinking, petting still works).
 */
export function AnimatedCat({ coat, mood = 'neutral', size = 96, bg, noPet, onPet }: AnimatedCatProps) {
  const reduce = useReduceMotion();
  const [idle] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  const [heart] = useState(() => new Animated.Value(0));
  const [blink, setBlink] = useState(false);
  const [twitch, setTwitch] = useState<'l' | 'r' | undefined>();
  const [petted, setPetted] = useState(false);
  const [boil, setBoil] = useState(0);
  const boils = !reduce && size >= 64;

  // Hand-drawn "line boil": redraw the wobbly outlines a few times a second.
  useEffect(() => {
    if (!boils) return;
    const t = setInterval(() => setBoil((b) => (b + 1) % 3), 190);
    return () => clearInterval(t);
  }, [boils]);

  // Idle loop
  useEffect(() => {
    if (reduce || petted) return;
    idle.setValue(0);
    const loop = idleLoop(mood, idle);
    loop.start();
    return () => loop.stop();
  }, [mood, reduce, petted, idle]);

  // Blinks and ear twitches on random timers
  useEffect(() => {
    if (reduce) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let alive = true;
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(() => alive && fn(), ms));
    const scheduleBlink = () =>
      later(() => {
        setBlink(true);
        later(() => setBlink(false), 130);
        if (Math.random() < 0.25) {
          later(() => setBlink(true), 260);
          later(() => setBlink(false), 390);
        }
        scheduleBlink();
      }, rand(2200, 5200));
    const scheduleTwitch = () =>
      later(() => {
        setTwitch(Math.random() < 0.5 ? 'l' : 'r');
        later(() => setTwitch(undefined), 200);
        scheduleTwitch();
      }, rand(3500, 8500));
    scheduleBlink();
    scheduleTwitch();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [reduce]);

  const pet = () => {
    if (noPet) return;
    fx.pet();
    setPetted(true);
    onPet?.();
    pop.setValue(0);
    heart.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(pop, { toValue: 1, friction: 3, tension: 180, useNativeDriver: NATIVE }),
        Animated.timing(pop, { toValue: 0, duration: 250, useNativeDriver: NATIVE }),
      ]),
      Animated.timing(heart, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
    ]).start(() => setPetted(false));
  };

  const shownMood: Mood = petted ? 'love' : mood;
  const scheme = useTheme();
  const xml = useMemo(
    () => cachedCat(coat, shownMood, bg, blink, twitch, boils ? boil : 0, petted ? mood : shownMood, C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, shownMood, bg, blink, twitch, boil, boils, petted, mood, scheme],
  );

  const transforms = [
    ...(reduce || petted ? [] : idleTransforms(mood, idle, size)),
    { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, reduce ? 1 : 1.12] }) },
  ];

  return (
    <Pressable onPress={pet} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? undefined : 'Pet the cat'}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={{ width: size, height: size, transformOrigin: '50% 90%', transform: transforms }}>
          <SvgXml xml={xml} width={size} height={size} />
        </Animated.View>
        {petted ? (
          <Animated.Text
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: size * 0.05,
              right: size * 0.05,
              fontSize: size * 0.22,
              color: '#FF6B8A',
              opacity: heart.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [{ translateY: heart.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.45] }) }],
            }}
          >
            ♥
          </Animated.Text>
        ) : null}
        {petted ? (
          <Animated.Text
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: size * 0.2,
              left: size * 0.02,
              fontSize: size * 0.15,
              color: '#FF8FB1',
              opacity: heart.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: heart.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.35] }) }],
            }}
          >
            ♥
          </Animated.Text>
        ) : null}
      </View>
    </Pressable>
  );
}
