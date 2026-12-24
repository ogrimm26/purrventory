import { useEffect, useState } from 'react';
import { Mascot } from '@/ui/SpriteCat';
import { Animated, Platform, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { act, type Action, getStock, listEvents, listLocations, listMembers, type EventView, type Location, type Member } from '@/db/repo';
import { addToList, undoFinish } from '@/db/shopping';
import { useDbQuery } from '@/db/bus';
import { amountFill, amountLabel, isLow, type Level } from '@/domain/categories';
import { formatSize } from '@/domain/amounts';
import { addDays, describeAgo, describeDaysLeft, formatDate, formatDay, isGuessed, moodFor, today } from '@/domain/expiry';
import { Appear, Button, Card, CatFace, Chip, ChipRow, FreshBadge, Icon, ItemIcon, Screen, SectionTitle, shieldTaps, T } from '@/ui/components';
import { UseFlow } from '@/ui/UseFlow';
import { fx } from '@/ui/feedback';
import { finish, goneToast, listedFor, notGone, notSaved, openedText, shortName, stillGood, toast } from '@/ui/overlay';
import { WithTabBar } from '@/ui/QuickBar';
import { clearAdded, knownStock, wasJustAdded } from '@/ui/stockCache';
import { EASE, SPRING, useReducedMotion } from '@/ui/motion';
import { useTheme } from '@/ui/settings';
import { useMe } from '@/ui/useMe';
import type { IconName } from '@/ui/icons';
import { Peeker, useHouseholdCoats } from '@/ui/companions';
import { HeroScene } from '@/ui/HeroScene';
import { C } from '@/ui/theme';

const NATIVE = Platform.OS !== 'web';

/** An event's "used" detail: "half:60" or an old "half". */
const usedDetail = (d: string) => {
  const [l, p] = d.split(':');
  return amountLabel(l as Level, p ? Number(p) : null).toLowerCase();
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const ACTION_TEXT: Record<string, string> = {
  added: 'added it',
  made: 'made it',
  edited: 'edited the details',
  used: 'used some',
  opened: 'opened it',
  finished: 'finished it',
  discarded: 'threw it out',
  restored: 'put it back on the list',
};

export default function ItemScreen() {
  useTheme();
  const { id, use } = useLocalSearchParams<{ id: string; use?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: item, loading } = useDbQuery((d) => getStock(d, id), [id], knownStock(id)); // opens with what the last screen knew
  const { data: events } = useDbQuery((d) => listEvents(d, id), [id], [] as EventView[]);
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: members, loading: asking } = useDbQuery(listMembers, [], [] as Member[]);
  const [moving, setMoving] = useState(false);
  const [isNew] = useState(() => wasJustAdded(id)); // straight from the Add form: a small welcome
  useEffect(() => clearAdded(), []);
  const who = me?.id ?? null;

  const coats = useHouseholdCoats();
  if (!item)
    return (
      <WithTabBar>
        <Screen>{loading ? null : <T>This item ran away.</T>}</Screen>
      </WithTabBar>
    );

  const t = today();
  const active = item.status === 'active';
  const fill = amountFill(item.level, item.pct);
  const longName = item.name.length > 15;
  const pathOf = (locId: string | null) => locs.find((l) => l.id === locId)?.path;
  /** Someone who has left the household is "someone". */
  const nameOf = (name: string | null) => (name && (asking || members.some((m) => m.name === name)) ? name : 'someone');
  const homeless = !item.location_path; // its place was removed
  const move = <Button key="move" small={!homeless} icon="move" label={homeless ? 'Move it somewhere' : 'Move'} variant={homeless ? 'primary' : 'ghost'} onPress={() => setMoving((m) => !m)} />;
  const places = moving ? (
    <Appear>
      <ChipRow>
        {locs.map((l) => (
          <Chip
            key={l.id}
            label={l.parent_id ? l.path : l.name}
            icon={l.parent_id ? undefined : /store/i.test(l.name) ? 'storeroom' : l.storage}
            selected={l.id === item.location_id}
            color={C.lavender}
            sfx="none"
            onPress={() =>
              save({ type: 'moved', locationId: l.id }, () => {
                fx.saved();
                toast(`Moved to ${l.path}.`, { icon: 'move' });
                setMoving(false);
              })
            }
          />
        ))}
      </ChipRow>
    </Appear>
  ) : null;
  const putOnList = () => {
    shieldTaps(); // a double tap says it once
    addToList(db, [{ name: item.name, category: item.category, why: isLow(item.level) ? 'low' : 'typed', stock_id: id }], who).then((added) => {
      if (added.length) fx.added();
      else fx.tap();
      toast(added.length ? `On the shopping list: ${shortName(item.name)}` : 'It’s already on the shopping list.', { icon: 'cart' });
    }, notSaved);
  };
  const save = (a: Action, done: () => void) => act(db, id, a, who).then(done, notSaved);
  const buyAgain = () => {
    shieldTaps(350); // a double tap's second tap must not press something on the form
    router.push({ pathname: '/add', params: { name: item.name } });
  };

  return (
    <WithTabBar>
      <Screen>
        <Stack.Screen options={UNTITLED} />
        {/* the name, up in the empty space beside the peeking cat (the padding is the cat's) */}
        <View style={{ minHeight: 36, marginTop: -14, paddingRight: 112, justifyContent: 'center' }}>
          <T weight="bold" size={longName ? 22 : 28} numberOfLines={4} style={{ lineHeight: longName ? 26 : 34 }}>
            {item.name}
          </T>
        </View>
        <Peeker coat={coats[1]} right={30}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.peach, borderColor: C.heroLine }}>
            <HeroScene />
            <Mascot mood={active ? (item.freshness === 'expired' ? 'neutral' : moodFor(item.freshness)) : item.status === 'finished' ? 'happy' : 'neutral'} height={88} cue={isNew ? HELLO : undefined} />
            <View style={{ flex: 1, gap: 4, alignItems: 'center' }}>
              <PopIn on={isNew}>
                <ItemIcon name={item.name} category={item.category} size={56} />
              </PopIn>
              {active ? (
                <FreshBadge item={item} hero />
              ) : (
                <T weight="medium">{item.status === 'finished' ? 'Finished. Nicely done!' : 'Thrown out'}</T>
              )}
            </View>
          </Card>
        </Peeker>

        <Card style={{ gap: 10 }}>
          <Row icon="pin" k="Where" v={item.location_path ?? 'No place yet'} />
          <Row icon={item.kind === 'prepped' ? 'prep' : 'cart'} k={item.kind === 'prepped' ? 'Made' : 'Bought'} v={`${formatDate(item.bought_on)} (${describeAgo(item.bought_on, t)})`} />
          {item.expires_on ? <Row icon="calendar" k="Best before" v={item.expires_guess ? `${formatDay(item.expires_on)} (our guess)` : formatDate(item.expires_on)} /> : null}
          {item.kind === 'bought' ? <Row icon="open" k="Opened" v={item.opened_on ? `${formatDate(item.opened_on)} (${describeAgo(item.opened_on, t)})` : 'Still sealed'} /> : null}
          {/* gone: how long it keeps and when to eat it no longer matter */}
          {active && item.open_life_days != null ? (
            <Row icon="hourglass" k="Keeps for" v={`${item.open_life_days} day${item.open_life_days === 1 ? '' : 's'} ${item.kind === 'prepped' ? 'after making' : 'once opened'}`} />
          ) : null}
          {active ? <Row icon="calendar" k="Eat by" v={item.days_left == null ? 'No date' : `${formatDate(addDays(t, item.days_left))} · ${describeDaysLeft(item.days_left, isGuessed(item))}`} bold /> : null}
          <View style={{ gap: 4 }}>
            <Row
              icon="amount"
              k="Amount"
              v={active ? [formatSize(item.size_qty, item.size_unit), item.count != null ? `${item.count} left` : item.level === 'na' ? '' : amountLabel(item.level, item.pct)].filter(Boolean).join(' · ') || 'Not tracked' : 'None left'}
            />
            {active && fill != null ? <AmountBar fill={fill} /> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="cats" size={24} />
              <T color={C.inkSoft}>Last used</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {item.last_used_coat && nameOf(item.last_used_name) === item.last_used_name ? <CatFace coat={item.last_used_coat} size={26} /> : null}
              <T weight="medium">{item.last_used_on ? `${cap(nameOf(item.last_used_name))}, ${describeAgo(item.last_used_on, t)}` : 'Never'}</T>
            </View>
          </View>
          {item.note ? <Row icon="edit" k="Note" v={item.note} /> : null}
        </Card>

        {active ? (
          <>
            <SectionTitle icon="paw">What changed?</SectionTitle>
            {homeless ? move : null}
            {homeless ? places : null}
            {item.check && item.days_left != null ? (
              <>
                <T size={15}>Our guess was {formatDay(addDays(t, item.days_left))}. Smell it, look at it, then decide.</T>
                <Button
                  icon="done"
                  label="Still good"
                  sfx="none"
                  onPress={() => {
                    shieldTaps(); // the buttons below move up under the finger
                    stillGood(db, item, who).catch(notSaved);
                  }}
                />
              </>
            ) : null}
            {/* gone off: throwing it is the likely job, so it leads */}
            {item.freshness === 'expired' ? (
              <Button
                icon="trash"
                label="It’s gone off: throw it out"
                color={C.rose}
                textColor={C.ink}
                sfx="none"
                onPress={() => {
                  shieldTaps();
                  save({ type: 'discarded' }, () => {
                    fx.discarded();
                    goneToast(db, [id], who, `Thrown out: ${shortName(item.name)}. Bye!`, 'sad');
                  });
                }}
              />
            ) : null}
            <UseFlow item={item} locs={locs} who={who} quiet={item.freshness === 'expired' || item.check || homeless} moving={use === 'move'} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {item.kind === 'bought' && !item.opened_on ? (
                <Button
                  small
                  icon="open"
                  label="Opened today"
                  variant="soft"
                  sfx="none"
                  onPress={() => {
                    shieldTaps(); // Move slides in under the finger
                    save({ type: 'opened' }, () => {
                      fx.saved();
                      toast(openedText(item), { icon: 'clock' });
                    });
                  }}
                />
              ) : null}
              {homeless ? null : move}
              <Button small icon="edit" label="Edit" variant="ghost" onPress={() => (shieldTaps(350), router.push({ pathname: '/add', params: { id } }))} />
            </View>
            {homeless ? null : places}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <Button
                style={{ flex: 1, paddingHorizontal: 10 }}
                icon="sparkle"
                label="Finished it"
                color={C.mint}
                textColor={C.ink}
                sfx="none"
                onPress={() => {
                  shieldTaps(); // a burst of taps logs it once
                  finish(db, item, who).catch(notSaved);
                }}
              />
              <Button
                style={{ flex: 1, paddingHorizontal: 10 }}
                icon="trash"
                label="Threw it out"
                color={C.rose}
                textColor={C.ink}
                sfx="none"
                onPress={() => {
                  shieldTaps();
                  save({ type: 'discarded' }, () => {
                    fx.discarded();
                    goneToast(db, [id], who, `Thrown out: ${shortName(item.name)}. Next time!`, 'sad');
                  });
                }}
              />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button small icon="cart" label="Put on the list" variant="ghost" sfx="none" style={{ flexGrow: 1 }} onPress={putOnList} />
              <Button small icon="more" label="Add another" variant="ghost" style={{ flexGrow: 1 }} onPress={buyAgain} />
            </View>
          </>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              label="We still have it"
              variant="ghost"
              style={{ flex: 1, paddingHorizontal: 10 }}
              sfx="none"
              onPress={() =>
                undoFinish(db, [id], listedFor(id), who).then(() => {
                  notGone(id);
                  fx.undone();
                  toast('Back in the stash!');
                }, notSaved)
              }
            />
            <Button label="Add it again" icon="cart" style={{ flex: 1, paddingHorizontal: 10 }} onPress={buyAgain} />
          </View>
        )}

        <SectionTitle icon="history">History</SectionTitle>
        {events.map((e, k) => (
          <Appear key={e.id} index={k}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {e.member_coat && nameOf(e.member_name) === e.member_name ? <CatFace coat={e.member_coat} size={26} /> : <Icon name="paw" size={22} muted />}
              <T size={14} style={{ flex: 1 }}>
                <T size={14} weight="medium">
                  {cap(nameOf(e.member_name))}
                </T>{' '}
                {e.action === 'put_back'
                  ? `put it back in ${pathOf(e.detail) ?? 'its spot'}`
                  : e.action === 'moved'
                    ? `moved it to ${pathOf(e.detail) ?? 'a new spot'}`
                    : ACTION_TEXT[e.action] ?? e.action}
                {e.action === 'used' && e.detail && item.count == null ? ` (now ${usedDetail(e.detail)})` : ''} · {describeAgo(today(new Date(e.at)), t)}
              </T>
            </View>
          </Appear>
        ))}
      </Screen>
    </WithTabBar>
  );
}

