import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDbQuery } from '@/db/bus';
import { listLocations, type Location } from '@/db/repo';
import { addToBasket, daysIn, listUnpack, putAway, setShopping, splitNames, undoPutAway, type Unpack } from '@/db/shopping';
import { STORAGE_INFO, type Storage } from '@/domain/categories';
import { Button, Chip, ChipRow, Empty, Icon, ItemIcon, Screen, shieldTaps, Squish, T } from '@/ui/components';
import { fx } from '@/ui/feedback';
import type { IconName } from '@/ui/icons';
import { keepData } from '@/ui/keepData';
import { notSaved, shortName, toast } from '@/ui/overlay';
import { Cell, LayoutAnimationConfig } from '@/ui/Reflow';
import { Sheet } from '@/ui/Sheet';
import { AddField, Tick } from '@/ui/ShoppingList';
import { useTheme } from '@/ui/settings';
import { C, R } from '@/ui/theme';
import { useMe } from '@/ui/useMe';

/** What was changed by hand on a row; the rest stays as we guessed it. */
interface Change {
  place?: string;
  days?: number | null;
  old?: boolean;
}

const DAYS = [2, 3, 5, 7, 14, 30, 90, 180, 365];
const span = (n: number) => {
  const [k, unit] = n < 14 && n !== 7 ? [n, 'day'] : n < 28 ? [Math.round(n / 7), 'week'] : n < 365 ? [Math.round(n / 30.4), 'month'] : [Math.round(n / 365), 'year'];
  return `${k} ${unit}${k === 1 ? '' : 's'}`;
};
const about = (n: number | null) => (n == null ? 'no date' : `about ${span(n)}`);

/** The shopping is home: every thing in the basket on one page, each with a place and a rough date already filled in. */
export default function PutAwayScreen() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: me } = useMe();
  const who = me?.id ?? null;
  const { data: basket, loading } = useDbQuery(listUnpack, [], [] as Unpack[]);
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const [changes, setChanges] = useState<Record<string, Change>>({});
  const [extra, setExtra] = useState('');
  const [leaving, setLeaving] = useState<Unpack[] | null>(null); // saved: the page keeps its rows while it goes
  const [sheet, setSheet] = useState<{ id: string; what: 'place' | 'days' } | null>(null); // stays after closing, for the way down
  const [open, setOpen] = useState(false);
  const saving = useRef(false);

  const change = (id: string, c: Change) => setChanges((x) => ({ ...x, [id]: { ...x[id], ...c } }));
  const placeOf = (id: string | null) => locs.find((l) => l.id === id);
  const changed = (x: Unpack): Unpack => {
    const c = changes[x.id] ?? {};
    const place = placeOf(c.place ?? null);
    return {
      ...x,
      location_id: place?.id ?? x.location_id,
      days: c.days !== undefined ? c.days : place ? daysIn(x.name, x.category, place) : x.days, // the freezer keeps things longer
    };
  };
  const things = leaving ?? basket.map(changed);
  const picked = things.find((x) => x.id === sheet?.id);

  const ask = (id: string, what: 'place' | 'days') => {
    setSheet({ id, what });
    setOpen(true);
  };
  const choose = (c: Change) => {
    if (!sheet) return;
    shieldTaps(300); // the second tap of a double tap must not land on the page behind
    change(sheet.id, c);
    setOpen(false);
  };
  const notBought = async (x: Unpack) => {
    shieldTaps(300); // the next row slides under the finger
    try {
      await setShopping(db, x.ids, 'need');
      toast(`Back on the list: ${shortName(x.name)}`, {
        food: x,
        action: { label: 'Undo', onPress: () => setShopping(db, x.ids, 'got').then(fx.undone, notSaved) },
      });
    } catch (e) {
      notSaved(e);
    }
  };
  const add = async (names: string[]) => {
    try {
      await addToBasket(db, names, who);
      fx.added();
      return true;
    } catch (e) {
      notSaved(e);
      return false;
    }
  };

  const save = async () => {
    if (saving.current) return; // a double tap must not do it twice
    saving.current = true;
    shieldTaps();
    fx.unpacking(things);
    try {
      let all = things;
      const typed = splitNames(extra); // typed but not added yet: it was bought all the same
      if (typed.length) {
        await addToBasket(db, typed, who);
        setExtra('');
        all = (await listUnpack(db)).map(changed);
      }
      setLeaving(all);
      const done = await putAway(db, all, all.flatMap((x) => (changes[x.id]?.old ? x.old.map((o) => o.id) : [])), who);
      keepData();
      fx.away();
      if (router.canDismiss()) router.dismissAll();
      router.navigate('/');
      const n = done.stock.length;
      const one = all.find((x) => x.id === done.stock[0]);
      if (!n) return toast('That was put away already.'); // by the other phone
      toast(n === 1 && one ? `Put away: ${shortName(one.name)}` : `${n} things are away.`, {
        mood: 'happy',
        action: { label: 'Undo', onPress: () => undoPutAway(db, done, who).then(() => (fx.undone(), toast('Back in the basket.', { icon: 'cart' })), notSaved) },
      });
    } catch (e) {
      saving.current = false; // only a failed save may be tried again: after success this page is leaving
      setLeaving(null);
      notSaved(e);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Screen style={{ paddingBottom: 24 }}>
        {loading ? null : (
          <LayoutAnimationConfig skipEntering>
            <View>
              {things.length ? (
                <Cell key="hint">
                  <T color={C.inkSoft}>Tap a place or the days to change it. The days are our guess, so check the pack.</T>
                </Cell>
              ) : (
                <Cell key="empty">
                  <Empty title="The basket is empty" subtitle="Tick things on the shopping list, or type what you bought." />
                </Cell>
              )}
              {things.map((x) => (
                <Cell key={x.id}>
                  <Row
                    thing={x}
                    place={placeOf(x.location_id)?.path ?? 'choose a place'}
                    old={!!changes[x.id]?.old}
                    onPlace={() => ask(x.id, 'place')}
                    onDays={() => ask(x.id, 'days')}
                    onOld={() => change(x.id, { old: !changes[x.id]?.old })}
                    onNotBought={() => notBought(x)}
                  />
                </Cell>
              ))}
              <Cell key="extra" gap={0}>
                <AddField label="Something else" onAdd={add} text={extra} onText={setExtra} />
              </Cell>
            </View>
          </LayoutAnimationConfig>
        )}
      </Screen>
      {/* always in reach, however long the list */}
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 + insets.bottom, borderTopWidth: 2, borderColor: C.line, backgroundColor: C.bg }}>
        <Button label="Put it all away" icon="done" sfx="none" disabled={!things.length && !extra.trim()} onPress={save} />
      </View>

      <Sheet open={open && !!picked} onClose={() => setOpen(false)}>
        {picked && sheet?.what === 'days' ? (
          <>
            <T weight="bold" size={18}>
              How long will it keep? ({shortName(picked.name)})
            </T>
            <ChipRow>
              <Chip label="No date" color={C.lavender} selected={picked.days == null} onPress={() => choose({ days: null })} />
              {[...new Set([...DAYS, ...(picked.days == null ? [] : [picked.days])])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <Chip key={n} label={span(n)} selected={picked.days === n} onPress={() => choose({ days: n })} />
                ))}
            </ChipRow>
          </>
        ) : picked ? (
          <>
            <T weight="bold" size={18}>
              Where does it go? ({shortName(picked.name)})
            </T>
            {(Object.keys(STORAGE_INFO) as Storage[]).map((s) => {
              const spots = locs.filter((l) => l.storage === s);
              if (!spots.length) return null;
              return (
                <View key={s} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name={s} size={20} />
                    <T size={13} color={C.inkSoft}>
                      {STORAGE_INFO[s].label}
                    </T>
                  </View>
                  <ChipRow>
                    {spots.map((l) => (
                      <Chip key={l.id} label={l.parent_id ? l.path.split(' › ').slice(1).join(' › ') || l.name : l.name} color={C.lavender} selected={l.id === picked.location_id} onPress={() => choose({ place: l.id })} />
                    ))}
                  </ChipRow>
                </View>
              );
            })}
          </>
        ) : null}
      </Sheet>
    </View>
  );
}

