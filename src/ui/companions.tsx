import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { boxH, boxW, CatHead, coatId, Sprite, warm } from './SpriteCat';
import type { SpriteName } from '@/cats/sprites';
import { RigCat } from './RigCat';
import { Animated, Easing, Platform, Pressable, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { pawSvg } from '@/cats/pawSvg';
import { listMembers, type Member } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { fx } from './feedback';
import { useSettings, useTheme } from './settings';
import { useMe } from './useMe';
import { C } from './theme';
import { useReducedMotion } from './motion';
import { useCompanionStage } from './companionState';
export { sheetOpen } from './companionState';

/**
 * Cats that live in the interface: one naps on top of a card, one peeks over a
 * field's edge, and now and then a paw reaches in from the side of the screen
 * to bat at a card (as cats do with anything on a table). All of it is slow,
 * occasional, tappable, and can be switched off in Settings.
 */

const NATIVE = Platform.OS !== 'web';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const run = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));
const ease = (v: Animated.Value, to: number, ms: number, e = Easing.inOut(Easing.cubic)) => Animated.timing(v, { toValue: to, duration: ms, easing: e, useNativeDriver: NATIVE });
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Coats of the household: mine first, then the others. */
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
  const reducedMotion = useReducedMotion();
  return useSettings().settings.companions && stageIsClear && !reducedMotion;
}

/**
 * A cat napping on top of whatever this wraps (a card, a stat box). Poke it and
 * it wakes like a cat: lifts its head, sits up, hops down behind the card and is
 * gone. A while later its ears and eyes rise over the edge, it checks the coast
 * is clear, hops back up, turns round and lies down to sleep again. Every move
 * is the drawn cat (the lie-down and jump frames), never the picture sliding.
 */
