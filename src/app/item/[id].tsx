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
import { Appear, Button, Card, CatFace, ChipRow, FreshBadge, Icon, Screen, SectionTitle, shieldTaps, Squish, T } from '@/ui/components';
import { JuiceBar } from '@/ui/controls';
import { Enter } from '@/ui/Enter';
import { Page, Top } from '@/ui/PageTop';
import { Plate } from '@/ui/Plate';
import { TintChip } from '@/ui/TintChip';
import { freshTint, placeTint, ringColor, tintOf, type Tint } from '@/ui/tints';
import { useColumn } from '@/ui/wide';
import { UseFlow } from '@/ui/UseFlow';
import { fx } from '@/ui/feedback';
import { finish, goneToast, listedFor, notGone, notSaved, openedText, shortName, stillGood, toast } from '@/ui/overlay';
import { BackButton, WithTabBar } from '@/ui/QuickBar';
import { clearAdded, knownStock, wasJustAdded } from '@/ui/stockCache';
import { SPRING, useReducedMotion } from '@/ui/motion';
import { useTheme } from '@/ui/settings';
import { useMe } from '@/ui/useMe';
import type { IconName } from '@/ui/icons';
import { Peeker, useHouseholdCoats } from '@/ui/companions';
import { C, R } from '@/ui/theme';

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