function Row({ thing, place, old, onPlace, onDays, onOld, onNotBought }: {
  thing: Unpack;
  place: string;
  old: boolean;
  onPlace: () => void;
  onDays: () => void;
  onOld: () => void;
  onNotBought: () => void;
}) {
  return (
    <View style={{ borderRadius: R.md, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, paddingLeft: 12, paddingVertical: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <ItemIcon name={thing.name} category={thing.category} size={32} />
        <T size={17} weight="bold" numberOfLines={2} style={{ flex: 1 }}>
          {thing.name}
        </T>
        <Squish onPress={onNotBought} accessibilityLabel={`${thing.name}: not bought`} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
          <T size={13} color={C.inkSoft} style={{ textDecorationLine: 'underline' }}>
            Not bought
          </T>
        </Squish>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, paddingRight: 12 }}>
        <Pill icon="pin" text={place} label={`${thing.name} goes in ${place}. Change`} onPress={onPlace} />
        <Pill icon="hourglass" text={about(thing.days)} label={`${thing.name}: ${about(thing.days)}. Change`} onPress={onDays} />
      </View>
      {thing.old.length ? (
        <Squish onPress={onOld} sfx="tick" scaleTo={0.98} accessibilityRole="checkbox" accessibilityState={{ checked: old }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingRight: 12 }}>
          <Tick on={old} />
          <T size={14} style={{ flex: 1 }}>
            {thing.old.length === 1 ? 'Throw out the old one too' : `Throw out the ${thing.old.length} old ones too`}
          </T>
        </Squish>
      ) : null}
    </View>
  );
}

/** Small to look at, a full-size target to hit. */
function Pill({ icon, text, label, onPress }: { icon: IconName; text: string; label: string; onPress: () => void }) {
  return (
    <Squish onPress={onPress} sfx="open" accessibilityLabel={label} style={{ minHeight: 44, flexShrink: 1, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: R.pill, borderWidth: 2, borderColor: C.line, backgroundColor: C.bg, paddingHorizontal: 10, paddingVertical: 5 }}>
        <Icon name={icon} size={16} />
        <T size={14} style={{ flexShrink: 1 }}>
          {text}
        </T>
      </View>
    </Squish>
  );
}
