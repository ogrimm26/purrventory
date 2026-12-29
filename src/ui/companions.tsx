import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Sprite } from './SpriteCat';
import { RigCat } from './RigCat';
import type { Attention, CatEvent, CatEventKind } from '@/cats/behaviour';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { PAW, pawSvg } from '@/cats/pawSvg';
import { listMembers, type Member } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { fx } from './feedback';
import { useSettings, useTheme } from './settings';
import { useMe } from './useMe';
import { SPRING, useReducedMotion } from './motion';
import { useColumn } from './wide';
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
const AT_YOU: Attention = { x: 0, y: 0, on: true, stroke: false };
/** How far up it is with its ears and the flower over the edge, and its eyes still behind it. */
const EARS = 0.6;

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
 * A cat that rises over the top edge of what this wraps: ears first, a pause
 * to listen, then its eyes. It looks to one side, to the other, at you, blinks
 * slowly, and sinks back the way it came. Tap it and it ducks, ears
 * flat, and only creeps back up a good while later. Where the page is scrolled
 * so far that the header would cut its ears off, it stays down.
 */
export function Peeker({
  coat,
  children,
  every = PEEK_EVERY,
  right = 22,
}: {
  coat?: string;
  children: ReactNode;
  every?: [number, number];
  right?: number;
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
  const mind = useSharedValue(AT_YOU);
  const look = (x: number, y = 0) => mind.set({ x, y, on: true, stroke: false });

  /** Room for the ears below the top of the scrolled page. */
  const hasRoom = () => {
    const el = element(box);
    if (!el) return false;
    for (let page = el.parentElement; page; page = page.parentElement)
      if (page.scrollTop > 0) return el.getBoundingClientRect().top - WIN >= page.getBoundingClientRect().top;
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
      const side = Math.random() < 0.5 ? -1 : 1;
      setUp(true);
      look(0.9 * side);
      ease(y, EARS, 420, Easing.out(Easing.cubic)).start(); // two ears and a flower: is anyone there?
      await clock.sleep(420 + rand(260, 520));
      if (!live()) return;
      Animated.spring(y, { toValue: 1, stiffness: 150, damping: 17, mass: 1, useNativeDriver: NATIVE }).start(); // up to the eyes, looking to one side
      await clock.sleep(460 + rand(350, 700));
      if (!live()) return;
      look(-0.9 * side, 0.2);
      await clock.sleep(rand(700, 1200));
      if (!live()) return;
      look(0);
      await clock.sleep(450);
      if (!live()) return;
      cue('blink');
      await clock.sleep(rand(1900, 2800));
      if (!live()) return;
      look(0.4 * side, 0.7); // down at what it stands behind, then after it
      ease(y, EARS, 420).start();
      await clock.sleep(420 + rand(160, 320));
      if (!live()) return;
      ease(y, 0, 340, Easing.in(Easing.quad)).start();
      await clock.sleep(380);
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
        <View pointerEvents="box-none" style={{ position: 'absolute', right: right - SPARE, top: -WIN - SPARE, width: WIDE + 2 * SPARE, height: WIN + SPARE, overflow: 'hidden', zIndex: 2 }}>
          <Animated.View style={{ position: 'absolute', left: SPARE, top: SPARE, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [SINK, 0] }) }] }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Peeking cat" accessibilityHint="Makes the cat duck away" onPress={duck}>
              {/* a tap counts on the head only, not on the clear space round it */}
              <View pointerEvents="none" style={{ height: WIN, width: WIDE }}>
                <View style={{ position: 'absolute', top: TOP, left: 0 }}>
                  <RigCat key={coat} rig="sit" coat={coat} height={TALL} temper="alert" paused={!up} event={event} mind={mind} seed={coat.length * 3 + 11} fallback={<Sprite name="turn" frame={2} coat={coat} height={TALL} />} />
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
 * How far the paw comes in from the screen's edge, pt: over the card's edge (16), and at a pat a little more. What a row
 * says ends 32 from the screen's edge (16 round the list, 14 + 2 inside the card): the paw never gets that far.
 */
const REACH = 19;
const PAT = 27;
/** The paw's bend at the wrist, degrees: held up before a pat, and down on it. */
const RAISED = 20;
const FLAT = -9;

