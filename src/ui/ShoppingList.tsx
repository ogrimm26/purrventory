import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { StockView } from '@/db/repo';
import { addToList, setShopping, splitNames, type ListItem, type Shopping, type ShoppingRow } from '@/db/shopping';
import { Button, Field, Icon, ItemIcon, SectionTitle, shieldTaps, Squish, T } from './components';
import { fx } from './feedback';
import { Light } from './light';
import { D, useReducedMotion } from './motion';
import { notSaved, shortName, toast } from './overlay';
import { Cell, LayoutAnimationConfig } from './Reflow';
import { useTheme } from './settings';
import { burst, sent, spotOf, type Spot } from './spark';
import { Mascot } from './SpriteCat';
import { C, F, R, roomStyle } from './theme';
import { useMe } from './useMe';

const NATIVE = Platform.OS !== 'web';
/** Ticked rows stay where they are until the ticking pauses, ms: no row moves under the finger, and every tick is seen being drawn. */
const SETTLE = 520;
/** Where a suggestion was tapped, until its row turns up on the list. */
const flying = new Map<string, { from: Spot; at: number }>();

const REASON: Record<string, string> = { low: 'Running low', finished: 'Finished', gone: 'Thrown out', meal: 'For a meal' };

/** "1 at home, about 60%" */
function atHome(have: StockView[]): string | null {
  if (!have.length) return null;
  const [i] = have;
  if (have.length > 1) return `${have.length} at home`;
  if (i.count != null) return `1 at home, ${i.count} left`;
  return i.level !== 'na' && i.pct != null && i.pct < 100 ? `1 at home, about ${i.pct}%` : '1 at home';
}

/** What to buy, what is in the basket, and what might be missing from the list. */
export function ShoppingList({ list }: { list: Shopping }) {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const who = me?.id ?? null;
  // a tap shows at once; each is forgotten when the database says the same
  const [taps, setTaps] = useState<Record<string, 'need' | 'got' | 'removed'>>({});
  const rows = [...list.need, ...list.got];
  const answered = Object.keys(taps).filter((id) => (rows.find((r) => r.id === id)?.status ?? 'removed') === taps[id]);
  if (answered.length) setTaps(Object.fromEntries(Object.entries(taps).filter(([id]) => !answered.includes(id))));
  const now = (r: ShoppingRow) => taps[r.id] ?? r.status;
  // while things are being ticked: the order and the half of the list each row was in when it began
  const [held, setHeld] = useState<{ order: string[]; half: Record<string, 'need' | 'got'> } | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);
  const hold = () => {
    const here = rows.filter((r) => now(r) !== 'removed');
    setHeld((h) => h ?? { order: here.map((r) => r.id), half: Object.fromEntries(here.map((r) => [r.id, now(r) === 'got' ? 'got' : 'need'])) });
    clearTimeout(settle.current);
    settle.current = setTimeout(() => setHeld(null), SETTLE);
  };
  const spot = (r: ShoppingRow) => (held?.order.includes(r.id) ? held.order.indexOf(r.id) : Infinity);
  const half = (r: ShoppingRow) => (now(r) === 'removed' ? 'removed' : (held?.half[r.id] ?? now(r)));
  const placed = held ? rows.map((r, i) => ({ r, i })).sort((a, b) => (spot(a.r) === spot(b.r) ? a.i - b.i : spot(a.r) - spot(b.r))).map((x) => x.r) : rows;
  const need = placed.filter((r) => half(r) === 'need');
  const got = placed.filter((r) => half(r) === 'got');
  const [first] = useState(() => new Set(rows.map((r) => r.id))); // on the list when it opened: only what comes later makes an entrance

  const set = async (r: ShoppingRow, status: 'need' | 'got' | 'removed') => {
    setTaps((t) => ({ ...t, [r.id]: status }));
    try {
      await setShopping(db, r.ids, status);
      return true;
    } catch (e) {
      setTaps(({ [r.id]: _, ...t }) => t);
      notSaved(e);
      return false;
    }
  };
  const remove = async (r: ShoppingRow) => {
    const was = now(r);
    if (was === 'removed') return;
    shieldTaps(300); // the next row slides under the finger
    if (!(await set(r, 'removed'))) return;
    toast(`Off the list: ${shortName(r.name)}`, {
      food: r,
      action: { label: 'Undo', onPress: () => setShopping(db, r.ids, was).then(fx.undone, notSaved) },
    });
  };
  const add = (items: ListItem[]) => putOnList(items, () => addToList(db, items, who));

  const cells: ReactNode[] = [];
  const cell = (key: string, child: ReactNode, gap?: number) =>
    cells.push(
      <Cell key={key} fades gap={gap}>
        {child}
      </Cell>,
    );
  const row = (r: ShoppingRow) => cell(r.id, <Row row={r} me={me?.name} got={now(r) === 'got'} away={half(r) === 'got'} isNew={!first.has(r.id)} onTick={() => (hold(), set(r, now(r) === 'got' ? 'need' : 'got'))} onRemove={() => remove(r)} />, 0);

  if (need.length) cell('title', <SectionTitle icon="cart">{`To buy (${need.length})`}</SectionTitle>);
  else if (!got.length)
    cell(
      'empty',
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 12 }}>
        <Mascot mood="sleepy" height={88} />
        <T color={C.inkSoft} style={{ textAlign: 'center', maxWidth: 280 }}>
          Nothing to buy. Low and finished things turn up here.
        </T>
      </View>,
    );
  need.forEach(row);
  cell(
    'add',
    <View style={{ paddingTop: 10 }}>
      <AddField label="Add to the list" onAdd={(names) => add(names.map((name) => ({ name })))} />
    </View>,
    0,
  );
  if (got.length) {
    cell('basket', <SectionTitle icon="done">{`In the basket (${got.length})`}</SectionTitle>);
    cell('away', <Button label={`Put ${got.length} ${got.length === 1 ? 'thing' : 'things'} away`} icon="shelf" onPress={() => (shieldTaps(350), router.push('/putaway'))} />);
    got.forEach(row);
  }
  const chips = (key: string, title: string, foods: ListItem[]) => {
    if (!foods.length) return;
    cell(
      key,
      <T weight="bold" color={C.inkSoft} style={{ marginTop: 10 }}>
        {title}
      </T>,
    );
    // not a Cell: each chip glides by itself, and inside one that glides too it would go twice as far
    cells.push(
      <View key={`${key}-chips`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 }}>
        {foods.map((f) => (
          <Cell key={f.name} fades gap={0}>
            <AddChip food={f} onPress={() => add([f])} />
          </Cell>
        ))}
      </View>,
    );
  };
  chips('low', 'Running low: add?', list.low);
  chips('usual', 'Usually buy', list.usual);

  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <Note>{cells}</Note>
    </LayoutAnimationConfig>
  );
}

