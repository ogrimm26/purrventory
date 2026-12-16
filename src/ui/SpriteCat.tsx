import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, View } from 'react-native';
import type { Mood } from '@/cats/catSvg';
import { SPRITES, SPRITE_SRC, type CoatId, type SpriteName } from '@/cats/sprites';
import { FRAME_LIFT, FRAME_SCALE } from '@/cats/spriteScale';
import { fx } from './feedback';
import { useMe } from './useMe';
import { RigCat } from './RigCat';
import type { Temper } from '@/cats/behaviour';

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
  frame: fixed,
  grounded,
  onEnd,
}: {
  name: SpriteName;
  coat?: string;
  height: number;
  flip?: boolean;
  playing?: boolean;
  speed?: number;
  /** Hold this frame (no playback). */
  frame?: number;
  /** Drop mid-air drawings onto the box bottom, so the motion you add is the only height (see FRAME_LIFT). */
  grounded?: boolean;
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
  const still = reduce || !playing || fixed !== undefined;

  useEffect(() => {
    if (s.frames < 2) return;
    if (still) {
      if (!s.loop && fixed === undefined) end.current?.();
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
  }, [name, s, still, speed, fixed]);

  // still: a loop rests on its first frame, a one-off on its last
  const frame = fixed !== undefined ? fixed : still ? (s.loop ? 0 : s.frames - 1) : at.name === name ? at.f : 0;
  // `height` is the drawing's box; the frame's soft margin spills outside it
  const k = height / (s.h - 2 * s.pad);
  const w = s.w * k;
  const fh = s.h * k;
  const m = s.pad * k;
  return (
    <View
      style={{
        width: w - 2 * m,
        height,
        transform: [
          ...(grounded ? [{ translateY: (FRAME_LIFT[name]?.[frame % s.frames] ?? 0) * height * (FRAME_SCALE[name]?.[frame % s.frames] ?? 1) }] : []),
          ...(flip ? [{ scaleX: -1 }] : []),
        ],
      }}
    >
      {/* each drawn frame scaled to the sitting cat's size (the sheet draws some poses bigger), about the feet */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -m, top: -m, width: w, height: fh, overflow: 'hidden', transformOrigin: `50% ${((fh - m) / fh) * 100}%`, transform: [{ scale: FRAME_SCALE[name]?.[frame % s.frames] ?? 1 }] }}>
        <Image source={SPRITE_SRC[coatId(coat)][name]} style={{ position: 'absolute', left: -(frame % s.frames) * w, top: 0, width: w * s.frames, height: fh }} resizeMode="stretch" />
      </View>
    </View>
  );
}

/** A sprite's drawing box (without its soft margin), px. */
export const boxW = (n: SpriteName) => SPRITES[n].w - 2 * SPRITES[n].pad;
export const boxH = (n: SpriteName) => SPRITES[n].h - 2 * SPRITES[n].pad;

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
  // fit inside a size × size square, centred
  const h = boxW(name) > boxH(name) ? (size * boxH(name)) / boxW(name) : size;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Sprite name={name} coat={coat} height={h} />
    </View>
  );
}

/**
 * What the mascot does for each mood. 'rig' is the bendable sitting cat (RigCat):
 * it breathes, blinks, flicks an ear, tilts its head and swishes its tail all
 * the time, more calmly or more twitchily by mood. Drawn poses (sprites) are
 * for moments: a fidget, a reaction to petting, or a mood with its own pose.
 */
