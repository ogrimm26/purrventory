import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, View } from 'react-native';
import type { Mood } from '@/cats/catSvg';
import { GINGER, type SpriteName } from '@/cats/sprites';
import { fx } from './feedback';

/**
 * The mascot: the ginger cat's poses (cut from the user's sheet by
 * scripts/cut_poses.py). A sprite with several frames steps through them;
 * a single pose just breathes. `height` is the drawn height of the tallest
 * pose; shorter poses keep their true size relative to it.
 */
const NATIVE = Platform.OS !== 'web';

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

export function Sprite({ name, height, flip, playing = true, fps }: { name: SpriteName; height: number; flip?: boolean; playing?: boolean; fps?: number }) {
  const s = GINGER[name];
  const reduce = useReduceMotion();
  const [frame, setFrame] = useState(0);
  const rate = fps ?? s.fps;
  useEffect(() => {
    if (s.frames < 2 || !playing || reduce || !rate) return;
    const id = setInterval(() => setFrame((f) => (f + 1) % s.frames), 1000 / rate);
    return () => clearInterval(id);
  }, [s.frames, playing, reduce, rate]);
  const k = height / s.h;
  const w = s.w * k;
  return (
    <View style={{ width: w, height, overflow: 'hidden', transform: flip ? [{ scaleX: -1 }] : undefined }}>
      <Image source={s.source} style={{ position: 'absolute', left: -(frame % s.frames) * w, top: 0, width: w * s.frames, height }} resizeMode="stretch" />
    </View>
  );
}

/** Which pose shows the household's mood. */
const POSE: Record<Mood, SpriteName> = {
  neutral: 'sit_look', // all well
  happy: 'happy',
  smug: 'side_eye', // something to use soon
  shocked: 'startled', // something goes off today
  sad: 'curl', // something has gone off
  sleepy: 'box_peek', // nothing in the stash: sitting in an empty box
  love: 'happy',
};
/** Little things it does now and then, by mood. */
const FIDGET: Partial<Record<Mood, SpriteName[]>> = {
  neutral: ['look_up', 'look_back', 'hello', 'crouch', 'bat', 'box_sit'],
  happy: ['hello', 'bat', 'paw_up', 'box_hug'],
  smug: ['stern', 'look_back', 'cross'],
  shocked: ['look_up', 'prowl'],
  sad: ['grumpy'],
  sleepy: ['box_front', 'box_side'],
};
/** Tapping it: one of these, then back to its pose. */
const PETTED: SpriteName[] = ['happy', 'hello', 'bat', 'paw_up'];
/** Height of the tallest pose, so every pose keeps its true size. */
const TALLEST = Math.max(...Object.values(GINGER).map((g) => g.h));

/**
 * The mascot on screen: holds the pose for the mood (the idle loop when all is
 * well), fidgets now and then, and reacts when tapped. Single poses breathe
 * gently; changes of pose cross-fade.
 */
export function Mascot({ mood = 'neutral', height = 110, noPet, onPet }: { mood?: Mood; height?: number; noPet?: boolean; onPet?: () => void }) {
  const reduce = useReduceMotion();
  const [pose, setPose] = useState<SpriteName>(POSE[mood]);
  const [fade] = useState(() => new Animated.Value(1));
  const [breath] = useState(() => new Animated.Value(0));
  const busy = useRef(false);
  const lastPet = useRef<SpriteName | null>(null);

  const show = (p: SpriteName) =>
    new Promise<void>((done) => {
      if (reduce) {
        setPose(p);
        return done();
      }
      Animated.timing(fade, { toValue: 0.15, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(() => {
        setPose(p);
        Animated.timing(fade, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(() => done());
      });
    });

  // mood changes → its pose
  useEffect(() => {
    if (!busy.current) setPose(POSE[mood]);
  }, [mood]);

  // breathing for single poses
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
        Animated.timing(breath, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, breath]);

  // fidgets
  useEffect(() => {
    const options = FIDGET[mood];
    if (reduce || !options) return;
    let alive = true;
    (async () => {
      while (alive) {
        await new Promise((r) => setTimeout(r, 9000 + Math.random() * 9000));
        if (!alive || busy.current) continue;
        busy.current = true;
        await show(options[Math.floor(Math.random() * options.length)]);
        await new Promise((r) => setTimeout(r, 1800));
        if (alive) await show(POSE[mood]);
        busy.current = false;
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, reduce]);

  const pet = async () => {
    if (noPet) return;
    onPet?.();
    if (busy.current) return;
    const choices = PETTED.filter((p) => p !== lastPet.current);
    const p = choices[Math.floor(Math.random() * choices.length)];
    lastPet.current = p;
    fx.pet(p === 'bat' || p === 'hello' ? 'bonk' : 'purr');
    busy.current = true;
    await show(p);
    await new Promise((r) => setTimeout(r, 1600));
    await show(POSE[mood]);
    busy.current = false;
  };

  const single = GINGER[pose].frames === 1;
  return (
    <Pressable onPress={pet} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? 'The cat' : 'Pet the cat'}>
      <View style={{ height, minWidth: height, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Animated.View
          style={{
            opacity: fade,
            transformOrigin: '50% 100%',
            transform: single ? [{ scaleY: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] }) }, { scaleX: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.995] }) }] : [],
          }}
        >
          <Sprite name={pose} height={(height * GINGER[pose].h) / TALLEST} />
        </Animated.View>
      </View>
    </Pressable>
  );
}
