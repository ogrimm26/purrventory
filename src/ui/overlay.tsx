import { useEffect, useRef, useState } from 'react';
import { boxH, boxW, Sprite } from './SpriteCat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Animated, Dimensions, Easing, Modal, Platform, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { Mood } from '@/cats/catSvg';
import { act, type StockView } from '@/db/repo';
import { C, R } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Button, CatFace, FreshBadge, Icon, ItemIcon, T } from './components';
import type { IconName } from './icons';
import { useMe } from './useMe';

const NATIVE = Platform.OS !== 'web';

// ------------------------------------------------------------------ bus

interface ToastMsg {
  id: number;
  text: string;
  mood?: Mood;
  icon?: IconName;
  action?: { label: string; onPress: () => void };
}
type Listener = {
  walk?: () => void;
  toast?: (t: ToastMsg) => void;
  celebrate?: () => void;
  sheet?: (item: StockView) => void;
};
const L: Listener = {};
let seq = 0;

/** A little cat pops up from the bottom with a message. */
export function toast(text: string, opts: { mood?: Mood; icon?: IconName; action?: { label: string; onPress: () => void } } = {}) {
  L.toast?.({ id: ++seq, text, ...opts });
}
/** Paw-print confetti. */
export function celebrate() {
  L.celebrate?.();
}
/** The cat dashes across the bottom of the screen (after adding something). */
export function catWalk() {
  L.walk?.();
}
/** Long-press quick actions for an item. */
export function openItemSheet(item: StockView) {
  L.sheet?.(item);
}

// ------------------------------------------------------------------ host

export function OverlayHost() {
  return (
    <>
      <Confetti />
      <CatDash />
      <Toast />
      <ItemSheet />
    </>
  );
}

function Toast() {
  useTheme();
  const { data: me } = useMe();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const [y] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    L.toast = (t) => {
      setMsg(t);
      y.setValue(0);
      Animated.timing(y, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.timing(y, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(() => setMsg(null));
      }, t.action ? 4500 : 2300);
    };
    return () => {
      L.toast = undefined;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [y]);

  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents={msg.action ? 'box-none' : 'none'}
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 92,
        alignItems: 'center',
        opacity: y,
        transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }, { scale: y.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: C.card,
          borderWidth: 2,
          borderColor: C.ink,
          borderRadius: R.pill,
          paddingVertical: 6,
          paddingLeft: 6,
          paddingRight: 16,
          maxWidth: 420,
          shadowColor: C.shadow,
          shadowOpacity: 0.2,
          shadowOffset: { width: 0, height: 4 },
          shadowRadius: 0,
          elevation: 4,
        }}
      >
        {msg.icon ? <Icon name={msg.icon} size={34} /> : <CatFace coat={me?.coat ?? 'ginger'} mood={msg.mood ?? 'happy'} size={36} />}
        <T weight="medium" style={{ flexShrink: 1 }}>
          {msg.text}
        </T>
        {msg.action ? (
          <Pressable
            onPress={() => {
              const a = msg.action!;
              fx.tap();
              setMsg(null);
              a.onPress();
            }}
            accessibilityRole="button"
            hitSlop={10}
            style={{ marginLeft: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, backgroundColor: C.butter, borderWidth: 1.5, borderColor: C.ink }}
          >
            <T weight="bold" size={14}>
              {msg.action.label}
            </T>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

/** "All gone": a line of paw prints walks across the screen and fades, as if a cat strolled past. */
const N_PAWS = 9;
function Confetti() {
  const [walk, setWalk] = useState(0);
  const [vals] = useState(() => Array.from({ length: N_PAWS }, () => new Animated.Value(0)));

  useEffect(() => {
    L.celebrate = () => {
      setWalk((b) => b + 1);
      vals.forEach((v) => v.setValue(0));
      Animated.stagger(
        130,
        vals.map((v) => Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE })),
      ).start(() => setWalk(0));
    };
    return () => {
      L.celebrate = undefined;
    };
  }, [vals]);

  if (!walk) return null;
  const { width: w, height: h } = Dimensions.get('window');
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.7, height: 60 }}>
      {vals.map((v, i) => (
        <Animated.View
          key={`${walk}-${i}`}
          style={{
            position: 'absolute',
            left: 16 + (i * (w - 64)) / (N_PAWS - 1),
            top: i % 2 ? 4 : 26,
            opacity: v.interpolate({ inputRange: [0, 0.12, 0.6, 1], outputRange: [0, 0.85, 0.85, 0] }),
            transform: [{ rotate: '90deg' }, { scale: v.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.85, 1, 1] }) }],
          }}
        >
          <Icon name="paw" size={24} />
        </Animated.View>
      ))}
    </View>
  );
}

/**
 * After adding something, my cat dashes across the screen along the top of the
 * tab bar (a floor that stays put when the page scrolls): a fast run from the
 * drawn run cycle, a bounding leap over the middle, and off the other side.
 */