type Rest = SpriteName | 'rig' | 'rig_sleep';
const REST: Record<Mood, Rest> = {
  neutral: 'rig',
  happy: 'rig',
  love: 'rig',
  smug: 'rig',
  shocked: 'rig', // something goes off today: the living cat, alert (the drawn play-bow read as upside-down)
  sad: 'hide_box', // something has gone off: hiding in a box
  sleepy: 'rig_sleep', // nothing in the stash: curled up asleep, breathing
};
const isRig = (r: Rest): r is 'rig' | 'rig_sleep' => r === 'rig' || r === 'rig_sleep';
/** Which rig, and the sprite whose box gives its size. */
const RIG_OF = { rig: { rig: 'sit', box: 'idle' }, rig_sleep: { rig: 'sleep', box: 'sleep' } } as const;
const TEMPER: Record<Mood, Temper> = { neutral: 'calm', happy: 'content', love: 'content', smug: 'alert', shocked: 'alert', sad: 'annoyed', sleepy: 'sleepy' };
const INTO: Partial<Record<Mood, SpriteName>> = { sleepy: 'lie_down' };
/** Now and then (rarely: the rig is never still, so poses are for real moments). */
const FIDGET: Partial<Record<Mood, SpriteName[]>> = {
  neutral: ['groom', 'stretch', 'yawn', 'look_back'],
  happy: ['groom', 'swat', 'carry'],
  love: ['groom', 'swat'],
  smug: ['groom', 'look_back'],
  shocked: ['meow'],
  sad: ['box_out'],
};
/** Height of the tallest full-body pose (faces left out), so every pose keeps its true size. */
const TALLEST = Math.max(...(Object.keys(SPRITES) as SpriteName[]).filter((n) => !n.startsWith('face_')).map(boxH));
const FADE = 60;

/**
 * The mascot: the bendable cat for most moods, drawn poses for moments. Changes
 * between them cross-fade with both visible (no dip). Tapping gets a reaction.
 * `coat` defaults to mine.
 */