/** A cat somebody doodled at the foot of the page, loafing. */
const doodle = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 84"><g fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M30 74C16 58 20 36 30 28L28 8l16 10q10-3 20 0L80 8l-2 20q3 4 4 8c14-6 40-6 52 10 8 11 8 21 4 28zM138 70c14 4 22-4 18-14s2-14 7-9M40 40q4 4 8 0M60 40q4 4 8 0M49 49q2.500 3 5 0 2.500 3 5 0M54 46v2.500M18 42l12 2M17 52l13-1M44 74q1-8 9-8t9 8M100 36l-2 9M112 38l-3 9M123 44l-5 8"/><path d="M8 80h26M52 81h60M130 80h34"/></g></svg>`;

/**
 * The paper the list is written on: a spiral notepad that runs on past the bottom of the screen. It has no lower edge
 * on purpose: one would jump whenever a row comes or goes, while the rows themselves glide.
 */
function Note({ children }: { children: ReactNode }) {
  const scheme = useTheme();
  const { width } = useWindowDimensions();
  const { edge } = roomStyle('shopping');
  const wide = width - 32;
  const spiral = useMemo(() => {
    const n = Math.max(4, Math.floor((wide - 20) / 22));
    const step = (wide - 20) / n;
    const at = (i: number) => (10 + step * (i + 0.5)).toFixed(1);
    const each = (f: (x: string) => string) => Array.from({ length: n }, (_, i) => f(at(i))).join('');
    const wire = (color: string, w: number) => `<path d="${each((x) => `M${x} 21C${x} 3 ${Number(x) - 9} 3 ${Number(x) - 7} 13`)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
    const holes = `<g fill="${edge}">${each((x) => `<circle cx="${x}" cy="21" r="3.400"/>`)}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} 30">${holes}${wire(C.catLine, 4.2)}${wire(scheme === 'dark' ? '#8C7BC4' : '#D9D3EA', 1.7)}</svg>`;
  }, [wide, edge, scheme]);
  return (
    // the page's own room at the bottom (Screen) is paper too
    <View style={{ flexGrow: 1, marginTop: 2, marginBottom: -130 }}>
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 11, bottom: -40, borderTopLeftRadius: R.md, borderTopRightRadius: R.md, borderWidth: 2, borderColor: C.edgeRose, backgroundColor: C.card, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 58, alignItems: 'center', opacity: 0.6 }}>
          <SvgXml xml={doodle(C.rose)} width={170} height={84} />
        </View>
      </View>
      <View pointerEvents="none" aria-hidden style={{ height: 30 }}>
        <SvgXml xml={spiral} width={wide} height={30} />
      </View>
      <View style={{ paddingHorizontal: 12, paddingTop: 2, paddingBottom: 150 }}>{children}</View>
    </View>
  );
}

