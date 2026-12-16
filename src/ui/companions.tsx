import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { boxH, CatHead, Sprite } from './SpriteCat';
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
export function useHouseholdCoats(): string[] {
  const { data: me } = useMe();
  const { data: members } = useDbQuery(listMembers, [], [] as Member[]);
  const mine = me?.coat ?? 'ginger';
  const others = members.filter((m) => m.id !== me?.id).map((m) => m.coat);
  return [mine, ...(others.length ? others : ['grey'])];
}

export function useCompanions(): boolean {
  return useSettings().settings.companions;
}

/**
 * A cat napping on top of whatever this wraps (a card, a stat box). Tap it and
 * it wakes for a moment: blinks, stretches its head up, settles back down.
 */
export function Napper({ coat, children, side = 'right', size = 72, style, on: here = true }: { coat: string; children: ReactNode; side?: 'left' | 'right'; size?: number; style?: ViewStyle; on?: boolean }) {
  useTheme();
  const on = useCompanions() && here;
  // disturbed, it slinks down behind the card, then creeps back up a while later and settles again
  const [sink] = useState(() => new Animated.Value(0));
  const away = useRef(false);
  const k = (size * 0.8) / boxH('sleep');
  const h = boxH('sleep') * k;
  const win = h + 8; // the window it sits in ends at the card's top edge, so it can slip out of sight
  const disturb = async () => {
    if (away.current) return;
    away.current = true;
    fx.pet('purr');
    await run(ease(sink, 1, 650, Easing.in(Easing.cubic)));
    await sleep(rand(4000, 8000));
    await run(ease(sink, 0.55, 1300, Easing.out(Easing.quad))); // ears first…
    await sleep(700);
    await run(ease(sink, 0, 900, Easing.inOut(Easing.cubic))); // …then back on top, asleep again
    away.current = false;
  };
  return (
    <View style={[{ position: 'relative' }, on ? style : undefined]}>
      {children}
      {on ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', top: -win + 6, [side]: 8, height: win, overflow: 'hidden', justifyContent: 'flex-end' }}>
          <Animated.View style={{ transform: [{ translateY: sink.interpolate({ inputRange: [0, 1], outputRange: [0, win + 4] }) }, ...(side === 'left' ? [{ scaleX: -1 }] : [])] }}>
            <Pressable accessibilityLabel="Sleeping cat" onPress={disturb}>
              <RigCat rig="sleep" coat={coat} height={h} temper="sleepy" seed={coat.length * 13 + 5} fallback={<Sprite name="sleep" coat={coat} height={h} playing={false} />} />
            </Pressable>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A cat head that rises slowly over the top edge of what this wraps, looks
 * around, blinks, and sinks back. Tap it for a trill.
 */
export function Peeker({ coat, children, every = [9000, 18000], right = 22 }: { coat: string; children: ReactNode; every?: [number, number]; right?: number }) {
  useTheme();
  const on = useCompanions();
  const [y] = useState(() => new Animated.Value(0));
  const [look] = useState(() => new Animated.Value(0));
  const [blink, setBlink] = useState(false);
  const size = 46;

  useEffect(() => {
    if (!on) return;
    let alive = true;
    (async () => {
      await sleep(rand(2500, 5000));
      while (alive) {
        await run(ease(y, 1, 1100));
        await sleep(600);
        if (!alive) break;
        await run(ease(look, Math.random() < 0.5 ? -1 : 1, 700));
        await sleep(800);
        if (!alive) break;
        setBlink(true);
        await sleep(650);
        if (!alive) break;
        setBlink(false);
        await run(ease(look, 0, 600));
        await sleep(900);
        await run(ease(y, 0, 1000));
        await sleep(rand(every[0], every[1]));
      }
    })();
    return () => {
      alive = false;
    };
  }, [on, y, look, every]);

  return (
    <View style={{ position: 'relative' }}>
      {on ? (
        // the head is clipped by a window that ends at the wrapped element's top edge
        <View pointerEvents="box-none" style={{ position: 'absolute', right, top: -size * 0.62, width: size, height: size * 0.62 + 2, overflow: 'hidden', zIndex: 0 }}>
          <Animated.View style={{ transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [size * 0.65, 0] }) }, { rotate: look.interpolate({ inputRange: [-1, 1], outputRange: ['-10deg', '10deg'] }) }] }}>
            <Pressable
              accessibilityLabel="Peeking cat"
              onPress={() => {
                fx.mrrp();
                setBlink(true);
                setTimeout(() => setBlink(false), 700);
              }}
            >
              <View style={{ height: size * 0.62 + 2, width: size, overflow: 'hidden' }}>
                <View style={{ position: 'absolute', top: 2, left: -size * 0.18 }}>
                  <RigCat rig="sit" coat={coat} height={size * 2.0} temper={blink ? 'content' : 'alert'} seed={coat.length * 3 + 11} fallback={<CatHead coat={coat} size={size} face="face_curious" />} />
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
export function BatPaw({ coat, children, every = [14000, 30000] }: { coat: string; children: ReactNode; every?: [number, number] }) {
  const scheme = useTheme();
  const on = useCompanions();
  const [reach] = useState(() => new Animated.Value(0));
  const [nudge] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);
  const paw = useMemo(
    () => pawSvg(coat, C.catLine),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coat, scheme],
  );
  const W = 112;
  const H = 56;

  useEffect(() => {
    if (!on) return;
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
          <Pressable
            accessibilityLabel="A cat's paw"
            onPress={() => {
              fx.mrrp();
              Animated.parallel([ease(reach, 0, 380), ease(nudge, 0, 300)]).start(() => setShown(false));
            }}
          >
            <SvgXml xml={paw} width={W} height={H} />
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}
