import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, Platform, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { Mood } from '@/cats/catSvg';
import { act, type StockView } from '@/db/repo';
import { categoryById } from '@/domain/categories';
import { C, R } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Button, CatFace, FreshBadge, Icon, T } from './components';
import type { IconName } from './icons';
import { useMe } from './useMe';

const NATIVE = Platform.OS !== 'web';

// ------------------------------------------------------------------ bus

interface ToastMsg {
  id: number;
  text: string;
  mood?: Mood;
  icon?: IconName;
}
type Listener = {
  toast?: (t: ToastMsg) => void;
  celebrate?: () => void;
  sheet?: (item: StockView) => void;
};
const L: Listener = {};
let seq = 0;

/** A little cat pops up from the bottom with a message. */
export function toast(text: string, opts: { mood?: Mood; icon?: IconName } = {}) {
  L.toast?.({ id: ++seq, text, ...opts });
}
/** Paw-print confetti. */
export function celebrate() {
  L.celebrate?.();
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
      Animated.spring(y, { toValue: 1, friction: 6, tension: 120, useNativeDriver: NATIVE }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.timing(y, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(() => setMsg(null));
      }, 2300);
    };
    return () => {
      L.toast = undefined;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [y]);

  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="none"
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
      </View>
    </Animated.View>
  );
}

const N_PAWS = 16;
function Confetti() {
  const [burst, setBurst] = useState(0);
  const [vals] = useState(() => Array.from({ length: N_PAWS }, () => new Animated.Value(0)));
  const [seeds, setSeeds] = useState<{ dx: number; up: number; rot: number; size: number; delay: number }[]>([]);

  useEffect(() => {
    L.celebrate = () => {
      setSeeds(
        Array.from({ length: N_PAWS }, (_, i) => ({
          dx: (Math.random() - 0.5) * 340,
          up: 120 + Math.random() * 160,
          rot: (Math.random() - 0.5) * 540,
          size: 22 + Math.random() * 18,
          delay: (i % 4) * 40,
        })),
      );
      setBurst((b) => b + 1);
      vals.forEach((v) => v.setValue(0));
      Animated.stagger(
        25,
        vals.map((v) => Animated.timing(v, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: NATIVE })),
      ).start(() => setBurst(0));
    };
    return () => {
      L.celebrate = undefined;
    };
  }, [vals]);

  if (!burst) return null;
  const h = Dimensions.get('window').height;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.42, alignItems: 'center' }}>
      {seeds.map((s, i) => (
        <Animated.View
          key={`${burst}-${i}`}
          style={{
            position: 'absolute',
            opacity: vals[i].interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: vals[i].interpolate({ inputRange: [0, 1], outputRange: [0, s.dx] }) },
              // up, then gravity
              { translateY: vals[i].interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0, -s.up, -s.up * 0.6, h * 0.5] }) },
              { rotate: vals[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${s.rot}deg`] }) },
              { scale: vals[i].interpolate({ inputRange: [0, 0.1, 1], outputRange: [0.2, 1, 0.8] }) },
            ],
          }}
        >
          <Icon name={i % 5 === 0 ? 'sparkle' : 'paw'} size={s.size} />
        </Animated.View>
      ))}
    </View>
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
      Animated.spring(y, { toValue: 1, friction: 8, tension: 90, useNativeDriver: NATIVE }).start();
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
  const cat = categoryById(item.category);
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
          <Icon name={cat.id as IconName} size={40} />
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
