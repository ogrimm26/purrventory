import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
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
import { SINK, SPARE, TALL, TOP, WIDE, WIN } from './peek';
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

type Box = RefObject<ComponentRef<typeof View> | null>;
/** Views answer the same questions as the browser's elements (React Native's DOM API). */
const element = (box: Box) => box.current as unknown as HTMLElement | null;

/** The page under `box` is scrolling. Browsers only: there no scroll view ever says that a drag began (Screen's quiet moment). */
function useScrolling(box: Box, on: boolean): boolean {
  const [scrolling, setScrolling] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || !on) return;
    let still: ReturnType<typeof setTimeout> | undefined;
    const scrolled = (e: Event) => {
      if (!(e.target as Node).contains(element(box))) return; // a row of chips, another page
      setScrolling(true);
      clearTimeout(still);
      still = setTimeout(() => setScrolling(false), 150);
    };
    document.addEventListener('scroll', scrolled, { capture: true, passive: true }); // it doesn't bubble
    return () => {
      document.removeEventListener('scroll', scrolled, { capture: true });
      clearTimeout(still);
      setScrolling(false);
    };
  }, [box, on]);
  return scrolling;
}

/**
 * A cat that rises slowly over the top edge of what this wraps (ears first),
 * looks about and blinks slowly, then sinks back. Tap it and it ducks, ears
 * flat, and only creeps back up a good while later. Where the page is scrolled
 * so far that the header would cut its ears off, it stays down.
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
  const box = useRef<ComponentRef<typeof View>>(null);
  const scrolling = useScrolling(box, on);
  const [here, gone] = useLinger(on);
  const [y] = useState(() => new Animated.Value(0));
  const [clock] = useState(catClock);
  const [up, setUp] = useState(false); // some of it shows; the rest of the time it needn't move at all
  const [event, setEvent] = useState<CatEvent | null>(null);
  const events = useRef(0);

  /** Room for the ears below the top of the scrolled page. */
  const hasRoom = () => {
    const el = element(box);
    if (!el) return false;
    for (let page = el.parentElement; page; page = page.parentElement)
      if (page.scrollTop > 0) return el.getBoundingClientRect().top + edge - WIN >= page.getBoundingClientRect().top;
    return true;
  };

  const cue = (kind: CatEventKind) => setEvent({ id: ++events.current, kind });
  const leaving = useRef<Animated.CompositeAnimation | null>(null);
  /** Up, a look about, down again, over and over. */
  const prowl = async (wait = 0) => {
    const live = clock.start();
    if (wait) await clock.sleep(wait);
    while (live()) {
      if (!hasRoom()) {
        await clock.sleep(rand(every[0], every[1]));
        continue;
      }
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
    if (!on || scrolling) {
      // (event cleared, or the next cat to rise replays this one's scowl; after a scroll it's the same cat that comes back)
      if (here) duckOut(0, WITHDRAW, () => (setEvent(null), on || gone()));
      return;
    }
    const first = setTimeout(prowl, rand(2500, 5000));
    return () => {
      clearTimeout(first);
      clock.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, scrolling]);
  useEffect(() => () => leaving.current?.stop(), []);

  const duck = () => {
    fx.mrrp(coat);
    clock.stop();
    duckOut(80, 200, () => prowl(rand(4000, 8000)));
  };

  return (
    <View ref={box} collapsable={false} style={{ position: 'relative' }}>
      {here && coat ? (
        // a window that ends at the box's top edge hides the rest of the cat, and nothing else of it; above the label (zIndex 2) so taps reach the cat
        <View pointerEvents="box-none" style={{ position: 'absolute', right: right - SPARE, top: edge - WIN - SPARE, width: WIDE + 2 * SPARE, height: WIN + SPARE, overflow: 'hidden', zIndex: 2 }}>
          <Animated.View style={{ position: 'absolute', left: SPARE, top: SPARE, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [SINK, 0] }) }] }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Peeking cat" accessibilityHint="Makes the cat duck away" onPress={duck}>
              {/* a tap counts on the head only, not on the clear space round it */}
              <View pointerEvents="none" style={{ height: WIN, width: WIDE }}>
                <View style={{ position: 'absolute', top: TOP, left: 0 }}>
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
