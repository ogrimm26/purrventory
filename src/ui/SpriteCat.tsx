import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, View } from 'react-native';
import type { Mood } from '@/cats/catSvg';
import { SPRITES, SPRITE_SRC, type CoatId, type SpriteName } from '@/cats/sprites';
import { FRAME_LIFT, FRAME_SCALE } from '@/cats/spriteScale';
import { fx } from './feedback';
import { useMe } from './useMe';
import { RigCat } from './RigCat';
import { useReducedMotion } from './motion';
import { useOnStage } from './companionState';
import { catClock } from './catClock';
import { HOP, LEAP_AWAY, LIE_DOWN, LOOK_AWAY, NUDGE, REST_BODY, STRETCH, strips, WAKE, YARN_CHASE, YARN_OFF, YARN_ROLL, type Body, type Ease, type Move, STIR, type Aside } from './catMoves';
import { EVENT_S, HOLD_S, type CatEvent, type CatEventKind, type Temper } from '@/cats/behaviour';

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

/** Warm the image cache where each strip is a separate download: on web, and in Expo Go (from the dev server). */
const warmed = new Set<number>();
export function warm(coat: CoatId, names: SpriteName[]) {
  for (const n of names) {
    const src = SPRITE_SRC[coat][n];
    if (warmed.has(src)) continue;
    warmed.add(src);
    // on web a bundled image is a URL string or { uri }
    const v = (Platform.OS === 'web' ? src : Image.resolveAssetSource(src)) as unknown;
    const uri = typeof v === 'string' ? v : typeof v === 'object' && v && 'uri' in v ? String((v as { uri: unknown }).uri) : undefined;
    // in a built phone app the strips are files on the phone: nothing to fetch
    if (uri && (Platform.OS === 'web' || uri.startsWith('http'))) Image.prefetch(uri).catch(() => undefined);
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
  const reduce = useReducedMotion();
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
          ...(grounded ? [{ translateY: (FRAME_LIFT[name]?.[frame % s.frames] ?? 0) * height * (FRAME_SCALE[name]?.[frame % s.frames] ?? 1) + (name === 'leap' ? ((NUDGE[frame] ?? 0) / 64) * ((height * TALLEST) / boxH('leap')) : 0) }] : []),
          ...(flip ? [{ scaleX: -1 }] : []),
        ],
      }}
    >
      {/* each drawn frame scaled to the sitting cat's size (the sheet draws some poses bigger), about the feet */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -m, top: -m, width: w, height: fh, overflow: 'hidden', transformOrigin: `50% ${((fh - m) / fh) * 100}%`, transform: [{ scale: FRAME_SCALE[name]?.[frame % s.frames] ?? 1 }] }}>
        {/* no fade-in: Android fades fetched pictures over 300 ms, which blinks the cat out at every change of strip */}
        <Image fadeDuration={0} source={SPRITE_SRC[coatId(coat)][name]} style={{ position: 'absolute', left: -((s.at ?? 0) + (frame % s.frames)) * w, top: 0, width: w * (s.of ?? s.frames), height: fh }} resizeMode="stretch" />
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

/** The household's cat asleep in its box, breathing and twitching an ear (still when nobody is looking, or with reduced motion). */
export function BoxCat({ coat, width }: { coat: string; width: number }) {
  const reduce = useReducedMotion();
  const onStage = useOnStage();
  const c = coatId(coat);
  const height = (width * boxH('box')) / boxW('box');
  return <RigCat key={c} rig="box" coat={c} height={height} temper="sleepy" paused={reduce || !onStage} seed={c.length * 5 + 1} fallback={<Sprite name="box" coat={c} height={height} playing={false} />} />;
}

