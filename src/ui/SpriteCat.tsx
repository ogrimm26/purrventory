import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, View } from 'react-native';
import type { Mood } from '@/cats/catSvg';
import { SPRITES, SPRITE_SRC, type CoatId, type SpriteName } from '@/cats/sprites';
import { fx } from './feedback';
import { useMe } from './useMe';

/**
 * The cats, drawn from the sprite sheet (scripts/build_cats.py): every coat has
 * the same animations (idle, walk, run, jump, sit up, lie down, sleep), fifteen
 * faces, twelve actions and twelve poses with props. An animation is a strip
 * of frames, each shown for its own time; loops repeat, the rest hold their
 * last frame.
 */
const NATIVE = Platform.OS !== 'web';

export function coatId(coat: string | null | undefined): CoatId {
  return coat && coat in SPRITE_SRC ? (coat as CoatId) : 'ginger';
}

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

/** Warm the image cache (matters on web, where each strip is a separate download). */
const warmed = new Set<number>();
export function warm(coat: CoatId, names: SpriteName[]) {
  if (Platform.OS !== 'web') return;
  for (const n of names) {
    const src = SPRITE_SRC[coat][n];
    if (warmed.has(src)) continue;
    warmed.add(src);
    // on web a bundled image is a URL string or { uri }
    const v = src as unknown;
    const uri = typeof v === 'string' ? v : typeof v === 'object' && v && 'uri' in v ? String((v as { uri: unknown }).uri) : undefined;
    if (uri) Image.prefetch(uri).catch(() => undefined);
  }
}

export function Sprite({
  name,
  coat = 'ginger',
  height,
  flip,
  playing = true,
  speed = 1,
  onEnd,
}: {
  name: SpriteName;
  coat?: string;
  height: number;
  flip?: boolean;
  playing?: boolean;
  speed?: number;
  onEnd?: () => void;
}) {
  const s = SPRITES[name];
  const reduce = useReduceMotion();
  // the frame, tagged with the animation it belongs to (a new animation starts at 0)
  const [at, setAt] = useState({ name, f: 0 });
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  const still = reduce || !playing;

  useEffect(() => {
    if (s.frames < 2) return;
    if (still) {
      if (!s.loop) end.current?.();
      return;
    }
    let f = 0;
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      t = setTimeout(() => {
        if (f + 1 >= s.frames && !s.loop) return end.current?.();
        f = (f + 1) % s.frames;
        setAt({ name, f });
        step();
      }, s.ms[f] / speed);
    };
    step();
    return () => clearTimeout(t);
  }, [name, s, still, speed]);

  // still: a loop rests on its first frame, a one-off on its last
  const frame = still ? (s.loop ? 0 : s.frames - 1) : at.name === name ? at.f : 0;
  const k = height / s.h;
  const w = s.w * k;
  return (
    <View style={{ width: w, height, overflow: 'hidden', transform: flip ? [{ scaleX: -1 }] : undefined }}>
      <Image source={SPRITE_SRC[coatId(coat)][name]} style={{ position: 'absolute', left: -(frame % s.frames) * w, top: 0, width: w * s.frames, height }} resizeMode="stretch" />
    </View>
  );
}

/** A face (head and scarf) for avatars, by mood. */
const FACE: Record<Mood, SpriteName> = {
  neutral: 'face_neutral',
  happy: 'face_happy',
  smug: 'face_thinking',
  shocked: 'face_surprised',
  sad: 'face_sad',
  sleepy: 'face_blush',
  love: 'face_love',
};
export function CatHead({ coat, mood = 'neutral', size, face }: { coat: string; mood?: Mood; size: number; face?: SpriteName }) {
  const name = face ?? FACE[mood];
  const s = SPRITES[name];
  // fit inside a size × size square, centred
  const h = s.w > s.h ? (size * s.h) / s.w : size;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Sprite name={name} coat={coat} height={h} />
    </View>
  );
}