const back = () => <BackButton pair />;
/** One object per colour, kept: a new one at every render redraws the header each time. */
const headers = new Map<string, { title: string; headerStyle: { backgroundColor: string }; headerLeft: typeof back }>();
function headerOf(face: string) {
  const kept = headers.get(face) ?? { title: '', headerStyle: { backgroundColor: face }, headerLeft: back };
  headers.set(face, kept);
  return kept;
}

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
  const { two, room, width, max } = useColumn(true);
  const tint: Tint = item ? (item.status === 'active' ? freshTint(item.freshness) : item.status === 'finished' ? 'mint' : 'rose') : 'lavender';
  const face = tintOf(tint)[0];
  const header = headerOf(face);
  if (!item)
    return (
      <WithTabBar>
        <Screen>
          {loading ? null : (
            <Appear style={{ alignItems: 'center', gap: 6, paddingVertical: 24 }}>
              <Mascot mood="smug" height={92} />
              <T>This item ran away.</T>
            </Appear>
          )}
        </Screen>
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
          <TintChip
            key={l.id}
            tint={placeTint(l)}
            label={l.parent_id ? l.path : l.name}
            icon={l.parent_id ? undefined : /store/i.test(l.name) ? 'storeroom' : l.storage}
            selected={l.id === item.location_id}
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

  const plate = Math.min(168, Math.max(116, room * 0.4));
  const stage = (
    <Top tint={tint} pair beams={1 - plate / 2 / (Math.min(width, max) - 32)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: plate + 46, paddingBottom: 40 }}>
      <View style={{ flex: 1, gap: 6, alignSelf: 'stretch', justifyContent: 'space-between' }}>
        <View style={{ gap: 6 }}>
          <T weight="bold" size={longName ? 22 : 30} numberOfLines={4} style={{ lineHeight: longName ? 26 : 35 }}>
            {item.name}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="pin" size={18} />
            <T size={15} weight="medium" style={{ flexShrink: 1 }}>
              {item.location_path ?? 'No place yet'}
            </T>
          </View>
        </View>
        {/* it sits on the hill, not in the air over it */}
        <View style={{ alignItems: 'flex-start', marginLeft: 6, marginBottom: -33 }}>
          <Mascot mood={active ? (item.freshness === 'expired' ? 'neutral' : moodFor(item.freshness)) : item.status === 'finished' ? 'happy' : 'neutral'} height={92} cue={isNew ? HELLO : undefined} />
        </View>
      </View>
      <View style={{ alignItems: 'center' }}>
        <PopIn on={isNew}>
          <Plate food={item} size={plate} well={face} rim={tintOf(tint)[1]} ring={ringColor(item.freshness)} days={active ? item.days_left : null} />
        </PopIn>
        <View style={{ marginTop: -22, alignItems: 'center', maxWidth: plate + 20 }}>
          {active ? (
            <FreshBadge item={item} hero />
          ) : (
            <View style={{ borderRadius: R.pill, backgroundColor: C.card, borderWidth: 2, borderColor: tintOf(tint)[1], paddingHorizontal: 12, paddingVertical: 4 }}>
              <T weight="bold" style={{ textAlign: 'center' }}>
                {item.status === 'finished' ? 'Finished. Nicely done!' : 'Thrown out'}
              </T>
            </View>
          )}
        </View>
      </View>
    </Top>
  );
  const amount = [formatSize(item.size_qty, item.size_unit), item.count != null ? `${item.count} left` : item.level === 'na' ? '' : amountLabel(item.level, item.pct)].filter(Boolean).join(' · ');

  const amountCard = active ? (
    <Peeker coat={coats[1]} right={30}>
      <Card style={{ gap: 8, paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="amount" size={24} />
          <T color={C.inkSoft}>Amount</T>
          <T weight="bold" size={17} style={{ flex: 1, textAlign: 'right' }}>
            {amount || 'Not tracked'}
          </T>
        </View>
        {fill != null ? <JuiceBar fill={fill} /> : null}
      </Card>
    </Peeker>
  ) : null;

  const facts = (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 8 }}>
        {active ? <Fact icon="calendar" tint={tint} k="Eat by" v={item.days_left == null ? 'No date' : `${formatDate(addDays(t, item.days_left))} · ${describeDaysLeft(item.days_left, isGuessed(item))}`} bold wide={room < 300} /> : null}
        {item.expires_on ? <Fact icon="calendar" tint="rose" k="Best before" v={item.expires_guess ? `${formatDay(item.expires_on)} (our guess)` : formatDate(item.expires_on)} wide={room < 300} /> : null}
        <Fact icon={item.kind === 'prepped' ? 'prep' : 'cart'} tint="lavender" k={item.kind === 'prepped' ? 'Made' : 'Bought'} v={`${formatDate(item.bought_on)} (${describeAgo(item.bought_on, t)})`} wide={room < 300} />
        {item.kind === 'bought' ? <Fact icon="open" tint="mint" k="Opened" v={item.opened_on ? `${formatDate(item.opened_on)} (${describeAgo(item.opened_on, t)})` : 'Still sealed'} wide={room < 300} /> : null}
        {/* gone: how long it keeps and when to eat it no longer matter */}
        {active && item.open_life_days != null ? (
          <Fact icon="hourglass" tint="butter" k="Keeps for" v={`${item.open_life_days} day${item.open_life_days === 1 ? '' : 's'} ${item.kind === 'prepped' ? 'after making' : 'once opened'}`} wide={room < 300} />
        ) : null}
        <Fact
          icon="cats"
          tint="peach"
          face={item.last_used_coat && nameOf(item.last_used_name) === item.last_used_name ? item.last_used_coat : undefined}
          k="Last used"
          v={item.last_used_on ? `${cap(nameOf(item.last_used_name))}, ${describeAgo(item.last_used_on, t)}` : 'Never'}
          wide={room < 300}
        />
        {active ? null : <Fact icon="amount" tint="lavender" k="Amount" v="None left" wide={room < 300} />}
        {item.note ? <Fact icon="edit" tint="butter" k="Note" v={item.note} wide /> : null}
      </View>
    </Card>
  );

  /** The small jobs, all of a size: they read as one row of pictures. */
  const small: { icon: IconName; label: string; tint: Tint; quiet?: boolean; onPress: () => void }[] = [
    ...(item.kind === 'bought' && !item.opened_on
      ? [
          {
            icon: 'open' as const,
            label: 'Opened today',
            tint: 'lavender' as const,
            quiet: true,
            onPress: () => {
              shieldTaps(); // the others close up under the finger
              save({ type: 'opened' }, () => {
                fx.saved();
                toast(openedText(item), { icon: 'clock' });
              });
            },
          },
        ]
      : []),
    ...(homeless ? [] : [{ icon: 'move' as const, label: 'Move', tint: 'mint' as const, onPress: () => setMoving((m) => !m) }]),
    { icon: 'edit', label: 'Edit', tint: 'butter', onPress: () => (shieldTaps(350), router.push({ pathname: '/add', params: { id } })) },
    { icon: 'cart', label: 'Put on the list', tint: 'peach', quiet: true, onPress: putOnList },
    { icon: 'more', label: 'Add another', tint: 'lavender', onPress: buyAgain },
  ];
  const per = room >= 330 ? 5 : room < 250 ? 2 : small.length === 4 ? 4 : 3; // never one alone on a line

  const jobs = active ? (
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
            fx.tossing([item]);
            save({ type: 'discarded' }, () => {
              fx.discarded();
              goneToast(db, [id], who, `Thrown out: ${shortName(item.name)}. Bye!`, 'sad');
            });
          }}
        />
      ) : null}
      <UseFlow item={item} locs={locs} who={who} quiet={item.freshness === 'expired' || item.check || homeless} moving={use === 'move'} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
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
            fx.tossing([item]);
            save({ type: 'discarded' }, () => {
              fx.discarded();
              goneToast(db, [id], who, `Thrown out: ${shortName(item.name)}. Next time!`, 'sad');
            });
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {small.map(({ quiet, ...x }) => (
          <Job key={x.label} {...x} sfx={quiet ? 'none' : 'tap'} basis={`${Math.floor(100 / per) - 3}%`} />
        ))}
      </View>
      {homeless ? null : places}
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
  );

  const history = (
    <>
      <SectionTitle icon="history">History</SectionTitle>
      {events.map((e, k) => (
        <Appear key={e.id} index={k}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {e.member_coat && nameOf(e.member_name) === e.member_name ? <CatFace coat={e.member_coat} size={30} /> : <Icon name="paw" size={24} muted />}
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
    </>
  );

  // what it is and how much, then what to do with it, then the small print; side by side on a wide screen
  return (
    <WithTabBar>
      <Stack.Screen options={header} />
      <Page tint={tint} pair>
        {stage}
        <View style={two ? { flexDirection: 'row', alignItems: 'flex-start', gap: 20 } : { gap: 12 }}>
          <Enter index={1} style={two ? { flex: 1, gap: 12 } : { gap: 12 }}>
            {amountCard}
            {jobs}
          </Enter>
          <Enter index={2} style={two ? { flex: 1, gap: 12 } : { gap: 12, marginTop: 6 }}>
            {facts}
            {history}
          </Enter>
        </View>
      </Page>
    </WithTabBar>
  );
}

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

/** One thing to know about it: a picture in its own colour, what it is, and the answer under it. Two to a row, or alone if `wide`. */
function Fact({ k, v, bold, icon, tint, wide, face }: { k: string; v: string; bold?: boolean; icon: IconName; tint: Tint; wide?: boolean; /** a cat instead of the icon */ face?: string }) {
  useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexBasis: wide ? '100%' : '46%', flexGrow: 1 }}>
      <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: tintOf(tint)[0], alignItems: 'center', justifyContent: 'center' }}>{face ? <CatFace coat={face} size={32} /> : <Icon name={icon} size={26} />}</View>
      <View style={{ flex: 1 }}>
        <T size={13} color={C.inkSoft}>
          {k}
        </T>
        <T size={15} weight={bold ? 'bold' : 'medium'}>
          {v}
        </T>
      </View>
    </View>
  );
}

/** A small job: a picture on its colour, and its name under it. */
function Job({ icon, label, tint, sfx, basis, onPress }: { icon: IconName; label: string; tint: Tint; sfx: 'tap' | 'none'; basis: `${number}%`; onPress: () => void }) {
  useTheme();
  const [bg, edge] = tintOf(tint);
  return (
    <Squish onPress={onPress} sfx={sfx} edge={edge} style={{ flexBasis: basis, flexGrow: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 2, paddingVertical: 7, borderRadius: R.md, borderWidth: 2, borderColor: edge, backgroundColor: bg }}>
      <Icon name={icon} size={28} />
      <T size={12} weight="medium" style={{ textAlign: 'center', lineHeight: 15 }}>
        {label}
      </T>
    </Squish>
  );
}
