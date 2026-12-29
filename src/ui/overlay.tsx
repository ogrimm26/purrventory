import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import type { Mood } from '@/cats/catSvg';
import { act, actAll, editStock, type Action, type StockView } from '@/db/repo';
import { finishStock, undoFinish } from '@/db/shopping';
import { amountLabel, levelFromPct } from '@/domain/categories';
import { addDays, diffDays, today } from '@/domain/expiry';
import { C, R, sticker, TAB_BAR } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { Button, CatFace, FreshBadge, Icon, ItemIcon, LeftButtons, shieldTaps, T } from './components';
import type { IconName } from './icons';
import { useMe } from './useMe';
import { Gallop } from './Gallop';
import { Rise, Sheet } from './Sheet';
import { BurstHost } from './burst';
import { keepStock } from './stockCache';
import { lightRow, noteTouch } from './spark';
import { D, EASE, SPRING, useReducedMotion } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const NATIVE = Platform.OS !== 'web';

// ------------------------------------------------------------------ bus

interface ToastMsg {
  id: number;
  text: string;
  mood?: Mood;
  icon?: IconName;
  /** the food it is about, shown instead of the cat */
  food?: { name: string; category: string };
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
export function toast(text: string, opts: Omit<ToastMsg, 'id' | 'text'> = {}) {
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

/** A name for a sentence: long ones are cut, so the rest of the sentence still fits. */
export const shortName = (name: string) => (name.length > 24 ? `${name.slice(0, 23).trimEnd()}…` : name);

/** A write that failed: the only sign of it, so say it. */
export const notSaved = (e: unknown) => {
  console.warn('[save]', e);
  fx.error();
  toast('That didn’t save. Please try again.', { mood: 'sad' });
};

/** What opening a pack starts, if anything. */
export const openedText = (item: StockView) => {
  if (item.open_life_days == null) return 'Marked as opened.';
  const n = Math.min(item.open_life_days, item.days_left ?? Infinity); // the pack's own date may come sooner
  return n < 0 ? 'Marked as opened.' : n === 0 ? 'Opened! Eat it today.' : `Opened! Eat within ${n} day${n === 1 ? '' : 's'}.`;
};

type Used = Extract<Action, { type: 'used' }>;
/** Some was used: `pct` or `count` is what's left, if they said; `locationId` where it was put back. */
export const usedSome = (item: StockView, left: { pct?: number | null; count?: number | null }, locationId?: string): Used => {
  const { count = null } = left;
  // things that are counted: the bar follows the count
  const pct = count != null && item.level !== 'na' && item.count ? Math.min(100, Math.max(5, Math.round((((item.pct ?? 100) * count) / item.count) / 5) * 5)) : left.pct;
  return { type: 'used', count, locationId, ...(pct != null ? { pct, level: levelFromPct(pct) } : {}) };
};
/** `where`: "back in Fridge" */
export const usedText = (a: Used, where: string | null) =>
  `Noted${a.count != null ? `: ${a.count} left` : a.level && a.pct != null ? `: ${amountLabel(a.level, a.pct).toLowerCase()}` : ''}${where ? `, ${where}` : ''}.`;

/** Our guess has come and it's still good: ask again in two days. */
export async function stillGood(db: SQLiteDatabase, item: StockView, who: string | null) {
  const until = addDays(today(), 2);
  // opened, it must not run out again before then
  const open_life_days = item.opened_on && item.open_life_days != null ? Math.max(item.open_life_days, diffDays(item.opened_on, until)) : item.open_life_days;
  await editStock(db, item.id, { ...item, expires_on: until, expires_guess: 1, open_life_days }, item, who);
  fx.saved();
  lightRow(item.id);
  toast('Still good! I’ll ask again in 2 days.', { mood: 'happy' });
}

const UNDO_MS = 4500;
/**
 * What can still be undone. Something else gone meanwhile joins in: one message, one Undo for all.
 * `lists`: what finishing it put on the shopping list, by the item it came with.
 */
let recent: { ids: string[]; lists: Record<string, string[]>; undo: (() => void)[]; until: number; tossed: boolean } = { ids: [], lists: {}, undo: [], until: 0, tossed: true };
/** What finishing this item put on the shopping list, while we still know. */
export const listedFor = (id: string): string[] => recent.lists[id] ?? [];
/** Put back some other way: the Undo on screen no longer counts it. */
export const notGone = (id: string) => {
  recent.ids = recent.ids.filter((i) => i !== id);
  delete recent.lists[id];
};

/** Finished: it goes on the shopping list when it was the last of it, and Undo takes both back. */
export async function finish(db: SQLiteDatabase, item: StockView, who: string | null) {
  fx.eating(item);
  const listed = await finishStock(db, [item], who);
  fx.finished();
  celebrate();
  goneToast(db, [item.id], who, listed.length ? 'All gone! It’s on the shopping list.' : 'All gone! Nicely done.', 'happy', undefined, listed);
}

/** Something was finished or thrown out ('sad'): say so, with a way back for a while. `listed`: list entries that go again with Undo. */
export function goneToast(db: SQLiteDatabase, gone: string[], who: string | null, text: string, mood: Mood = 'happy', onUndo?: () => void, listed: string[] = []) {
  const toss = mood === 'sad';
  const joins = Date.now() < recent.until && recent.ids.some((id) => !gone.includes(id));
  const mine = (recent = {
    ids: joins ? [...new Set([...recent.ids, ...gone])] : gone,
    lists: { ...(joins ? recent.lists : {}), ...(listed.length ? { [gone[0]]: listed } : {}) },
    undo: [...(joins ? recent.undo : []), ...(onUndo ? [onUndo] : [])],
    until: Date.now() + UNDO_MS,
    tossed: toss && (!joins || recent.tossed),
  });
  const onList = Object.values(mine.lists).flat().length;
  toast(joins ? `${mine.ids.length} things are ${mine.tossed ? 'out' : 'gone'}.${onList ? ` ${onList} on the shopping list.` : ''}` : text, {
    mood,
    action: {
      label: 'Undo',
      onPress: async () => {
        mine.until = 0;
        mine.undo.forEach((u) => u());
        const lists = Object.values(mine.lists).flat();
        await (lists.length ? undoFinish(db, mine.ids, lists, who) : actAll(db, mine.ids, { type: 'restored' }, who)).then(fx.undone, notSaved);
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
      <BurstHost />
    </>
  );
}

/** How far above its place it starts: off the screen, whatever its height. */
const ABOVE = 74;
/**
 * Drops in from above the screen with a bounce, and a moment later the cat pops its head up out of it. A new message
 * while one is up (or on its way out) takes its place there and then, with a hop: never two messages mixed.
 */
function Toast() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const onTop = /^\/(item|place|add|putaway|join|share)(\/|$)/.test(usePathname()); // these have a back arrow, which must stay in reach
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const [y] = useState(() => new Animated.Value(0)); // 0: away, 1: in place
  const [hop] = useState(() => new Animated.Value(1)); // 0: a new message has just taken over
  const current = useRef<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [leave] = useState(() => () => {
    clearTimeout(timer.current);
    Animated.timing(y, { toValue: 0, duration: D.exit, easing: EASE.out, useNativeDriver: NATIVE }).start(({ finished }) => {
      if (!finished) return; // another message took its place on the way out
      current.current = null;
      setMsg(null);
    });
  });

  useEffect(() => {
    L.toast = (t) => {
      const before = current.current;
      current.current = t;
      setMsg(t);
      if (reduced) Animated.timing(y, { toValue: 1, duration: 120, useNativeDriver: NATIVE }).start();
      else {
        Animated.spring(y, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }).start();
        if (before) {
          hop.setValue(0);
          Animated.spring(hop, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }).start();
        }
      }
      clearTimeout(timer.current);
      timer.current = setTimeout(leave, t.action ? UNDO_MS : 2300);
    };
    return () => {
      L.toast = undefined;
    };
  }, [y, hop, leave, reduced]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!msg) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: onTop ? 56 : 16,
        right: 16,
        top: insets.top + 9, // over the screen's title, all of it: never over the content, the bottom actions or the list rows
        opacity: reduced ? y : 1,
        transform: reduced
          ? []
          : [
              { translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-ABOVE - insets.top, 0] }) },
              { scaleX: hop.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
              { scaleY: hop.interpolate({ inputRange: [0, 1], outputRange: [1.1, 1] }) },
            ],
      }}
    >
      <Pill
        key={msg.id}
        msg={msg}
        onAction={(a) => {
          leave();
          a.onPress();
        }}
      />
    </Animated.View>
  );
}