/** What the mascot does for each mood: a pose to rest in, how it gets there, and what it does now and then. */
const REST: Record<Mood, SpriteName> = {
  neutral: 'idle', // all well: sits, looks around, blinks
  happy: 'catch', // hugging its yarn ball
  love: 'catch',
  smug: 'look_back', // something to use soon: keeping an eye on it
  shocked: 'pounce', // something goes off today: crouched and staring
  sad: 'hide_box', // something has gone off: hiding in a box
  sleepy: 'sleep', // nothing in the stash: curled up asleep
};
const INTO: Partial<Record<Mood, SpriteName>> = { sleepy: 'lie_down', neutral: 'sit_up' };
const FIDGET: Partial<Record<Mood, SpriteName[]>> = {
  neutral: ['groom', 'stretch', 'yawn', 'look_back', 'meow', 'sit_back'],
  happy: ['swat', 'carry', 'meow', 'cushion'],
  love: ['swat', 'carry', 'meow'],
  smug: ['groom', 'shake', 'peek'],
  shocked: ['meow', 'chase'],
  sad: ['box_out', 'hood'],
};
/** Tapping it: one of these, then back to its pose. */
const PETTED: SpriteName[] = ['meow', 'groom', 'stretch', 'swat'];
/** Height of the tallest full-body pose (faces left out), so every pose keeps its true size. */
const TALLEST = Math.max(...(Object.keys(SPRITES) as SpriteName[]).filter((n) => !n.startsWith('face_')).map((n) => SPRITES[n].h));

/**
 * The mascot: rests in the pose for the household's mood (the idle loop when all
 * is well), does something cat-like now and then, and reacts when tapped. Changes
 * of pose cross-fade; animations that lead into a pose (lying down before
 * sleeping) play first. `coat` defaults to mine.
 */
export function Mascot({ mood = 'neutral', coat, height = 110, noPet, onPet }: { mood?: Mood; coat?: string; height?: number; noPet?: boolean; onPet?: () => void }) {
  const { data: me } = useMe();
  const c = coatId(coat ?? me?.coat);
  const reduce = useReduceMotion();
  const [pose, setPose] = useState<SpriteName>(REST[mood]);
  const [fade] = useState(() => new Animated.Value(1));
  const busy = useRef(false);
  const lastPet = useRef<SpriteName | null>(null);
  const ended = useRef<(() => void) | null>(null);

  useEffect(() => {
    warm(c, [REST[mood], ...(FIDGET[mood] ?? []), ...(INTO[mood] ? [INTO[mood]!] : []), ...PETTED]);
  }, [c, mood]);

  const show = (p: SpriteName) =>
    new Promise<void>((done) => {
      if (reduce) {
        setPose(p);
        return done();
      }
      Animated.timing(fade, { toValue: 0.2, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(() => {
        setPose(p);
        Animated.timing(fade, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start(() => done());
      });
    });
  /** Play a one-off animation to its end (or hold a single pose for `ms`). */
  const play = async (p: SpriteName, ms = 1700) => {
    const s = SPRITES[p];
    const ends = s.frames > 1 && !s.loop && !reduce ? new Promise<void>((r) => (ended.current = r)) : null;
    await show(p);
    if (ends) await Promise.race([ends, new Promise((r) => setTimeout(r, s.ms.reduce((a, b) => a + b, 0) + 600))]);
    else await new Promise((r) => setTimeout(r, ms));
    ended.current = null;
  };
  const rest = async (m: Mood) => {
    const into = INTO[m];
    if (into && !reduce) await play(into);
    await show(REST[m]);
  };

  // mood changes → its pose
  useEffect(() => {
    if (busy.current) return;
    busy.current = true;
    rest(mood).finally(() => (busy.current = false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);

  // now and then
  useEffect(() => {
    const options = FIDGET[mood];
    if (reduce || !options) return;
    let alive = true;
    (async () => {
      while (alive) {
        await new Promise((r) => setTimeout(r, 9000 + Math.random() * 9000));
        if (!alive || busy.current) continue;
        busy.current = true;
        await play(options[Math.floor(Math.random() * options.length)]);
        if (alive) await show(REST[mood]);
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
    if (p === 'meow') fx.mrrp();
    else fx.pet(p === 'swat' ? 'bonk' : p === 'stretch' ? 'lean' : 'purr');
    busy.current = true;
    await play(p, 1600);
    await show(REST[mood]);
    busy.current = false;
  };

  const h = (height * SPRITES[pose].h) / TALLEST;
  return (
    <Pressable onPress={pet} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? 'The cat' : 'Pet the cat'}>
      <View style={{ height, minWidth: height, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Animated.View style={{ opacity: fade }}>
          <Sprite name={pose} coat={c} height={h} onEnd={() => ended.current?.()} />
        </Animated.View>
      </View>
    </Pressable>
  );
}