/** Which bendable cat, and the drawing whose box gives its size: awake it is the front drawing, asleep the curl's last. */
type Rig = 'rig' | 'rig_sleep';
const RIG_OF = { rig: { rig: 'sit', box: 'turn' }, rig_sleep: { rig: 'sleep', box: 'curl' } } as const;
const TEMPER: Record<Mood, Temper> = { neutral: 'calm', happy: 'content', love: 'content', smug: 'alert', shocked: 'alert', sad: 'annoyed', sleepy: 'calm' };
/** Height of the tallest full-body pose, so every pose keeps its true size. */
const TALLEST = Math.max(
  ...(Object.keys(SPRITES) as SpriteName[]).filter((n) => !n.startsWith('face_') && !['box', 'leap', 'yarn'].includes(n)).map(boxH), // the box picture, the leap's arc and the ball are not standing poses
);
/** A drawing's height on screen for a mascot this tall. */
export const sized = (n: SpriteName, height: number) => (height * boxH(n)) / TALLEST;
const EASES: Record<Ease, (t: number) => number> = { linear: Easing.linear, in: Easing.in(Easing.quad), out: Easing.out(Easing.quad), inOut: Easing.inOut(Easing.quad) };

/** The ball of yarn: its size (pt), where it stops by the paws and where it starts and ends (cat heights from the cat). */
const BALL = 22;
const BALL_IN = -1.05; // just past the screen's left edge
const BALL_AT = -0.6;
const BALL_OUT = -1.7;
/** Degrees it turns while rolling this far (one turn for its own way round, 69 pt). */
const rolls = (heights: number, height: number) => `${((heights * height) / (Math.PI * BALL)) * 360}deg`;
let yarnPlayed = false; // the ball comes once per app opening

const VEIL = 120;

export type CueKind = 'perk' | 'blink' | 'pet' | 'wake';
export interface Cue {
  id: number;
  kind: CueKind;
}

/**
 * The mascot: the bendable cat, which is never quite still, and drawn moves
 * (catMoves.ts) for moments: a hop, a leap away, a stretch, a look over its
 * shoulder, waking up, curling up to sleep. Before a move the bendable cat eases
 * into the front drawing it is made from, and every move ends on that drawing,
 * so the change of hands can't be seen. Tapping gets a reaction. `coat` defaults
 * to mine.
 */
