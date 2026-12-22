import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import type { Mood } from '@/cats/catSvg';
import { act, type StockView } from '@/db/repo';
import { C, R, sticker, TAB_BAR } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Button, CatFace, FreshBadge, Icon, ItemIcon, shieldTaps, T } from './components';
import type { IconName } from './icons';
import { useMe } from './useMe';
import { Gallop } from './Gallop';
import { Sheet } from './Sheet';
import { keepStock } from './stockCache';
import { D, EASE, SPRING, useReducedMotion } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
/** "All gone": my cat gallops across, just above the tab bar. */
export function celebrate() {
  L.celebrate?.();
}
/** Long-press quick actions for an item. */
export function openItemSheet(item: StockView) {
  L.sheet?.(item);
}

/** Something was finished or tossed: say so, with a way back for a while. */
export function goneToast(db: SQLiteDatabase, ids: string[], who: string | null, text: string, mood: Mood = 'happy', onUndo?: () => void) {
  toast(text, {
    mood,
    action: {
      label: 'Undo',
      onPress: async () => {
        onUndo?.();
        for (const id of ids) await act(db, id, { type: 'restored' }, who);
        fx.saved();
      },
    },
  });
}

// ------------------------------------------------------------------ host

export function OverlayHost() {
  return (
    <>
      <Runner />
      <Toast />
      <ItemSheet />
    </>
  );
}

/**
 * Drops in from the top with a little bounce. A new message while one is up (or on
 * its way out) keeps the pill where it is and cross-fades to the new words.
 */
function Toast() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const [old, setOld] = useState<ToastMsg | null>(null); // the one fading out under it
  const [y] = useState(() => new Animated.Value(0)); // 0: away, 1: in place
  const [mix] = useState(() => new Animated.Value(1)); // 1: only the new one shows
  const current = useRef<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [leave] = useState(() => () => {
    clearTimeout(timer.current);
    Animated.timing(y, { toValue: 0, duration: D.exit, easing: EASE.out, useNativeDriver: NATIVE }).start(({ finished }) => {
      if (!finished) return; // another message took its place on the way out
      current.current = null;
      setMsg(null);
      setOld(null);
    });
  });

  useEffect(() => {
    L.toast = (t) => {
      const before = current.current;
      current.current = t;
      setMsg(t);
      setOld(before);
      mix.setValue(before ? 0 : 1);
      if (before) Animated.timing(mix, { toValue: 1, duration: D.micro, useNativeDriver: NATIVE }).start(({ finished }) => finished && setOld(null));
      if (reduced) Animated.timing(y, { toValue: 1, duration: 120, useNativeDriver: NATIVE }).start();
      else Animated.spring(y, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }).start();
      clearTimeout(timer.current);
      timer.current = setTimeout(leave, t.action ? 4500 : 2300);
    };
    return () => {
      L.toast = undefined;
    };
  }, [y, mix, leave, reduced]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        top: insets.top + 6, // over the screen's title bar: never over the content, the bottom actions or the list rows
        opacity: y.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [{ translateY: reduced ? 0 : y.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
      }}
    >
      {old ? (
        <Animated.View key={old.id} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', opacity: mix.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
          <Pill msg={old} />
        </Animated.View>
      ) : null}
      <Animated.View key={msg.id} pointerEvents="box-none" style={{ alignItems: 'center', opacity: mix }}>
        <Pill
          msg={msg}
          onAction={(a) => {
            fx.tap();
            leave();
            a.onPress();
          }}
        />
      </Animated.View>
    </Animated.View>
  );
}