const HEAD = 44;
/** What the message is about pops up out of the pill: the cat with its ears over the edge, or the food. */
function Popper({ msg, coat }: { msg: ToastMsg; coat: string }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (!reduced) Animated.spring(v, { toValue: 1, stiffness: 300, damping: 13, mass: 0.8, delay: 130, useNativeDriver: NATIVE }).start();
  }, [v, reduced]);
  const cat = !msg.food && !msg.icon;
  if (!cat)
    return (
      <Animated.View style={{ width: 38, alignItems: 'center', transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-35deg', '0deg'] }) }] }}>
        {msg.food ? <ItemIcon {...msg.food} size={36} /> : <Icon name={msg.icon!} size={34} />}
      </Animated.View>
    );
  return (
    <View style={{ width: HEAD, alignSelf: 'stretch' }}>
      {/* open at the top, closed at the pill's lower edge: it comes up from inside */}
      <View style={{ position: 'absolute', left: 0, width: HEAD, bottom: -4, height: HEAD + 14, overflow: 'hidden', justifyContent: 'flex-end', borderBottomLeftRadius: 20 }}>
        <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [HEAD, 0] }) }, { rotate: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: ['16deg', '-9deg', '0deg'] }) }] }}>
          <CatFace coat={coat} mood={msg.mood ?? 'happy'} size={HEAD} />
        </Animated.View>
      </View>
    </View>
  );
}