export function Mascot({
  mood = 'neutral',
  coat,
  height = 110,
  noPet,
  onPet,
  leaps,
  cue,
}: {
  mood?: Mood;
  coat?: string;
  height?: number;
  noPet?: boolean;
  onPet?: () => void;
  /** may leap away when tapped (only at the left edge of the screen, with room above, e.g. the Home card); otherwise it stays put */
  leaps?: boolean;
  /** something to react to, played when `id` changes (0 = nothing yet); 'wake' given before the cat has appeared finds it asleep */
  cue?: Cue;
}) {
  const { data: me, loading: meLoading } = useMe();
  const c = coatId(coat ?? me?.coat);
  const known = coat !== undefined || !meLoading; // whose cat this is; until then, draw nothing rather than a stranger
  const reduce = useReducedMotion();
  const onStage = useOnStage();
  const [rig, setRig] = useState<Rig>(mood === 'sleepy' ? 'rig_sleep' : 'rig');
  const [event, setEvent] = useState<CatEvent | null>(null);
  const [hold, setHold] = useState(false); // the bendable cat eases into the plain drawing, about to hand over
  /** The move being played and its step (−1: about to start). `x`: where the drawing was cut in, cat heights. */
  const [scene, setScene] = useState<{ move: Move | null; at: number; x: number }>({ move: null, at: -1, x: 0 });
  // whole-body motion (from the feet: scale and turn about the bottom centre)
  const [body] = useState(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), sx: new Animated.Value(1), sy: new Animated.Value(1), rot: new Animated.Value(0) }));
  const [ball] = useState(() => new Animated.Value(0)); // 0 off screen, 1 by the paws, 2 shot away
  const [clock] = useState(catClock);
  // a screen that is still loading looks like an empty one, so a cat that starts asleep appears a moment late: by then
  // it is known whether it really sleeps
  const [veil] = useState(() => new Animated.Value(mood === 'sleepy' ? 0 : 1));
  const pressed = useRef(false);
  const now = useRef({
    busy: false,
    soft: false, // busy, but a tap may take over at once
    hurry: false, // go to the move's way home
    tapped: false, // a tap waiting for that
    again: false, // tapped during a move: it gets a quick answer afterwards
    asleep: mood === 'sleepy',
    mood,
    cue: null as CueKind | null,
    cueSeen: 0,
    seenAt: mood === 'sleepy' ? Infinity : 0, // when the cat appears
    cut: 0, // sum of the cuts so far (the moving part of x has the rest)
    taps: 0,
    events: 0,
  });

  useEffect(() => {
    warm(c, ['turn', 'sit_up_l', 'leap', 'sit_l', 'wake', 'curl', ...(leaps ? (['yarn'] as const) : [])]);
  }, [c, leaps]);

  const tw = (v: Animated.Value, to: number, ms: number, ease: Ease) => Animated.timing(v, { toValue: to, duration: ms, easing: EASES[ease], useNativeDriver: NATIVE }).start();

  const beside = (what?: Aside) => {
    if (what === 'mrrp') fx.mrrp(c);
    if (what === 'land') fx.touch();
    if (what === 'ballIn') {
      ball.setValue(0);
      tw(ball, 1, YARN_ROLL, 'out');
    }
    if (what === 'ballOff') tw(ball, 2, YARN_OFF, 'linear');
  };

  /** Play a drawn move; `then` is the living cat that takes over (it loads behind the drawings meanwhile). */
  const play = async (move: Move, live: () => boolean, then: Rig = 'rig') => {
    const n = now.current;
    n.hurry = false;
    setHold(true);
    setEvent(null);
    setScene({ move, at: -1, x: n.cut }); // the strips load, still unseen
    beside(move[0].aside); // what the first step sets off starts with the tap itself
    await clock.sleep(HOLD_S * 1000 + 16);
    let x = 0;
    let due = Date.now();
    for (let i = 0; i < move.length; i++) {
      if (!live()) return;
      if (n.hurry && move[i].n !== 'turn') {
        // (once it has turned away: a turn is never cut through)
        const home = move.findIndex((s) => s.home);
        if (home > i) i = home;
        n.hurry = false;
      }
      const s = move[i];
      // a cut moves with its drawing, in the same frame; only real motion is animated
      if (s.cut !== undefined) n.cut += s.cut - x;
      x = s.to?.x ?? s.cut ?? x;
      setScene({ move, at: i, x: n.cut });
      if (i === 0) {
        setRig(then);
        n.asleep = then === 'rig_sleep';
      }
      for (const k of Object.keys(s.to ?? {}) as (keyof Body)[]) {
        const to = k === 'x' ? (x - n.cut) * height : k === 'y' ? s.to![k]! * height : s.to![k]!;
        tw(body[k], to, s.ms, (k === 'y' && s.easeY) || s.ease || 'inOut');
      }
      if (i > 0) beside(s.aside);
      // on the beat even when a frame comes late, but no drawing is ever skipped
      due = Math.max(due + s.ms, Date.now() + s.ms * 0.6);
      await clock.sleep(due - Date.now());
    }
    if (!live()) return;
    setScene({ move: null, at: -1, x: n.cut });
    setHold(false);
  };
  /** Something the living cat does itself. */
  const react = async (kind: CatEventKind, live: () => boolean) => {
    const n = now.current;
    n.soft = true;
    setEvent({ id: ++n.events, kind });
    await clock.sleep(EVENT_S[kind] * 1000);
    if (!live()) return;
    n.soft = false;
    setEvent(null);
  };
  const swap = (to: Rig) => {
    now.current.asleep = to === 'rig_sleep';
    setRig(to);
  };
  /** Not on the screen yet: it can change without a performance. */
  const unseen = () => Date.now() < now.current.seenAt;

  const onTap = async (live: () => boolean) => {
    const n = now.current;
    if (leaps && !n.asleep && !yarnPlayed) {
      yarnPlayed = true;
      fx.mrrp(c);
      return play(YARN_CHASE, live);
    }
    const tap = n.taps++ % 3;
    if (tap === 2 && n.asleep) return fx.mrrp(c), play(WAKE, live); // enough: it gets up, stretches, and lies down again
    if (tap === 1 && leaps && !n.asleep) return play(LEAP_AWAY, live);
    fx.pet(c);
    if (n.asleep) return play(STIR, live, 'rig_sleep');
    return tap === 2 ? play(HOP, live) : react('pet', live);
  };
  const onCue = async (kind: CueKind, live: () => boolean) => {
    if (kind !== 'wake') return react(kind, live);
    if (!now.current.asleep && unseen()) swap('rig_sleep');
    if (!now.current.asleep) return play(STRETCH, live);
    await clock.sleep(700); // seen asleep first
    if (live()) await play(WAKE, live);
  };
  /** Do something, then whatever came up meanwhile (a tap, a cue, another mood), until all is settled. */
  const perform = async (first?: (live: () => boolean) => Promise<void>) => {
    const n = now.current;
    n.busy = true;
    n.soft = false;
    const live = clock.start();
    if (first) await first(live);
    while (live()) {
      const cueNow = n.cue;
      if (n.tapped) {
        n.tapped = false;
        await onTap(live);
      } else if (n.asleep !== (n.mood === 'sleepy')) {
        if (unseen() || reduce) swap(n.asleep ? 'rig' : 'rig_sleep');
        else {
          n.cue = null; // waking up (or lying down) is the answer to whatever happened
          await play(n.asleep ? WAKE : LIE_DOWN, live, n.asleep ? 'rig' : 'rig_sleep');
        }
      } else if (cueNow) {
        n.cue = null;
        await onCue(cueNow, live);
      } else if (n.again) {
        n.again = false;
        if (!n.asleep) await react('pet', live);
      } else {
        n.busy = false;
        return;
      }
    }
  };

  /** Looking away when something happens: it turns back to you first (the other moves are short enough to finish). */
  const lookBack = () => {
    if (scene.move !== LOOK_AWAY) return false;
    now.current.hurry = true;
    clock.skip();
    return true;
  };

  useEffect(() => {
    if (!known || now.current.seenAt !== Infinity) return;
    now.current.seenAt = Date.now() + VEIL;
    Animated.timing(veil, { toValue: 1, delay: VEIL, duration: 120, useNativeDriver: NATIVE }).start();
  }, [known, veil]);

  // a new mood or a cue: at once, or when whatever is running ends, or when the screen is back
  useEffect(() => {
    const n = now.current;
    n.mood = mood;
    if (cue && cue.id !== n.cueSeen) {
      n.cueSeen = cue.id;
      if (cue.id > 0 && !reduce) n.cue = cue.kind;
    }
    if (!onStage || !known) return;
    if (n.busy) {
      if (n.cue) lookBack();
    } else if (n.cue || n.asleep !== (mood === 'sleepy')) perform(unseen() ? undefined : () => clock.sleep(250)); // the screen slides in first
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, cue?.id, onStage, known]);

  // out of sight (or reduced motion switched on): everything stops, and the cat is simply sitting there when you're back
  const still = !onStage || reduce;
  const [wasStill, setWasStill] = useState(still);
  if (still !== wasStill) {
    setWasStill(still);
    setScene({ move: null, at: -1, x: 0 });
    setHold(false);
    setEvent(null);
  }
  useEffect(() => {
    if (!still) return;
    const n = now.current;
    clock.stop();
    n.busy = n.soft = n.hurry = n.tapped = n.again = false;
    n.cut = 0;
    for (const k of Object.keys(body) as (keyof Body)[]) {
      body[k].stopAnimation();
      body[k].setValue(REST_BODY[k]);
    }
  }, [still, clock, body]);
  useEffect(
    () => () => {
      clock.stop();
      now.current.busy = false;
    },
    [clock],
  );

  // now and then, awake and undisturbed: mostly a look over the shoulder, sometimes a stretch
  useEffect(() => {
    if (still || !known) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        if (!now.current.busy && !now.current.asleep) perform((live) => play(Math.random() < 0.7 ? LOOK_AWAY : STRETCH, live));
        next();
      }, 22000 + Math.random() * 20000);
    };
    next();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, known]);

  const pet = () => {
    const n = now.current;
    onPet?.();
    if (reduce) return fx.pet(c);
    if (!n.busy || n.soft) return void perform(onTap);
    if (lookBack()) n.tapped = true;
    else n.again = true;
  };
  /** It gives a little under the finger at once, so a touch is always answered. */
  const press = (down: boolean) => {
    if (reduce || (down && now.current.busy && !now.current.soft)) return;
    if (!down && !pressed.current) return;
    pressed.current = down;
    tw(body.sy, down ? 0.95 : 1, down ? 70 : 120, 'out');
    tw(body.sx, down ? 1.03 : 1, down ? 70 : 120, 'out');
  };

  const temper = rig === 'rig_sleep' ? 'sleepy' : TEMPER[mood];
  const rigH = sized(RIG_OF[rig].box, height);
  // kept the same between a move's frames, so they don't redraw the living cat behind them
  const living = useMemo(
    () => (
      <RigCat
        key={rig + c}
        rig={RIG_OF[rig].rig}
        coat={c}
        height={rigH}
        temper={temper}
        paused={still}
        event={event}
        hold={hold}
        seed={c.length * 7 + 3}
        fallback={rig === 'rig' ? <Sprite name="turn" frame={2} coat={c} height={rigH} /> : <Sprite name="curl" coat={c} height={rigH} playing={false} />}
      />
    ),
    [rig, c, rigH, temper, still, event, hold],
  );
  if (!known) return <View style={{ height, minWidth: height }} />;
  const step = scene.move?.[scene.at];
  return (
    <Pressable onPress={pet} onPressIn={() => press(true)} onPressOut={() => press(false)} disabled={noPet} accessibilityRole={noPet ? undefined : 'button'} accessibilityLabel={noPet ? 'The cat' : 'Pet the cat'}>
      <Animated.View style={{ height, minWidth: height, opacity: veil, transform: [{ translateX: scene.x * height }] }}>
        <Animated.View
          style={{
            flex: 1,
            alignItems: 'center',
            transformOrigin: '50% 100%',
            transform: [
              { translateX: body.x },
              { translateY: body.y },
              { rotate: body.rot.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
              { scaleX: body.sx },
              { scaleY: body.sy },
            ],
          }}
        >
          <View style={{ position: 'absolute', bottom: 0, opacity: step ? 0 : 1 }}>{living}</View>
          {/* every strip of the move is there from the start, so a cut never waits for its picture */}
          {scene.move
            ? strips(scene.move).map((n) => (
                <View key={n} pointerEvents="none" style={{ position: 'absolute', bottom: 0, opacity: step?.n === n ? 1 : 0 }}>
                  <Sprite name={n} coat={c} height={sized(n, height)} frame={step?.n === n ? step.f : 0} flip={step?.n === n && step.flip} grounded />
                </View>
              ))
            : null}
        </Animated.View>
      </Animated.View>
      {scene.move === YARN_CHASE ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 0,
            left: '50%',
            marginLeft: -BALL / 2,
            transform: [
              { translateX: ball.interpolate({ inputRange: [0, 1, 2], outputRange: [BALL_IN * height, BALL_AT * height, BALL_OUT * height] }) },
              { rotate: ball.interpolate({ inputRange: [0, 1, 2], outputRange: [rolls(BALL_IN, height), rolls(BALL_AT, height), rolls(BALL_OUT, height)] }) },
            ],
          }}
        >
          <Sprite name="yarn" coat={c} height={BALL} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
}
