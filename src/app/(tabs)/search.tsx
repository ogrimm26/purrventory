import { useEffect, useState, type ReactNode } from 'react';
import { Mascot } from '@/ui/SpriteCat';
import { Animated, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { searchStock, type StockView } from '@/db/repo';
import { addToList, listShopping, setShopping, splitNames, type Shopping, type ShoppingRow } from '@/db/shopping';
import { useDbQuery } from '@/db/bus';
import { describeAgo, formatDate, today } from '@/domain/expiry';
import { isLow } from '@/domain/categories';
import { sameFood, matchesFood } from '@/domain/foodMatch';
import { Appear, Button, Card, Chip, ChipRow, Field, ItemIcon, Screen, shieldTaps, StockRowCard, T } from '@/ui/components';
import { Peeker, useHouseholdCoats } from '@/ui/companions';
import { fx } from '@/ui/feedback';
import { notSaved, openItemSheet, shortName, toast } from '@/ui/overlay';
import { putOnList, ShoppingList } from '@/ui/ShoppingList';
import { keepStock } from '@/ui/stockCache';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';
import { useMe } from '@/ui/useMe';

const ASK = 'Do we have it? Check first.';
const NOTHING = { term: '', results: [] as StockView[] };
const NO_LIST: Shopping = { need: [], got: [], low: [], usual: [] };

/** The shopping list, and above it the question to ask in the shop: do we have it? */
export default function ShoppingScreen() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: list, loading } = useDbQuery(listShopping, [], NO_LIST);
  const [q, setQ] = useState('');
  const [showGone, setShowGone] = useState(false);
  // each answer keeps the word it was found for: the card below speaks only of that word, never of one still being looked up
  const { data, fresh } = useDbQuery(async (db) => ({ term: q.trim(), results: await searchStock(db, q, showGone) }), [q, showGone], NOTHING);
  const results = q.trim() ? data.results : [];
  const active = results.filter((r) => r.status === 'active');
  const gone = results.filter((r) => r.status !== 'active');
  // what's actually usable: in the house and not gone off
  const usable = active.filter((r) => r.freshness !== 'expired');
  const spoilt = active.length - usable.length;
  // words that only start alike (egg, eggplant) are shown, but never as a yes
  const allLow = usable.length > 0 && usable.every((r) => isLow(r.level));
  const term = q.trim() && data.term;
  const coats = useHouseholdCoats();
  const listed = term ? [...list.need, ...list.got].find((r) => matchesFood(term, { name: r.name })) : undefined;
  const wanted = async (typed: string) => {
    const items = splitNames(typed).map((name) => ({ name }));
    if (!(await putOnList(items, () => addToList(db, items, me?.id ?? null)))) return;
    setQ(''); // back to the list, with it on
    if (items.length === 1) toast(`On the list: ${shortName(items[0].name)}`, { food: { ...items[0], category: 'other' } });
  };
  const tick = async (r: ShoppingRow) => {
    try {
      await setShopping(db, r.ids, 'got');
      fx.basket();
      setQ('');
      toast(`In the basket: ${shortName(r.name)}`, { food: r });
    } catch (e) {
      notSaved(e);
    }
  };
  /** The way on from an answer: the list first, the Add form for what is in the bag already. */
  const next = (name: string) => (
    <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 8 }}>
      {listed ? (
        <T style={{ textAlign: 'center' }}>{listed.status === 'got' ? `In the basket: ${listed.name}` : `On the shopping list: ${listed.name}`}</T>
      ) : (
        <Button small icon="cart" label="Put on the list" sfx="none" onPress={() => wanted(name)} />
      )}
      {listed?.status === 'got' ? null : <Button small variant="ghost" label="Already bought it" sfx={listed ? 'none' : 'tap'} onPress={() => (listed ? tick(listed) : buy(name))} />}
    </View>
  );
  const buy = (name: string) => {
    shieldTaps(350); // a double tap's second tap must not press something on the form
    router.push({ pathname: '/add', params: { name } });
  };

  return (
    <Screen room="shopping" style={{ flexGrow: 1 }}>
      <View style={{ height: 10 }} />
      {/* the label stands outside: it grows with the phone's text size, and the cat peeks over the box itself */}
      <View>
        <T weight="medium" size={14} color={C.inkSoft} style={{ marginBottom: 6, paddingRight: 92 }}>
          {ASK}
        </T>
        <Peeker coat={coats[1]}>
          <Field
            label=""
            accessibilityLabel={ASK}
            placeholder="e.g. paneer, jeera, oat milk…"
            value={q}
            onChangeText={setQ}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </Peeker>
      </View>
      {!q.trim() && !loading ? <ShoppingList list={list} /> : null}

      {term && active.length > 0 && usable.length === 0 ? (
        <Answer current={fresh}>
          <Card style={{ alignItems: 'center', gap: 8, backgroundColor: C.rose, borderColor: C.edgeRose }}>
            <Mascot mood="shocked" height={64} noPet />
            <T weight="bold" size={17} style={{ textAlign: 'center' }}>
              {spoilt === 1 ? 'There’s one at home, but it’s gone off.' : `There are ${spoilt} at home, but they’ve all gone off.`} Buy fresh!
            </T>
            {next(term)}
          </Card>
        </Answer>
      ) : null}

      {term && active.length === 0 ? (
        <Answer current={fresh}>
          <Card style={{ alignItems: 'center', gap: 8, backgroundColor: C.mint, borderColor: C.edgeMint }}>
            <Mascot mood="happy" height={64} />
            <T weight="bold" size={17} style={{ textAlign: 'center' }}>
              Can’t find “{term}” at home. Check the spelling, then buy away!
            </T>
            {next(term)}
          </Card>
        </Answer>
      ) : null}

      {usable.length > 0 ? (
        <Answer current={fresh}>
          <Card style={{ backgroundColor: C.butter, borderColor: C.edgeButter, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Mascot mood="smug" height={64} noPet />
            <View style={{ flex: 1, gap: 8, alignItems: 'flex-start' }}>
              <T weight="bold">
                {!usable.some((r) => sameFood(term, r.name))
                  ? 'Not sure it’s the same, but we have this:'
                  : allLow
                  ? `We have ${usable.length === 1 ? 'one' : usable.length}, but it’s running low. Buy more if you need it.`
                  : `We already have ${usable.length === 1 ? 'one' : usable.length}! Maybe don’t buy more.`}
                {spoilt > 0 ? ` (${spoilt} more ${spoilt === 1 ? 'has' : 'have'} gone off.)` : ''}
              </T>
              {listed ? (
                <T size={14}>{listed.status === 'got' ? 'It’s in the basket.' : 'It’s on the shopping list.'}</T>
              ) : allLow && term ? (
                <Button small icon="cart" label="Put on the list" sfx="none" onPress={() => wanted(usable[0].name)} />
              ) : null}
            </View>
          </Card>
        </Answer>
      ) : null}
      {active.map((i, k) => (
        <StockRowCard key={i.id} item={i} index={k + 1} onLongPress={openItemSheet} />
      ))}

      {gone.length > 0 ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <T weight="bold" color={C.inkSoft}>
            In the past
          </T>
          {gone.map((i, k) => (
            <Appear key={i.id} index={k}>
              <Card onPress={() => (keepStock(i), shieldTaps(350), router.push(`/item/${i.id}`))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: 0.85 }}>
                <ItemIcon name={i.name} category={i.category} size={32} muted />
                <View style={{ flex: 1 }}>
                  <T weight="medium">{i.name}</T>
                  <T size={13} color={C.inkSoft}>
                    {i.status === 'finished' ? 'Finished' : 'Thrown out'} · bought {formatDate(i.bought_on)} · last used {describeAgo(i.last_used_on, today())}
                  </T>
                </View>
              </Card>
            </Appear>
          ))}
        </View>
      ) : null}
      {q.trim() ? (
        <ChipRow>
          <Chip label="Include finished & thrown out" icon="archive" selected={showGone} onPress={() => setShowGone((v) => !v)} />
        </ChipRow>
      ) : null}
    </Screen>
  );
}

/**
 * The verdict. While a newer word is being looked up it fades away and can't be tapped, so a slow search never leaves
 * an old "Safe to buy!" standing; a quick one is back before the fade shows.
 */
function Answer({ current, children }: { current: boolean; children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(current ? 1 : 0));
  useEffect(() => {
    Animated.timing(v, { toValue: current ? 1 : 0, duration: 120, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [current, v]);
  return (
    <Appear>
      <Animated.View pointerEvents={current ? 'auto' : 'none'} aria-hidden={!current} style={{ opacity: v }}>
        {children}
      </Animated.View>
    </Appear>
  );
}