/** Adds, and says so when it was all there already. False when it didn't save. */
export async function putOnList(items: ListItem[], save: () => Promise<string[]>): Promise<boolean> {
  try {
    const ids = await save();
    if (ids.length) fx.added();
    else {
      fx.tap();
      toast(items.length === 1 ? `Already on the list: ${shortName(items[0].name)}` : 'All of that is on the list already.');
    }
    return true;
  } catch (e) {
    notSaved(e);
    return false;
  }
}

/** `got`: ticked. `away`: it has settled among the things in the basket, a little faded. */
function Row({ row, got, away, isNew, me, onTick, onRemove }: { row: ShoppingRow; got: boolean; away: boolean; isNew: boolean; me?: string; onTick: () => void; onRemove: () => void }) {
  const by = row.added_name && row.added_name !== me ? `Added by ${row.added_name}` : null;
  const under = [REASON[row.why ?? ''] ?? by, atHome(row.have)].filter(Boolean).join(' · ');
  const box = useRef<ComponentRef<typeof View>>(null);
  const icon = useRef<ComponentRef<typeof View>>(null);
  const { name, category } = row;
  useEffect(() => {
    if (!isNew) return;
    const from = flying.get(name);
    flying.delete(name);
    // it lands on its row as the row has faded in; nothing to land on when the row is out of sight
    spotOf(icon.current, (to) => (from && performance.now() - from.at < 1500 ? sent({ name, category }, from.from, to, () => burst(to, 'landed', { n: 5 })) : burst(to, 'landed', { n: 5 })));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // a line of the note, with its piece of the margin: what is in the basket is crossed out, not boxed in
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 58, borderBottomWidth: 2, borderBottomColor: C.sky }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 44, top: 0, bottom: 0, width: 2, backgroundColor: C.rose }} />
      {isNew ? <Light id={1} kind="welcome" color={C.butter} radius={R.sm - 2} delay={220} /> : null}
      <Squish
        onPress={() => (got ? fx.unbasket() : fx.basket(box.current), onTick())}
        sfx="none"
        scaleTo={0.98}
        accessibilityRole="checkbox"
        accessibilityLabel={[row.name, under].filter(Boolean).join(', ')}
        accessibilityState={{ checked: got }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 9, opacity: away ? 0.65 : 1 }}
      >
        <View ref={box} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Tick on={got} />
        </View>
        <View ref={icon}>
          <ItemIcon name={row.name} category={row.category} size={38} />
        </View>
        <View style={{ flex: 1, paddingVertical: 4 }}>
          <Name done={got}>{row.name}</Name>
          {under && !away ? (
            <T size={13} color={C.inkSoft}>
              {under}
            </T>
          ) : null}
        </View>
      </Squish>
      <Squish onPress={onRemove} scaleTo={0.9} accessibilityLabel={`Take ${row.name} off the list`} style={{ width: 44, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
        <T size={26} color={C.inkSoft} style={{ lineHeight: 30 }}>
          ×
        </T>
      </Squish>
    </View>
  );
}

/** 0 to 1 as `on` turns true, and quickly back; at once when it mounts and with reduced motion. */
function useDrawn(on: boolean, ms: number) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  const was = useRef(on);
  useEffect(() => {
    if (was.current === on) return;
    was.current = on;
    if (reduced) v.setValue(on ? 1 : 0);
    else Animated.timing(v, { toValue: on ? 1 : 0, duration: on ? ms : D.pressIn, easing: Easing.linear, useNativeDriver: NATIVE }).start();
  }, [on, ms, reduced, v]);
  return v;
}

interface Line {
  x: number;
  y: number;
  width: number;
}
/** Where each line of a text runs, in a browser. */
function linesOf(el: ComponentRef<typeof Text> | null): Line[] {
  if (!el) return [];
  const node = el as unknown as HTMLElement;
  const box = node.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(node);
  const k = box.width / (node.offsetWidth || box.width || 1); // it may be measured while it is pressed, a little smaller
  return Array.from(range.getClientRects()).map((r) => ({ x: (r.left - box.left) / k, y: (r.top - box.top + r.height * 0.55) / k, width: r.width / k }));
}

