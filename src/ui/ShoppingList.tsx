import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { StockView } from '@/db/repo';
import { addToList, setShopping, splitNames, type ListItem, type Shopping, type ShoppingRow } from '@/db/shopping';
import { Button, Field, Icon, ItemIcon, SectionTitle, shieldTaps, Squish, T } from './components';
import { fx } from './feedback';
import { notSaved, shortName, toast } from './overlay';
import { Cell, LayoutAnimationConfig } from './Reflow';
import { useTheme } from './settings';
import { Mascot } from './SpriteCat';
import { C, R } from './theme';
import { useMe } from './useMe';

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
  const need = rows.filter((r) => now(r) === 'need');
  const got = rows.filter((r) => now(r) === 'got');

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
  const row = (r: ShoppingRow) => cell(r.id, <Row row={r} me={me?.name} got={now(r) === 'got'} onTick={() => set(r, now(r) === 'got' ? 'need' : 'got')} onRemove={() => remove(r)} />);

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
  cell('add', <AddField label="Add to the list" onAdd={(names) => add(names.map((name) => ({ name })))} />, 0);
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
      <View>{cells}</View>
    </LayoutAnimationConfig>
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

function Row({ row, got, me, onTick, onRemove }: { row: ShoppingRow; got: boolean; me?: string; onTick: () => void; onRemove: () => void }) {
  const by = row.added_name && row.added_name !== me ? `Added by ${row.added_name}` : null;
  const under = [REASON[row.why ?? ''] ?? by, atHome(row.have)].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: R.sm, borderWidth: 2, borderColor: C.line, backgroundColor: got ? C.bg : C.card }}>
      <Squish
        onPress={() => (got ? fx.unbasket() : fx.basket(), onTick())}
        sfx="none"
        scaleTo={0.98}
        accessibilityRole="checkbox"
        accessibilityLabel={[row.name, under].filter(Boolean).join(', ')}
        accessibilityState={{ checked: got }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 8, opacity: got ? 0.65 : 1 }}
      >
        <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Tick on={got} />
        </View>
        <ItemIcon name={row.name} category={row.category} size={32} />
        <View style={{ flex: 1, paddingVertical: 4 }}>
          <T size={17} weight="medium" numberOfLines={2} style={got ? { textDecorationLine: 'line-through' } : null}>
            {row.name}
          </T>
          {under && !got ? (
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

/** A round box to tick. */
export function Tick({ on }: { on: boolean }) {
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.ink, backgroundColor: on ? C.mint : C.card, alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Icon name="done" size={20} /> : null}
    </View>
  );
}

function AddChip({ food, onPress }: { food: ListItem; onPress: () => void }) {
  return (
    <Squish
      onPress={onPress}
      sfx="none" // adding has its own sound
      scaleTo={0.94}
      accessibilityLabel={`Add ${food.name} to the list`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, borderRadius: R.pill, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, paddingLeft: 8, paddingRight: 12, paddingVertical: 4 }}
    >
      <ItemIcon name={food.name} category={food.category ?? 'other'} size={26} />
      <T size={14} style={{ flexShrink: 1 }}>
        {food.name}
      </T>
      <T size={18} weight="bold" color={C.inkSoft}>
        +
      </T>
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