/**
 * Every so often a paw reaches in from the right edge of the screen, feels for the wrapped card, lifts, and gives it two
 * pats (the card gives a little each time), then slides away again.
 */
export function BatPaw({ coat, children, every = BAT_EVERY }: { coat?: string; children: ReactNode; every?: [number, number] }) {
  const { side } = useColumn();
  const on = useCompanions() && !!coat && !side; // in the middle of a wide window there is no edge to reach in from
  const [reach] = useState(() => new Animated.Value(0));
  const [bend] = useState(() => new Animated.Value(0));
  const [press] = useState(() => new Animated.Value(0)); // the toes, flattened against the card
  const [nudge] = useState(() => new Animated.Value(0));
  const [clock] = useState(catClock);
  const [shown, setShown] = useState(false);
  // kept between frames: only the views round the pictures move
  const { leg, paw } = useMemo(() => {
    const art = pawSvg(coat ?? 'ginger');
    return { leg: <SvgXml xml={art.leg} width={PAW.w} height={PAW.h} />, paw: <SvgXml xml={art.paw} width={PAW.w} height={PAW.h} /> };
  }, [coat]);

  const prowl = async () => {
    const live = clock.start();
    const out = Easing.out(Easing.quad);
    /** Up, and down on the card: `k` is how hard. */
    const pat = async (k: number) => {
      ease(bend, RAISED * k, 150, out).start();
      ease(reach, REACH - 2, 150, out).start();
      await clock.sleep(150 + 50);
      if (!live()) return;
      ease(bend, FLAT, 85, Easing.in(Easing.quad)).start();
      ease(reach, REACH + (PAT - REACH) * k, 85, Easing.in(Easing.quad)).start();
      await clock.sleep(75);
      if (!live()) return;
      ease(press, k, 50, out).start();
      ease(nudge, k, 90, out).start();
      await clock.sleep(100);
      if (!live()) return;
      ease(press, 0, 130, out).start();
      Animated.spring(nudge, { toValue: 0, ...SPRING.pop, useNativeDriver: NATIVE }).start();
    };
    while (live()) {
      setShown(true);
      ease(bend, -5, 0).start();
      ease(reach, REACH, 640, Easing.out(Easing.cubic)).start(); // creep in, low
      await clock.sleep(640 + 280);
      if (!live()) return;
      await pat(1);
      if (!live()) return;
      await clock.sleep(40);
      if (!live()) return;
      await pat(0.7);
      if (!live()) return;
      await clock.sleep(380);
      if (!live()) return;
      ease(bend, 4, 260).start(); // the toes trail behind
      ease(reach, 0, 480, Easing.inOut(Easing.quad)).start();
      await clock.sleep(520);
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
    const back = Animated.parallel([ease(reach, 0, WITHDRAW, Easing.in(Easing.quad)), ease(bend, 0, WITHDRAW), ease(press, 0, WITHDRAW), ease(nudge, 0, WITHDRAW)]);
    back.start(({ finished }) => finished && setShown(false));
    return () => back.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  const wrist = `${(PAW.wristX / PAW.w) * 100}% ${(PAW.wristY / PAW.h) * 100}%`;
  return (
    <View style={{ position: 'relative' }}>
      <Animated.View style={{ transform: [{ translateX: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }, { rotate: nudge.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-0.5deg'] }) }] }}>{children}</Animated.View>
      {shown && coat ? (
        <Animated.View
          pointerEvents="none"
          aria-hidden
          style={{ position: 'absolute', right: -PAW.w - 16, top: '50%', marginTop: -PAW.h / 2 + 4, width: PAW.w, height: PAW.h, transform: [{ translateX: reach.interpolate({ inputRange: [0, 100], outputRange: [0, -100] }) }] }} // starts just off-screen (cards sit 16 px from the edge)
        >
          <View style={{ position: 'absolute' }}>{leg}</View>
          <Animated.View
            style={{
              position: 'absolute',
              transformOrigin: wrist,
              transform: [
                { rotate: bend.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
                { scaleX: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
                { scaleY: press.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) },
              ],
            }}
          >
            {paw}
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}
