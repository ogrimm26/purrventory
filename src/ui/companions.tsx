import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Sprite } from './SpriteCat';
import { RigCat } from './RigCat';
import type { CatEvent, CatEventKind } from '@/cats/behaviour';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { pawSvg } from '@/cats/pawSvg';
import { listMembers, type Member } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { fx } from './feedback';
import { useSettings, useTheme } from './settings';
import { useMe } from './useMe';
import { C } from './theme';
import { useReducedMotion } from './motion';
import { useCompanionStage, useOnStage } from './companionState';
import { catClock } from './catClock';
export { sheetOpen } from './companionState';

/**
 * Cats that live in the interface: one peeks over a field's edge, and now and
 * then a paw reaches in from the side of the screen to bat at a card (as cats do
 * with anything on a table). All of it is slow and occasional, and can be
 * switched off in Settings. When you scroll, type or open a sheet they draw back
 * quickly, never vanish, and come back later.
 */

const NATIVE = Platform.OS !== 'web';
const ease = (v: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.cubic)) => Animated.timing(v, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Drawing back when you're busy, ms. */
const WITHDRAW = 160;

/** Coats of the household: mine first, then the others. Empty until both are loaded, so no cat ever shows in the wrong coat. */
export function useHouseholdCoats(): (string | undefined)[] {
  const { data: me, loading: l1 } = useMe();
  const { data: members, loading: l2 } = useDbQuery(listMembers, [], [] as Member[]);
  if (l1 || l2 || !me) return [];
  const others = members.filter((m) => m.id !== me.id).map((m) => m.coat);
  return [me.coat, ...(others.length ? others : ['grey'])];
}

export function useCompanions(): boolean {
  const stageIsClear = useCompanionStage();
  const seen = useOnStage();
  const reducedMotion = useReducedMotion();
  return useSettings().settings.companions && stageIsClear && seen && !reducedMotion;
}

// module constants: a default written in the parameters would be a new array, and a restarted cat, at every render
const PEEK_EVERY: [number, number] = [9000, 18000];
const BAT_EVERY: [number, number] = [14000, 30000];

/** Stays true for as long as a cat needs to draw back after `on` ends (`gone` says it has). */
function useLinger(on: boolean): [boolean, () => void] {
  const [here, setHere] = useState(on);
  if (on && !here) setHere(true);
  return [here, () => setHere(false)];
}

/**
 * A cat that rises slowly over the top edge of what this wraps (ears first),
 * looks about and blinks slowly, then sinks back. Tap it and it ducks, ears
 * flat, and only creeps back up a good while later.
 */
export function Peeker({
  coat,
  children,
  every = PEEK_EVERY,
  right = 22,
  edge = 0,
}: {
  coat?: string;
  children: ReactNode;
  every?: [number, number];
  right?: number;
  /** how far below the wrapped element's top its visible edge is (e.g. a field's label above the box), pt */
  edge?: number;
}) {
  useTheme();
  const on = useCompanions() && !!coat;
  const [here, gone] = useLinger(on);
  const [y] = useState(() => new Animated.Value(0));
  const [clock] = useState(catClock);
  const [up, setUp] = useState(false); // some of it shows; the rest of the time it needn't move at all
  const [event, setEvent] = useState<CatEvent | null>(null);
  const events = useRef(0);
  const TALL = 88; // the whole cat's height, most of it below the edge
  const WIN = TALL * 0.5; // ears, eyes and nose show when it's fully up
  // the head, whiskers and a tilt included, is ~0.8 of that wide: the window takes all of it, so its outline is never cut off
  const WIDE = TALL * 0.84;

  const cue = (kind: CatEventKind) => setEvent({ id: ++events.current, kind });
  const leaving = useRef<Animated.CompositeAnimation | null>(null);
  /** Up, a look about, down again, over and over. */
  const prowl = async (wait = 0) => {
    const live = clock.start();
    if (wait) await clock.sleep(wait);
    while (live()) {
      setUp(true);
      ease(y, 1, 650, Easing.out(Easing.cubic)).start(); // up to the eyes in one smooth rise (ear tips pass quickly)
      await clock.sleep(650 + 1300);
      if (!live()) return;
      cue('blink');
      await clock.sleep(2500);
      if (!live()) return;
      ease(y, 0, 1100).start();
      await clock.sleep(1150);
      if (!live()) return;
      setUp(false);
      await clock.sleep(rand(every[0], every[1]));
    }
  };
  /** Ears flat, eyes narrowed, then down out of sight. */
  const duckOut = (delay: number, ms: number, then: () => void) => {
    cue('duck');
    leaving.current?.stop();
    leaving.current = Animated.sequence([Animated.delay(delay), ease(y, 0, ms, Easing.in(Easing.quad))]);
    leaving.current.start(({ finished }) => {
      if (!finished) return;
      setUp(false);
      then();
    });
  };

  useEffect(() => {
    if (!on) {
      if (here) duckOut(0, WITHDRAW, () => (setEvent(null), gone())); // or the next cat to rise replays this one's scowl
      return;
    }
    const first = setTimeout(prowl, rand(2500, 5000));
    return () => {
      clearTimeout(first);
      clock.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  useEffect(() => () => leaving.current?.stop(), []);

  const duck = () => {
    fx.mrrp();
    clock.stop();
    duckOut(80, 200, () => prowl(rand(4000, 8000)));
  };

  return (
    <View style={{ position: 'relative' }}>
      {here && coat ? (
        // the head is clipped by a window that ends at the wrapped element's top edge
        // a window tall enough to show the eyes, above the label (zIndex 2) so taps reach the cat, ending at the box's top edge
        <View pointerEvents="box-none" style={{ position: 'absolute', right, top: edge - WIN, width: WIDE, height: WIN, overflow: 'hidden', zIndex: 2 }}>
          <Animated.View style={{ transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [WIN + 8, 0] }) }] }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Peeking cat" accessibilityHint="Makes the cat duck away" onPress={duck}>
              <View style={{ height: WIN, width: WIDE, overflow: 'hidden' }}>
                <View style={{ position: 'absolute', top: 2, left: 0 }}>
                  <RigCat key={coat} rig="sit" coat={coat} height={TALL} temper="alert" paused={!up} event={event} seed={coat.length * 3 + 11} fallback={<Sprite name="turn" frame={2} coat={coat} height={TALL} />} />
                </View>
              </View>
            </Pressable>
          </Animated.View>
        </View>
      ) : null}
      <View style={{ zIndex: 1 }}>{children}</View>
    </View>
  );
}

/**
 * Every so often a paw reaches in from the right edge of the screen and bats
 * at the wrapped card's edge (the card gets nudged), then withdraws. It stays
 * short of what the card says.
 */
export function BatPaw({ coat, children, every = BAT_EVERY }: { coat?: string; children: ReactNode; every?: [number, number] }) {
  const scheme = useTheme();
  const on = useCompanions() && !!coat;
  const [reach] = useState(() => new Animated.Value(0));
  const [nudge] = useState(() => new Animated.Value(0));
  const [clock] = useState(catClock);
  const [shown, setShown] = useState(false);
  const paw = useMemo(
    () => pawSvg(coat ?? 'ginger', C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, scheme],
  );
  const W = 112;
  const H = 56;

  const prowl = async () => {
    const live = clock.start();
    while (live()) {
      setShown(true);
      ease(reach, 0.38, 700, Easing.out(Easing.cubic)).start(); // creep in
      await clock.sleep(700 + 300);
      if (!live()) return;
      // bat: the paw darts the last bit, the card gets pushed a little
      ease(reach, 0.55, 160, Easing.out(Easing.quad)).start();
      await clock.sleep(90);
      if (!live()) return;
      ease(nudge, 1, 120, Easing.out(Easing.quad)).start();
      await clock.sleep(120);
      if (!live()) return;
      ease(reach, 0.38, 320).start();
      ease(nudge, 0, 420).start();
      await clock.sleep(420 + 150);
      if (!live()) return;
      ease(reach, 0, 500).start();
      await clock.sleep(550);
      if (!live()) return;
      setShown(false);
      await clock.sleep(rand(every[0], every[1]));
    }
  };

  useEffect(() => {
    if (on) {
      const first = setTimeout(prowl, rand(5000, 9000));
      return () => {
        clearTimeout(first);
        clock.stop();
      };
    }
    const back = Animated.parallel([ease(reach, 0, WITHDRAW, Easing.in(Easing.quad)), ease(nudge, 0, WITHDRAW)]);
    back.start(({ finished }) => finished && setShown(false));
    return () => back.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  return (
    <View style={{ position: 'relative' }}>
      <Animated.View style={{ transform: [{ translateX: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }, { rotate: nudge.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-0.6deg'] }) }] }}>{children}</Animated.View>
      {shown && coat ? (
        <Animated.View
          style={{
            position: 'absolute',
            right: -W - 16, // starts just off-screen (cards sit 16 px from the edge)
            top: '50%',
            marginTop: -H / 2,
            transform: [{ translateX: reach.interpolate({ inputRange: [0, 1], outputRange: [0, -W * 0.82] }) }],
          }}
        >
          <View pointerEvents="none" accessible={false}>
            <SvgXml xml={paw} width={W} height={H} />
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