/** One object for good: a new one at every render redraws the header each time. */
const UNTITLED = { title: '' };

const HELLO = { id: 1, kind: 'perk' as const };

/** Pops up to full size once, a moment after the page is in. */
function PopIn({ on, children }: { on: boolean; children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  const [s] = useState(() => new Animated.Value(on && !reducedMotion ? 0.6 : 1));
  useEffect(() => {
    if (on) Animated.spring(s, { toValue: 1, ...SPRING.pop, delay: 140, useNativeDriver: NATIVE }).start();
  }, [on, s]);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

/** How much is left. It drains (slides out to the left inside its track) when some is used,
 * a moment late so the closing sheet doesn't hide it, and warms to amber at a quarter. */
function AmountBar({ fill }: { fill: number }) {
  const reducedMotion = useReducedMotion();
  const [w, setW] = useState(0);
  const [v] = useState(() => new Animated.Value(fill));
  useEffect(() => {
    if (reducedMotion) v.setValue(fill);
    else Animated.timing(v, { toValue: fill, duration: 450, delay: 160, easing: EASE.in, useNativeDriver: NATIVE }).start();
  }, [fill, v, reducedMotion]);
  const layer = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 5 } as const;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden', marginLeft: 30 }}>
      {w > 0 ? (
        <Animated.View style={[layer, { backgroundColor: C.ok, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }] }]}>
          <Animated.View style={[layer, { backgroundColor: C.peachDeep, opacity: v.interpolate({ inputRange: [0.25, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }) }]} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function Row({ k, v, bold, icon }: { k: string; v: string; bold?: boolean; icon: IconName }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={24} />
        <T color={C.inkSoft}>{k}</T>
      </View>
      <T weight={bold ? 'bold' : 'medium'} style={{ flexShrink: 1, minWidth: 0, textAlign: 'right' }}>
        {v}
      </T>
    </View>
  );
}