function Pill({ msg, onAction }: { msg: ToastMsg; onAction?: (a: NonNullable<ToastMsg['action']>) => void }) {
  useTheme();
  const { data: me } = useMe();
  const used = useRef(false); // the pill stays while it leaves: one tap, one undo
  const action = msg.action;
  return (
    <View
      pointerEvents={action ? 'auto' : 'none'}
      accessibilityLiveRegion="polite"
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
        boxShadow: sticker(C.ink),
      }}
    >
      {msg.icon ? <Icon name={msg.icon} size={34} /> : <CatFace coat={me?.coat ?? 'ginger'} mood={msg.mood ?? 'happy'} size={36} />}
      <T weight="medium" numberOfLines={2} style={{ flexShrink: 1 }}>
        {msg.text}
      </T>
      {action ? (
        <Pressable
          onPress={() => {
            if (used.current) return;
            used.current = true;
            onAction?.(action);
          }}
          accessibilityRole="button"
          hitSlop={10}
          style={{ marginLeft: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, backgroundColor: C.butter, borderWidth: 1.5, borderColor: C.ink }}
        >
          <T weight="bold" size={14}>
            {action.label}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The cat that gallops past when something is all gone. */
function Runner() {
  const insets = useSafeAreaInsets();
  const { data: me } = useMe();
  const [run, setRun] = useState({ id: 0, on: false });
  useEffect(() => {
    L.celebrate = () => setRun((r) => ({ id: r.id + 1, on: true })); // again while running: a new id, so it starts over
    return () => {
      L.celebrate = undefined;
    };
  }, []);
  if (!run.on) return null;
  // only this run's own end takes it away, never the end of one it replaced
  return <Gallop key={run.id} run={run.id} coat={me?.coat ?? 'ginger'} bottom={TAB_BAR + insets.bottom} onDone={() => setRun((r) => (r.id === run.id ? { ...r, on: false } : r))} />;
}

function ItemSheet() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const [item, setItem] = useState<StockView | null>(null); // stays after closing, for the way down
  const [open, setOpen] = useState(false);
  const acted = useRef(false);

  useEffect(() => {
    L.sheet = (it) => {
      acted.current = false;
      setItem(it);
      setOpen(true);
    };
    return () => {
      L.sheet = undefined;
    };
  }, []);

  if (!item) return null;
  const who = me?.id ?? null;
  const close = () => setOpen(false);
  /** One action per opening: the sheet starts to leave at once, whatever the tap does. */
  const once = (fn: () => void) => {
    if (acted.current) return;
    acted.current = true;
    shieldTaps(300); // a double tap's second half must not land on the list behind
    close();
    fn();
  };
  const doIt = (fn: () => Promise<void>, after: () => void) => once(() => fn().then(after));

  return (
    <Sheet open={open} onClose={close}>
      <View style={{ gap: 8 }}>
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
        {item.location_id ? (
          <SheetRow
            icon="used"
            label="Used some · back in the same spot"
            onPress={() =>
              doIt(
                () => act(db, item.id, { type: 'used', locationId: item.location_id! }, who),
                () => (fx.saved(), toast(`Noted! Back in ${item.location_path ?? 'its spot'}.`)),
              )
            }
          />
        ) : null}
        <SheetRow
          icon="move"
          label="Used some · put it somewhere else…"
          onPress={() =>
            once(() => {
              keepStock(item);
              router.push(`/item/${item.id}`);
            })
          }
        />
        {item.kind === 'bought' && !item.opened_on ? (
          <SheetRow
            icon="open"
            label="Opened it today"
            onPress={() => doIt(() => act(db, item.id, { type: 'opened' }, who), () => (fx.saved(), toast('Opened. The countdown begins!', { icon: 'clock' })))}
          />
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <Button
            label="All gone"
            icon="sparkle"
            color={C.mint}
            textColor={C.ink}
            style={{ flex: 1 }}
            sfx="none"
            onPress={() => doIt(() => act(db, item.id, { type: 'finished' }, who), () => (fx.finished(), celebrate(), goneToast(db, [item.id], who, 'All gone! Add more when you buy it.')))}
          />
          <Button
            label="Threw it out"
            icon="trash"
            color={C.rose}
            textColor={C.ink}
            style={{ flex: 1 }}
            sfx="none"
            onPress={() => doIt(() => act(db, item.id, { type: 'discarded' }, who), () => (fx.discarded(), goneToast(db, [item.id], who, `${item.name} is out. Bye!`, 'sad')))}
          />
        </View>
      </View>
    </Sheet>
  );
}

function SheetRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return <Button label={label} icon={icon} onPress={onPress} variant="ghost" style={{ justifyContent: 'flex-start' }} sfx="none" />;
}
