import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, Image, Platform, Pressable, View } from 'react-native';
import type { Mood } from '@/cats/catSvg';
import { SPRITES, SPRITE_SRC, type CoatId, type SpriteName } from '@/cats/sprites';
import { FRAME_SCALE } from '@/cats/spriteScale';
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
    <View style={{ width: w - 2 * m, height, transform: flip ? [{ scaleX: -1 }] : undefined }}>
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
  shocked: 'pounce', // something goes off today: crouched and staring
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
export function Mascot({ mood = 'neutral', coat, height = 110, noPet, onPet }: { mood?: Mood; coat?: string; height?: number; noPet?: boolean; onPet?: () => void }) {
  const { data: me, loading: meLoading } = useMe();
  const c = coatId(coat ?? me?.coat);
  const known = coat !== undefined || !meLoading; // whose cat this is; until then, draw nothing rather than a stranger
  const reduce = useReduceMotion();
  const r0 = REST[mood];
  const [shown, setShown] = useState<SpriteName | null>(isRig(r0) ? null : r0);
  const [rigOn, setRigOn] = useState<'rig' | 'rig_sleep' | null>(isRig(r0) ? r0 : null);
  const [mix] = useState(() => new Animated.Value(isRig(r0) ? 0 : 1)); // 0 = rig, 1 = sprite
  const busy = useRef(false);
  const box = useRef<{ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null>(null);
  const [leapF, setLeapF] = useState<number | null>(null); // a frame of the jump strip while leaping
  const [leapMix] = useState(() => new Animated.Value(0)); // 1 = the leap's frames are showing
  const jumpH = (height * boxH('jump')) / TALLEST;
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
  /** Tapped (now and then): a happy straight-up hop, drawn from the jump frames. */
  const popUp = async () => {
    if (reduce) return;
    const h = height;
    setLeapF(4);
    leapMix.setValue(1); // a hard cut: a fade would show two cats at once
    await run(Animated.parallel([tw(mo.sx, 1.08, 200, Easing.out(Easing.cubic)), tw(mo.sy, 0.86, 200, Easing.out(Easing.cubic))]));
    await new Promise((r) => setTimeout(r, 60));
    setLeapF(1);
    await run(Animated.parallel([tw(mo.y, -0.5 * h, 230, Easing.out(Easing.quad)), tw(mo.sx, 0.94, 120, Easing.out(Easing.quad)), tw(mo.sy, 1.1, 120, Easing.out(Easing.quad))]));
    await run(Animated.parallel([tw(mo.y, 0, 210, Easing.in(Easing.quad)), squash(1, 1, 210)]));
    setLeapF(3);
    await run(Animated.parallel([tw(mo.sx, 1.12, 70, Easing.out(Easing.quad)), tw(mo.sy, 0.84, 70, Easing.out(Easing.quad))]));
    await run(squash(1.02, 0.97, 140));
    setLeapF(5);
    await run(Animated.sequence([squash(0.98, 1.03, 120), squash(1, 1, 140)]));
    leapMix.setValue(0);
    setLeapF(null);
  };
  /**
   * Tapped: the cat leaps away like a cat, drawn frame by frame from the jump
   * strip (0 sitting, 1 take-off with legs tucked, 2 stretched out in the air,
   * 3 landing crouch with eyes shut, 4 crouch, 5 sitting). It turns to face
   * where it's going, wiggles its bottom, springs off the screen in an arc with
   * its nose following the arc, then leaps back in from the left and lands.
   */
  const leapAway = async () => {
    if (reduce) return;
    const h = height;
    const sw = Dimensions.get('window').width;
    // where the cat is on screen, so it leaves and enters exactly at the edges
    const at = await new Promise<{ x: number; w: number }>((r) => {
      const v = box.current;
      if (!v) return r({ x: sw / 2 - h / 2, w: h });
      v.measureInWindow((x, _y, w) => r({ x, w }));
    });
    const jw = (jumpH * boxW('jump')) / boxH('jump');
    // it faces right as it sits, so it leaps off to the right and comes back from the left (no flat turn-around)
    const dir = 1;
    const out = sw - at.x + jw * 0.3;
    const enter = -(at.x + at.w + jw * 0.3); // always comes back from the left, facing the way it sits
    const rotDeg = (d: number) => dir * d; // nose up is negative when facing right
    fx.mrrp();
    // 1. crouch (and, to go left, turn round as it crouches)
    setLeapF(4);
    leapMix.setValue(1); // a hard cut: a fade would show two cats at once
    await run(
      Animated.parallel([
        tw(mo.sx, 1.06, 220, Easing.out(Easing.cubic)),
        tw(mo.sy, 0.9, 220, Easing.out(Easing.cubic)),
      ]),
    );
    // 2. the bottom wiggle before a pounce
    await run(
      Animated.sequence([
        tw(mo.x, dir * -0.025 * h, 60, Easing.inOut(Easing.sin)),
        tw(mo.x, dir * 0.02 * h, 70, Easing.inOut(Easing.sin)),
        tw(mo.x, dir * -0.02 * h, 70, Easing.inOut(Easing.sin)),
        tw(mo.x, dir * -0.01 * h, 60, Easing.inOut(Easing.sin)),
      ]),
    );
    // the last, deepest squat, held for a beat
    await run(Animated.parallel([tw(mo.sx, 1.13, 130, Easing.out(Easing.cubic)), tw(mo.sy, 0.8, 130, Easing.out(Easing.cubic))]));
    await new Promise((r) => setTimeout(r, 70));
    // 3. take-off: legs tucked, rising
    setLeapF(1);
    await run(
      Animated.parallel([
        tw(mo.y, -0.3 * h, 75, Easing.out(Easing.quad)),
        tw(mo.x, dir * 0.18 * h, 75, Easing.linear),
        tw(mo.sx, 0.92, 75, Easing.out(Easing.quad)),
        tw(mo.sy, 1.12, 75, Easing.out(Easing.quad)),
        tw(mo.rot, rotDeg(-12), 75),
      ]),
    );
    // 4. stretched out, along an arc and off the screen; the nose follows the arc
    setLeapF(2);
    const T = 290;
    await run(
      Animated.parallel([
        tw(mo.x, out, T, Easing.linear),
        Animated.sequence([tw(mo.y, -0.8 * h, T * 0.45, Easing.out(Easing.quad)), tw(mo.y, -0.2 * h, T * 0.55, Easing.in(Easing.quad))]),
        Animated.sequence([tw(mo.rot, rotDeg(-4), T * 0.45, Easing.linear), tw(mo.rot, rotDeg(14), T * 0.55, Easing.linear)]),
        tw(mo.sx, 1.08, T * 0.5, Easing.out(Easing.quad)),
        tw(mo.sy, 0.96, T * 0.5, Easing.out(Easing.quad)),
      ]),
    );
    // gone for a moment
    mo.op.setValue(0);
    await new Promise((r) => setTimeout(r, 250));
    // 5. back in from the left, already in the air
    mo.x.setValue(enter);
    mo.y.setValue(-0.35 * h);
    mo.rot.setValue(-8);
    mo.sx.setValue(1.08);
    mo.sy.setValue(0.96);
    mo.op.setValue(1);
    const U = 340;
    await run(
      Animated.parallel([
        tw(mo.x, 0, U, Easing.out(Easing.sin)),
        Animated.sequence([tw(mo.y, -0.65 * h, U * 0.4, Easing.out(Easing.quad)), tw(mo.y, 0, U * 0.6, Easing.in(Easing.quad))]),
        Animated.sequence([tw(mo.rot, -2, U * 0.4, Easing.linear), tw(mo.rot, 10, U * 0.6, Easing.linear)]),
      ]),
    );
    // 6. landing: absorb in a crouch (eyes shut), settle, sit up
    fx.pet('bonk');
    setLeapF(3);
    mo.rot.setValue(0);
    await run(Animated.parallel([tw(mo.sx, 1.14, 70, Easing.out(Easing.quad)), tw(mo.sy, 0.82, 70, Easing.out(Easing.quad))]));
    await run(squash(1.03, 0.95, 140));
    setLeapF(4);
    await new Promise((r) => setTimeout(r, 110));
    setLeapF(5);
    // sitting up: a small rebound, then hand over to the living cat
    await run(Animated.sequence([squash(0.97, 1.04, 120), squash(1, 1, 140)]));
    leapMix.setValue(0);
    setLeapF(null);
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
    if (lastPet.current % 3 === 0) {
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
        ref={box as never}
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
            <Sprite name="jump" coat={c} height={jumpH} frame={leapF} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