function Pill({ msg, onAction }: { msg: ToastMsg; onAction?: (a: NonNullable<ToastMsg['action']>) => void }) {
  useTheme();
  const { data: me } = useMe();
  const used = useRef(false); // the pill stays while it leaves: one tap, one undo
  const action = msg.action;
  return (
    <View
      pointerEvents={action ? 'box-none' : 'none'}
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 52,
        backgroundColor: C.card,
        borderWidth: 2,
        borderColor: C.ink,
        borderRadius: R.pill,
        paddingVertical: 4,
        paddingLeft: 10,
        paddingRight: action ? 5 : 16,
        boxShadow: sticker(C.ink),
      }}
    >
      <Popper msg={msg} coat={me?.coat ?? 'ginger'} />
      <T weight="medium" numberOfLines={3} style={{ flex: 1 }}>
        {msg.text}
      </T>
      {action ? (
        <Pressable
          onPress={(e) => {
            if (used.current) return;
            used.current = true;
            if (NATIVE) noteTouch(e.nativeEvent.pageX, e.nativeEvent.pageY);
            fx.undoing();
            onAction?.(action);
          }}
          accessibilityRole="button"
          hitSlop={10}
          style={{ marginLeft: 4, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: R.pill, backgroundColor: C.butter, borderWidth: 1.5, borderColor: C.ink }}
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
  const doIt = (fn: () => Promise<void>, after?: () => void) => once(() => fn().then(after, notSaved));
  /** Used some, back in the same spot. */
  const used = (left: Parameters<typeof usedSome>[1]) => {
    const a = usedSome(item, left, item.location_id ?? undefined);
    if (!acted.current) fx.using();
    doIt(() => act(db, item.id, a, who), () => (fx.saved(), lightRow(item.id), toast(usedText(a, item.location_path && `back in ${item.location_path}`))));
  };

  return (
    <Sheet open={open} onClose={close}>
      <Rise gap={8}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <ItemIcon name={item.name} category={item.category} size={42} />
          <View style={{ flex: 1 }}>
            <T weight="bold" size={18} numberOfLines={2}>
              {item.name}
            </T>
            <T size={13} color={C.inkSoft} numberOfLines={3}>
              {item.location_path ?? 'No place yet'}
            </T>
          </View>
          <FreshBadge item={item} />
        </View>
        {item.check ? <Button label="Still good" icon="done" color={C.butter} textColor={C.ink} sfx="none" onPress={() => doIt(() => stillGood(db, item, who))} /> : null}
        {/* one tap: saved, and back in the same spot */}
        {item.count != null ? (
          item.count > 1 ? <SheetRow icon="used" label={`One fewer (${item.count - 1} left)`} onPress={() => used({ count: item.count! - 1 })} /> : null
        ) : item.level === 'na' ? (
          <SheetRow icon="used" label="Used some" onPress={() => used({})} />
        ) : (
          <View style={{ gap: 6, marginBottom: 4 }}>
            <T size={14} weight="medium">
              How much is left?
            </T>
            <LeftButtons onPick={(pct) => used({ pct })} />
          </View>
        )}
        <SheetRow
          icon="move"
          label="Moved it elsewhere…"
          onPress={() =>
            once(() => {
              fx.tap();
              keepStock(item);
              router.push({ pathname: '/item/[id]', params: { id: item.id, use: 'move' } });
            })
          }
        />
        {item.kind === 'bought' && !item.opened_on ? (
          <SheetRow
            icon="open"
            label="Opened it today"
            onPress={() => doIt(() => act(db, item.id, { type: 'opened' }, who), () => (fx.saved(), lightRow(item.id), toast(openedText(item), { icon: 'clock' })))}
          />
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <Button
            label="Finished it"
            icon="sparkle"
            color={C.mint}
            textColor={C.ink}
            style={{ flex: 1, paddingHorizontal: 10 }}
            sfx="none"
            onPress={() => doIt(() => finish(db, item, who))}
          />
          <Button
            label="Threw it out"
            icon="trash"
            color={C.rose}
            textColor={C.ink}
            style={{ flex: 1, paddingHorizontal: 10 }}
            sfx="none"
            onPress={() => (acted.current || fx.tossing([item]), doIt(() => act(db, item.id, { type: 'discarded' }, who), () => (fx.discarded(), goneToast(db, [item.id], who, `Thrown out: ${shortName(item.name)}. Bye!`, 'sad'))))}
          />
        </View>
      </Rise>
    </Sheet>
  );
}

function SheetRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return <Button label={label} icon={icon} onPress={onPress} variant="ghost" style={{ justifyContent: 'flex-start' }} sfx="none" />;
}