export function Mascot({
  mood = 'neutral',
  coat,
  height = 110,
  noPet,
  onPet,
  leaps,
}: {
  mood?: Mood;
  coat?: string;
  height?: number;
  noPet?: boolean;
  onPet?: () => void;
  /** may leap away when tapped (only where there's room above, e.g. the Home card); otherwise it hops on the spot */
  leaps?: boolean;
}) {
  const { data: me, loading: meLoading } = useMe();
  const c = coatId(coat ?? me?.coat);
  const known = coat !== undefined || !meLoading; // whose cat this is; until then, draw nothing rather than a stranger
  const reduce = useReduceMotion();
  const r0 = REST[mood];
  const [shown, setShown] = useState<SpriteName | null>(isRig(r0) ? null : r0);
  const [rigOn, setRigOn] = useState<'rig' | 'rig_sleep' | null>(isRig(r0) ? r0 : null);
  const [mix] = useState(() => new Animated.Value(isRig(r0) ? 0 : 1)); // 0 = rig, 1 = sprite
  const busy = useRef(false);
  const [leapF, setLeapF] = useState<{ n: SpriteName; f: number } | null>(null); // a drawn frame while leaping or hopping
  const [leapMix] = useState(() => new Animated.Value(0)); // 1 = the leap's frames are showing
  const notLeap = leapMix.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const lastPet = useRef(0);
  const ended = useRef<(() => void) | null>(null);
  // whole-body motion for hops and leaps (from the feet: scale and turn about the bottom centre)
  const [mo] = useState(() => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    sx: new Animated.Value(1),
    sy: new Animated.Value(1),
    rot: new Animated.Value(0),
    op: new Animated.Value(1),
  }));

  useEffect(() => {
    const rest = REST[mood];
    warm(c, ['jump', ...(isRig(rest) ? [] : [rest]), ...(FIDGET[mood] ?? []), ...(INTO[mood] ? [INTO[mood]!] : [])]);
  }, [c, mood]);

  const show = (p: Rest) =>
    new Promise<void>((done) => {
      if (isRig(p)) setRigOn(p);
      else setShown(p);
      const to = isRig(p) ? 0 : 1;
      if (reduce) {
        mix.setValue(to);
        return done();
      }
      Animated.timing(mix, { toValue: to, duration: FADE, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }).start(() => done());
    });
  const tw = (v: Animated.Value, to: number, ms: number, ease: (t: number) => number = Easing.inOut(Easing.quad)) =>
    Animated.timing(v, { toValue: to, duration: ms, easing: ease, useNativeDriver: NATIVE });
  const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));
  const squash = (sx: number, sy: number, ms: number) => Animated.parallel([tw(mo.sx, sx, ms, Easing.out(Easing.quad)), tw(mo.sy, sy, ms, Easing.out(Easing.quad))]);
  /** Into another pose the way a cat shifts: a small settle while one drawing gives way to the next. */
  const shiftTo = async (p: Rest) => {
    if (reduce) return show(p);
    await run(squash(1.03, 0.96, 140));
    const swap = show(p);
    await run(squash(1, 1, 220));
    await swap;
  };
  /** Tapped (now and then): a happy straight-up hop, drawn from the jump frames, low enough to stay in view. */
  const popUp = async () => {
    if (reduce) return;
    const h = height;
    setLeapF({ n: 'jump', f: 4 });
    leapMix.setValue(1); // a hard cut: a fade would show two cats at once
    await run(Animated.parallel([tw(mo.sx, 1.08, 140, Easing.out(Easing.cubic)), tw(mo.sy, 0.86, 140, Easing.out(Easing.cubic))]));
    setLeapF({ n: 'jump', f: 1 });
    await run(Animated.parallel([tw(mo.y, -0.24 * h, 120, Easing.out(Easing.quad)), tw(mo.sx, 0.95, 90, Easing.out(Easing.quad)), tw(mo.sy, 1.08, 90, Easing.out(Easing.quad))]));
    await new Promise((r) => setTimeout(r, 50));
    await run(Animated.parallel([tw(mo.y, 0, 110, Easing.in(Easing.quad)), squash(1, 1, 110)]));
    setLeapF({ n: 'jump', f: 3 });
    await run(Animated.parallel([tw(mo.sx, 1.15, 70, Easing.out(Easing.quad)), tw(mo.sy, 0.85, 70, Easing.out(Easing.quad))]));
    await run(squash(1.03, 0.96, 90));
    setLeapF({ n: 'sit_up', f: 2 });
    await new Promise((r) => setTimeout(r, 90));
    leapMix.setValue(0);
    setLeapF(null);
    await run(Animated.sequence([squash(0.95, 1.05, 90), squash(1, 1, 110)]));
  };
  /**
   * Tapped: the cat leaps away like a cat, drawn frame by frame from the jump
   * strip (1 take-off with legs tucked, 2 stretched out in the air, 3 landing
   * crouch with eyes shut, 4 crouch). A short crouch with a bottom wiggle, a
   * fast launch up and to the right along an arc, out of sight past the top of
   * the screen area; a moment later it drops back down onto the same spot and
   * lands. The page clips just above the card, so the arc stays low inside the
   * card and only leaves through that edge at speed.
   */
  const leapAway = async () => {
    if (reduce) return;
    const h = height;
    fx.mrrp();
    // 1. crouch: sink (120 ms), two quick hip shifts (70 ms each), deepest squat
    setLeapF({ n: 'jump', f: 4 });
    leapMix.setValue(1); // a hard cut: a fade would show two cats at once
    await run(Animated.parallel([tw(mo.sx, 1.07, 120, Easing.in(Easing.quad)), tw(mo.sy, 0.9, 120, Easing.in(Easing.quad))]));
    await run(
      Animated.sequence([
        Animated.parallel([tw(mo.x, -0.035 * h, 70, Easing.inOut(Easing.sin)), tw(mo.rot, -2.5, 70)]),
        Animated.parallel([tw(mo.x, 0.03 * h, 70, Easing.inOut(Easing.sin)), tw(mo.rot, 2.5, 70)]),
        Animated.parallel([tw(mo.x, 0, 50, Easing.inOut(Easing.sin)), tw(mo.rot, 0, 50), tw(mo.sx, 1.12, 50), tw(mo.sy, 0.82, 50)]),
      ]),
    );
    // 2. launch (~50°): legs tucked, stretching tall
    setLeapF({ n: 'jump', f: 1 });
    await run(
      Animated.parallel([
        tw(mo.y, -0.22 * h, 90, Easing.out(Easing.quad)),
        tw(mo.x, 0.2 * h, 90, Easing.linear),
        tw(mo.sx, 0.93, 90, Easing.out(Easing.quad)),
        tw(mo.sy, 1.1, 90, Easing.out(Easing.quad)),
        tw(mo.rot, -14, 90),
      ]),
    );
    // 3. stretched out, still climbing, up and out to the top right
    setLeapF({ n: 'jump', f: 2 });
    await run(
      Animated.parallel([
        tw(mo.y, -1.5 * h, 200, Easing.in(Easing.quad)),
        tw(mo.x, 1.1 * h, 200, Easing.linear),
        tw(mo.rot, -24, 200),
        squash(1, 1, 120),
      ]),
    );
    mo.op.setValue(0);
    await new Promise((r) => setTimeout(r, 120)); // out of sight only for a blink
    // 4. drops back down onto the same spot from above, forepaws first
    mo.x.setValue(0.06 * h);
    mo.y.setValue(-1.4 * h);
    mo.rot.setValue(8);
    setLeapF({ n: 'jump', f: 1 });
    mo.op.setValue(1);
    await run(Animated.parallel([tw(mo.y, 0, 230, Easing.in(Easing.quad)), tw(mo.x, 0, 230, Easing.out(Easing.quad)), tw(mo.rot, 0, 230), tw(mo.sx, 0.95, 230), tw(mo.sy, 1.06, 230)]));
    // 5. lands: squash (90 ms), crouch, and up into the living cat
    fx.pet('bonk');
    setLeapF({ n: 'jump', f: 3 });
    await run(Animated.parallel([tw(mo.sx, 1.14, 70, Easing.out(Easing.quad)), tw(mo.sy, 0.82, 70, Easing.out(Easing.quad))]));
    await run(squash(1.04, 0.94, 90));
    setLeapF({ n: 'jump', f: 4 });
    await run(squash(1.01, 0.98, 80));
    setLeapF({ n: 'sit_up', f: 2 }); // a ¾ turn toward the front, so the living cat doesn't pop round
    await new Promise((r) => setTimeout(r, 90));
    leapMix.setValue(0);
    setLeapF(null);
    await run(Animated.sequence([squash(0.98, 1.03, 90), squash(1, 1, 100)]));
  };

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

  // mood changes → its pose (if busy, whatever is running settles into the latest mood when it ends)
  const moodNow = useRef(mood);
  const settle = async () => {
    let m: Mood;
    do {
      m = moodNow.current;
      await rest(m);
    } while (m !== moodNow.current);
  };
  useEffect(() => {
    moodNow.current = mood;
    if (busy.current) return;
    busy.current = true;
    settle().finally(() => (busy.current = false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);

  // now and then
  useEffect(() => {
    const options = FIDGET[mood];
    if (reduce || !options) return;
    let alive = true;
    (async () => {
      while (alive) {
        await new Promise((r) => setTimeout(r, 22000 + Math.random() * 20000));
        if (!alive || busy.current) continue;
        busy.current = true;
        const pose = options[Math.floor(Math.random() * options.length)];
        await shiftTo(pose);
        await play(pose, 2200);
        if (alive) {
          const back = REST[moodNow.current];
          await shiftTo(back);
          await settle();
        }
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
    busy.current = true;
    // mostly a leap away and back; every third tap a happy hop on the spot
    lastPet.current += 1;
    if (!leaps || lastPet.current % 3 === 0) {
      fx.pet('purr');
      await popUp();
    } else {
      await leapAway();
    }
    await settle();
    busy.current = false;
  };

  const spriteH = shown ? (height * boxH(shown)) / TALLEST : 0;
  const rigH = rigOn ? (height * boxH(RIG_OF[rigOn].box)) / TALLEST : 0;
  if (!known) return <View style={{ height, minWidth: height }} />;
  return (
    <Pressable onPress={pet} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? 'The cat' : 'Pet the cat'}>
      <Animated.View
        style={{
          height,
          minWidth: height,
          alignItems: 'center',
          justifyContent: 'flex-end',
          opacity: mo.op,
          transformOrigin: '50% 100%',
          transform: [
            { translateX: mo.x },
            { translateY: mo.y },
            { rotate: mo.rot.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
            { scaleX: mo.sx },
            { scaleY: mo.sy },
          ],
        }}
      >
        {rigOn ? (
          <Animated.View style={{ position: 'absolute', bottom: 0, opacity: Animated.multiply(mix.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), notLeap) }}>
            <RigCat
              key={rigOn + c}
              rig={RIG_OF[rigOn].rig}
              coat={c}
              height={rigH}
              temper={TEMPER[mood]}
              seed={c.length * 7 + 3}
              fallback={<Sprite name={RIG_OF[rigOn].box} coat={c} height={rigH} playing={false} />}
            />
          </Animated.View>
        ) : null}
        {shown ? (
          <Animated.View style={{ opacity: Animated.multiply(mix, notLeap) }}>
            <Sprite name={shown} coat={c} height={spriteH} onEnd={() => ended.current?.()} />
          </Animated.View>
        ) : null}
        {leapF !== null ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 0, opacity: leapMix }}>
            <Sprite name={leapF.n} coat={c} height={(height * boxH(leapF.n)) / TALLEST} frame={leapF.f} grounded />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