/** What to buy; ticked, a line runs through the words, one line after the other. */
function Name({ children, done }: { children: string; done: boolean }) {
  const text = useRef<ComponentRef<typeof Text>>(null);
  const [lines, setLines] = useState<Line[]>([]); // none: crossed out plainly (it was so when the list opened, or it has changed its width)
  const size = useRef({ w: 0, h: 0 }); // on a phone, a name on one line is as wide as its box; one on two is crossed out plainly
  const was = useRef(done);
  // before the browser paints, or a plain line would show for a frame. Ahead of useDrawn's own effect, so the lines are there when it starts.
  useLayoutEffect(() => {
    if (done && !was.current) setLines(!NATIVE ? linesOf(text.current) : size.current.h > 0 && size.current.h < 34 ? [{ x: 0, y: size.current.h * 0.55, width: size.current.w }] : []);
    was.current = done;
  }, [done]);
  const v = useDrawn(done, 210);
  return (
    <View
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        size.current = { w, h };
        setLines([]);
      }}
      style={{ alignSelf: 'flex-start', maxWidth: '100%' }}
    >
      <Text
        ref={text}
        numberOfLines={2}
        style={{ fontFamily: F.medium, fontSize: 17, color: C.ink, textDecorationLine: done && !lines.length ? 'line-through' : 'none' }}
      >
        {children}
      </Text>
      {lines.map((l, i) => {
        const p = v.interpolate({ inputRange: [i / lines.length, (i + 1) / lines.length], outputRange: [0, 1], extrapolate: 'clamp' });
        const bar: ViewStyle = { position: 'absolute', left: l.x, top: l.y - 1, width: l.width, height: 2, borderRadius: 1, backgroundColor: C.ink };
        return <Animated.View key={i} pointerEvents="none" style={[bar, { transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [-l.width / 2, 0] }) }, { scaleX: p }] }]} />;
      })}
    </View>
  );
}

const CHECK = 20;
/** A round box to tick: it fills with colour and the check is drawn from left to right. */
export function Tick({ on }: { on: boolean }) {
  const v = useDrawn(on, 260);
  const at = (inputRange: number[], outputRange: number[]) => v.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return (
    <Animated.View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', transform: [{ scale: at([0, 0.2, 0.55, 0.8, 1], [1, 0.86, 1.2, 0.96, 1]) }] }}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 12, backgroundColor: C.mint, transform: [{ scale: at([0, 0.4], [0, 1]) }] }} />
      {/* a window that opens from the left over a check that stands still */}
      <Animated.View style={{ width: CHECK, height: CHECK, overflow: 'hidden', transform: [{ translateX: at([0.25, 0.85], [-CHECK, 0]) }] }}>
        <Animated.View style={{ transform: [{ translateX: at([0.25, 0.85], [CHECK, 0]) }] }}>
          <Icon name="done" size={CHECK} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function AddChip({ food, onPress }: { food: ListItem; onPress: () => void }) {
  const icon = useRef<ComponentRef<typeof View>>(null);
  return (
    <Squish
      onPress={() => {
        spotOf(icon.current, (from) => flying.set(food.name, { from, at: performance.now() }));
        onPress();
      }}
      sfx="none" // adding has its own sound
      scaleTo={0.94}
      accessibilityLabel={`Add ${food.name} to the list`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, borderRadius: R.pill, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, boxShadow: `0px 3px 0px ${C.line}`, marginBottom: 3, paddingLeft: 8, paddingRight: 9, paddingVertical: 4 }}
    >
      <View ref={icon}>
        <ItemIcon name={food.name} category={food.category ?? 'other'} size={26} />
      </View>
      <T size={14} style={{ flexShrink: 1 }}>
        {food.name}
      </T>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }}>
        <T size={16} weight="bold" style={{ lineHeight: 20 }}>
          +
        </T>
      </View>
    </Squish>
  );
}

/** One line for one thing or several ("milk, eggs"). Return adds them and the keyboard stays for the next. */
export function AddField({ label, onAdd, text, onText }: { label: string; onAdd: (names: string[]) => Promise<boolean>; text?: string; onText?: (t: string) => void }) {
  const [own, setOwn] = useState('');
  const value = text ?? own;
  const change = onText ?? setOwn;
  const submit = async () => {
    const names = splitNames(value);
    if (!names.length) return;
    change('');
    if (!(await onAdd(names))) change(value); // not saved: still there to try again
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Field label="" accessibilityLabel={label} placeholder={`${label}…`} value={value} onChangeText={change} onSubmitEditing={submit} submitBehavior="submit" blurOnSubmit={false} returnKeyType="done" maxLength={200} />
      </View>
      {value.trim() ? <Button small label="Add" onPress={submit} sfx="none" /> : null}
    </View>
  );
}