export function Napper({ coat, children, side = 'right', size = 100, style, on: here = true }: { coat?: string; children: ReactNode; side?: 'left' | 'right'; size?: number; style?: ViewStyle; on?: boolean }) {
  useTheme();
  const on = useCompanions() && here && !!coat;
  // one scale for every pose; the sleeping rig is the curl's last frame, so it is sized by the curl's box and
  // the cat never changes size when it wakes or settles
  const k = (size * 0.6) / boxH('curl');
  const hOf = (n: SpriteName) => boxH(n) * k;
  const h = hOf('curl');
  const wCat = boxW('curl') * k;
  const hJ = hOf('jump');
  const winH = hJ * 1.6; // room above the card for sitting up and hopping
  const winW = wCat + size * 2;
  const [pose, setPose] = useState<{ n: SpriteName; f: number } | null>(null); // null: the breathing, sleeping rig
  const [mix] = useState(() => new Animated.Value(0)); // 1: a drawn pose is showing
  const [m] = useState(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), rot: new Animated.Value(0), sx: new Animated.Value(1), sy: new Animated.Value(1) }));
  const away = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    if (coat) warm(coatId(coat), ['wake', 'curl', 'leap']); // first cut must not show an empty frame while a strip loads
  }, [coat]);
  useEffect(() => {
    if (on) return;
    generation.current += 1;
    away.current = false;
    m.x.stopAnimation(); m.y.stopAnimation(); m.rot.stopAnimation(); m.sx.stopAnimation(); m.sy.stopAnimation();
    m.x.setValue(0); m.y.setValue(0); m.rot.setValue(0); m.sx.setValue(1); m.sy.setValue(1);
    mix.setValue(0);
  }, [on, m, mix]);
  const frames = async (n: SpriteName, seq: number[], ms: number[], current: () => boolean) => {
    for (let i = 0; i < seq.length; i++) {
      if (!current()) return false;
      setPose({ n, f: seq[i] });
      await sleep(ms[i]);
    }
    return current();
  };
  const squash = (sx: number, sy: number, ms: number) => Animated.parallel([ease(m.sx, sx, ms, Easing.out(Easing.quad)), ease(m.sy, sy, ms, Easing.out(Easing.quad))]);
  const disturb = async () => {
    if (away.current || !coat || !on) return;
    away.current = true;
    const g = ++generation.current;
    const current = () => on && generation.current === g;
    fx.pet('purr');
    // wakes the way a cat does: a stir, an ear twitches, the eyes half open, the head comes up
    await run(squash(1.04, 0.95, 90)); if (!current()) return;
    setPose({ n: 'wake', f: 0 });
    mix.setValue(1); // …under which the living curl hands over to the drawn one (same pose, same size)
    await run(squash(1, 1, 120)); if (!current()) return;
    if (!(await frames('wake', [1, 2, 3], [300, 380, 260], current))) return;
    // slips down behind its tile, nose first, never upward: lying with its head up, tip forward, sink past the edge
    setPose({ n: 'curl', f: 1 });
    await run(squash(1.04, 0.94, 110)); if (!current()) return;
    await run(Animated.parallel([ease(m.rot, 12, 120, Easing.inOut(Easing.quad)), squash(1, 1, 120)])); if (!current()) return;
    await run(
      Animated.parallel([
        ease(m.y, hJ * 1.1, 380, Easing.in(Easing.quad)), // straight down behind the tile's top edge
        ease(m.x, -0.1 * size, 380, Easing.inOut(Easing.quad)), // and a little inward, so the nose stays inside the tile
        ease(m.rot, 26, 380, Easing.in(Easing.quad)), // tail goes last
      ]),
    ); if (!current()) return;
    // gone; a while later the ears and eyes come up over the edge
    await sleep(rand(4000, 8000)); if (!current()) return;
    m.x.setValue(0);
    m.rot.setValue(0);
    // the curl's first frames now sit on the floor like the rest (were drawn ~0.04 hJ higher), so its peek rises 0.04 hJ more
    m.y.setValue(hJ * 1.01);
    setPose({ n: 'curl', f: 0 });
    await run(ease(m.y, hJ * 0.68, 300, Easing.out(Easing.quad))); if (!current()) return;
    await run(ease(m.y, hJ * 0.32, 380, Easing.inOut(Easing.quad))); if (!current()) return;
    await sleep(450); if (!current()) return;
    // coast clear: front paws onto the ledge, a low scramble up, the hind legs land
    setPose({ n: 'leap', f: 5 });
    await run(Animated.parallel([ease(m.y, hJ * 0.2, 160, Easing.out(Easing.quad)), squash(0.97, 1.04, 160)])); if (!current()) return;
    await run(Animated.parallel([ease(m.y, -0.04 * hJ, 150, Easing.out(Easing.quad)), squash(1, 1, 150)])); if (!current()) return;
    setPose({ n: 'leap', f: 6 });
    await run(Animated.parallel([ease(m.y, 0, 110, Easing.in(Easing.quad)), squash(1.06, 0.92, 110)])); if (!current()) return;
    await run(squash(1, 1, 150)); if (!current()) return;
    await sleep(250); if (!current()) return;
    // settles back to sleep, staying low: lies down and curls up, tail last
    if (!(await frames('curl', [0, 1, 2, 3, 4], [320, 240, 240, 260, 320], current))) return;
    mix.setValue(0);
    setPose(null);
    away.current = false;
  };
  return (
    <View style={[{ position: 'relative' }, style]}>
      {children}
      {on && coat ? (
        // the window it lives in ends at the card's top edge, so it can drop out of sight behind the card
        <View pointerEvents="box-none" style={{ position: 'absolute', top: -winH + 4, [side]: 8 - (winW - wCat) / 2, width: winW, height: winH, overflow: 'hidden' }}>
          <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 0, left: (winW - wCat) / 2, width: wCat, height: winH, alignItems: 'center', justifyContent: 'flex-end', transform: side === 'left' ? [{ scaleX: -1 }] : undefined }}>
            <Animated.View
              style={{
                alignItems: 'center',
                justifyContent: 'flex-end',
                transformOrigin: '50% 100%',
                transform: [{ translateX: m.x }, { translateY: m.y }, { rotate: m.rot.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) }, { scaleX: m.sx }, { scaleY: m.sy }],
              }}
            >
              <Pressable accessibilityRole="button" accessibilityLabel="Sleeping cat" accessibilityHint="Wakes the cat briefly" onPress={disturb} style={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                <Animated.View style={{ opacity: mix.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                  <RigCat key={coat} rig="sleep" coat={coat} height={h} temper="sleepy" paused={!on} seed={coat.length * 13 + 5} fallback={<Sprite name="curl" coat={coat} height={h} playing={false} />} />
                </Animated.View>
                {pose ? (
                  <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom: 0, opacity: mix }}>
                    <Sprite name={pose.n} coat={coat} height={hOf(pose.n)} frame={pose.f} grounded />
                  </Animated.View>
                ) : null}
              </Pressable>
            </Animated.View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A cat that rises slowly over the top edge of what this wraps (ears first),
 * looks about and blinks, then sinks back. Tap it and it ducks out of sight at
 * once, and only creeps back up a good while later.
 */
export function Peeker({
  coat,
  children,
  every = [9000, 18000],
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
  const [y] = useState(() => new Animated.Value(0));
  const [blink, setBlink] = useState(false);
  const gen = useRef(0); // bumped by a tap: whatever the cat was doing is abandoned
  const hideUntil = useRef(0);
  const size = 46;
  const WIN = size * 0.92; // ears, eyes and cheeks show when it's fully up
  // the living cat's head, whiskers included, is ~1.1 × size wide: the window is wide enough for all of it, so
  // its outline is never cut off on the left (it was 1 × size with the head shifted left, clipping its cheek)
  const WIDE = size * 1.22;

  useEffect(() => {
    if (!on) {
      gen.current += 1;
      y.stopAnimation(); y.setValue(0);
      return;
    }
    let alive = true;
    (async () => {
      await sleep(rand(2500, 5000));
      while (alive) {
        while (alive && Date.now() < hideUntil.current) await sleep(300);
        const g = gen.current;
        const ok = () => alive && g === gen.current;
        await run(ease(y, 1, 650, Easing.out(Easing.cubic))); // up to the eyes in one smooth rise (ear tips pass quickly)
        if (!ok()) continue;
        await sleep(1400);
        if (!ok()) continue;
        setBlink(true);
        await sleep(1600);
        if (!ok()) continue;
        setBlink(false);
        await sleep(900);
        if (!ok()) continue;
        await run(ease(y, 0, 1100));
        if (!ok()) continue;
        await sleep(rand(every[0], every[1]));
      }
    })();
    return () => {
      alive = false;
    };
  }, [on, y, every]);

  const duck = () => {
    fx.mrrp();
    gen.current += 1;
    hideUntil.current = Date.now() + rand(4000, 8000);
    setBlink(false);
    y.stopAnimation();
    Animated.timing(y, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start();
  };

  return (
    <View style={{ position: 'relative' }}>
      {on && coat ? (
        // the head is clipped by a window that ends at the wrapped element's top edge
        // a window tall enough to show the eyes, above the label (zIndex 2) so taps reach the cat, ending at the box's top edge
        <View pointerEvents="box-none" style={{ position: 'absolute', right, top: edge - WIN, width: WIDE, height: WIN, overflow: 'hidden', zIndex: 2 }}>
          <Animated.View style={{ transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [WIN + 8, 0] }) }] }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Peeking cat" accessibilityHint="Makes the cat duck away" onPress={duck}>
              <View style={{ height: WIN, width: WIDE, overflow: 'hidden' }}>
                <View style={{ position: 'absolute', top: 2, left: size * 0.06 }}>
                  <RigCat key={coat} rig="sit" coat={coat} height={size * 2.0} temper={blink ? 'content' : 'alert'} paused={!on} seed={coat.length * 3 + 11} fallback={<CatHead coat={coat} size={size} face="face_curious" />} />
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
 * at the wrapped card twice (the card gets nudged), then withdraws. Tap the
 * paw and it pulls back with a trill.
 */
export function BatPaw({ coat, children, every = [14000, 30000] }: { coat?: string; children: ReactNode; every?: [number, number] }) {
  const scheme = useTheme();
  const on = useCompanions() && !!coat;
  const [reach] = useState(() => new Animated.Value(0));
  const [nudge] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);
  const paw = useMemo(
    () => pawSvg(coat ?? 'ginger', C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, scheme],
  );
  const W = 112;
  const H = 56;

  useEffect(() => {
    if (!on) {
      reach.stopAnimation(); nudge.stopAnimation(); reach.setValue(0); nudge.setValue(0);
      return;
    }
    let alive = true;
    (async () => {
      await sleep(rand(5000, 9000));
      while (alive) {
        setShown(true);
        await run(ease(reach, 0.75, 900, Easing.out(Easing.cubic))); // creep in
        await sleep(500);
        for (let i = 0; i < 2 && alive; i++) {
          // bat: the paw darts the last bit, the card gets pushed a little
          await run(Animated.parallel([ease(reach, 1, 160, Easing.out(Easing.quad)), Animated.sequence([Animated.delay(90), ease(nudge, 1, 120, Easing.out(Easing.quad))])]));
          await run(Animated.parallel([ease(reach, 0.75, 320), ease(nudge, 0, 420)]));
          await sleep(380);
        }
        await sleep(400);
        await run(ease(reach, 0, 800));
        if (alive) setShown(false);
        await sleep(rand(every[0], every[1]));
      }
    })();
    return () => {
      alive = false;
    };
  }, [on, reach, nudge, every]);

  return (
    <View style={{ position: 'relative' }}>
      <Animated.View style={{ transform: [{ translateX: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }, { rotate: nudge.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-0.6deg'] }) }] }}>{children}</Animated.View>
      {on && shown ? (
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