const RUN_H = 50;
function CatDash() {
  const { data: me } = useMe();
  const insets = useSafeAreaInsets();
  const [run, setRun] = useState(0);
  const [leap, setLeap] = useState(false);
  const [x] = useState(() => new Animated.Value(0));
  const [y] = useState(() => new Animated.Value(0));
  const [rot] = useState(() => new Animated.Value(0));
  const runW = (RUN_H * boxW('run')) / boxH('run');
  const jumpH = (RUN_H * boxH('jump')) / boxH('run'); // same drawing scale as the run, so the cat stays one size
  useEffect(() => {
    L.walk = () => {
      if (!me) return;
      const { width: w } = Dimensions.get('window');
      const start = -runW * 1.2;
      const end = w + runW * 0.4;
      const total = 1150; // ms, edge to edge: a dash, not a stroll
      const a = 0.38, b = 0.66; // the leap, as fractions of the way across
      setLeap(false);
      setRun((r) => r + 1);
      x.setValue(start);
      y.setValue(0);
      rot.setValue(0);
      const seg = (f0: number, f1: number) => Animated.timing(x, { toValue: start + (end - start) * f1, duration: total * (f1 - f0), easing: Easing.linear, useNativeDriver: NATIVE });
      Animated.sequence([
        seg(0, a),
        Animated.parallel([
          seg(a, b),
          Animated.sequence([
            Animated.timing(y, { toValue: -RUN_H * 0.7, duration: total * (b - a) * 0.5, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
            Animated.timing(y, { toValue: 0, duration: total * (b - a) * 0.5, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }),
          ]),
          Animated.sequence([
            Animated.timing(rot, { toValue: -10, duration: total * (b - a) * 0.4, easing: Easing.linear, useNativeDriver: NATIVE }),
            Animated.timing(rot, { toValue: 12, duration: total * (b - a) * 0.6, easing: Easing.linear, useNativeDriver: NATIVE }),
          ]),
        ]),
        Animated.timing(rot, { toValue: 0, duration: 60, useNativeDriver: NATIVE }),
        seg(b, 1),
      ]).start(({ finished }) => finished && setRun(0));
      // swap to the stretched-out jump drawing for the leap, back to the run cycle on landing
      setTimeout(() => setLeap(true), total * a);
      setTimeout(() => setLeap(false), total * b);
    };
    return () => {
      L.walk = undefined;
    };
  }, [x, y, rot, me, runW]);
  if (!run || !me) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: 68 + insets.bottom - 3, // paws on the tab bar's top edge
        left: 0,
        height: jumpH,
        width: runW,
        justifyContent: 'flex-end',
        alignItems: 'center',
        transformOrigin: '50% 100%',
        transform: [{ translateX: x }, { translateY: y }, { rotate: rot.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) }],
      }}
    >
      {leap ? <Sprite name="jump" coat={me.coat} height={jumpH} frame={2} /> : <Sprite key={run} name="run" coat={me.coat} height={RUN_H} speed={1.25} />}
    </Animated.View>
  );
}

function ItemSheet() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const [item, setItem] = useState<StockView | null>(null);
  const [y] = useState(() => new Animated.Value(0));

  useEffect(() => {
    L.sheet = (it) => {
      setItem(it);
      y.setValue(0);
      Animated.timing(y, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    };
    return () => {
      L.sheet = undefined;
    };
  }, [y]);

  const close = (then?: () => void) =>
    Animated.timing(y, { toValue: 0, duration: 180, useNativeDriver: NATIVE }).start(() => {
      setItem(null);
      then?.();
    });

  if (!item) return null;
  const who = me?.id ?? null;
  const doIt = (fn: () => Promise<void>, after: () => void) => close(() => fn().then(after));
  const row = (icon: IconName, label: string, on: () => void, tint?: string) => (
    <Button key={label} label={label} icon={icon} onPress={on} variant="ghost" color={tint} style={{ justifyContent: 'flex-start' }} sfx="none" />
  );

  return (
    <Modal transparent visible animationType="none" onRequestClose={() => close()}>
      <Pressable style={{ flex: 1 }} onPress={() => close()}>
        <Animated.View style={{ flex: 1, backgroundColor: '#000', opacity: y.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }) }} />
      </Pressable>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: C.bg,
          borderTopLeftRadius: R.lg,
          borderTopRightRadius: R.lg,
          borderWidth: 2,
          borderColor: C.ink,
          padding: 16,
          paddingBottom: 34,
          gap: 8,
          transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }],
        }}
      >
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 4 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <ItemIcon name={item.name} category={item.category} size={42} />
          <View style={{ flex: 1 }}>
            <T weight="bold" size={18} numberOfLines={1}>
              {item.name}
            </T>
            <T size={13} color={C.inkSoft} numberOfLines={1}>
              {item.location_path ?? 'Somewhere…'}
            </T>
          </View>
          <FreshBadge item={item} />
        </View>
        {item.location_id
          ? row('paw', 'Used some · back in the same spot', () =>
              doIt(
                () => act(db, item.id, { type: 'used', locationId: item.location_id! }, who),
                () => (fx.saved(), toast(`Noted! Back in ${item.location_path ?? 'its spot'}.`)),
              ),
            )
          : null}
        {row('move', 'Used some · put it somewhere else…', () => close(() => router.push(`/item/${item.id}`)))}
        {item.kind === 'bought' && !item.opened_on
          ? row('open', 'Opened it today', () => doIt(() => act(db, item.id, { type: 'opened' }, who), () => (fx.saved(), toast('Opened. The countdown begins!', { icon: 'clock' }))))
          : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <Button
            label="All gone"
            icon="sparkle"
            color={C.mint}
            textColor={C.ink}
            style={{ flex: 1 }}
            sfx="none"
            onPress={() => doIt(() => act(db, item.id, { type: 'finished' }, who), () => (fx.finished(), celebrate(), toast('All gone! Time for the shopping list.')))}
          />
          <Button
            label="Threw it out"
            icon="trash"
            color={C.rose}
            textColor={C.ink}
            style={{ flex: 1 }}
            sfx="none"
            onPress={() => doIt(() => act(db, item.id, { type: 'discarded' }, who), () => (fx.discarded(), toast('Oh no. Next time!', { mood: 'sad' })))}
          />
        </View>
      </Animated.View>
    </Modal>
  );
}
