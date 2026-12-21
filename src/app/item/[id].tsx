import { useState } from 'react';
import { Mascot } from '@/ui/SpriteCat';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { act, getStock, listEvents, listLocations, type EventView, type Location, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { amountFill, amountLabel, type Level } from '@/domain/categories';
import { formatSize } from '@/domain/amounts';
import { addDays, describeAgo, describeDaysLeft, formatDate, moodFor, today } from '@/domain/expiry';
import { Appear, Button, Card, CatFace, Chip, ChipRow, FreshBadge, Icon, ItemIcon, Screen, SectionTitle, shieldTaps, T } from '@/ui/components';
import { UseFlow } from '@/ui/UseFlow';
import { fx } from '@/ui/feedback';
import { celebrate, toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { useMe } from '@/ui/useMe';
import type { IconName } from '@/ui/icons';
import { Peeker, useHouseholdCoats } from '@/ui/companions';
import { C } from '@/ui/theme';
/** An event's "used" detail: "half:60" or an old "half". */
const usedDetail = (d: string) => {
  const [l, p] = d.split(':');
  return amountLabel(l as Level, p ? Number(p) : null).toLowerCase();
};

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
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: item, loading } = useDbQuery((d) => getStock(d, id), [id], null as StockView | null);
  const { data: events } = useDbQuery((d) => listEvents(d, id), [id], [] as EventView[]);
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const [moving, setMoving] = useState(false);
  const who = me?.id ?? null;

  const coats = useHouseholdCoats();
  if (!item) return <Screen>{loading ? null : <T>This item ran away.</T>}</Screen>;

  const t = today();
  const active = item.status === 'active';
  const pathOf = (locId: string | null) => locs.find((l) => l.id === locId)?.path;

  return (
    <Screen>
      <Stack.Screen options={{ title: '' }} />
      <View style={{ height: 18 }} />
      <Peeker coat={coats[1]} right={30}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.peach, borderColor: C.heroLine }}>
        <Mascot mood={active ? (item.freshness === 'expired' ? 'neutral' : moodFor(item.freshness)) : item.status === 'finished' ? 'happy' : 'neutral'} height={88} />
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ItemIcon name={item.name} category={item.category} size={40} />
            <T weight="bold" size={21} style={{ flexShrink: 1 }}>
              {item.name}
            </T>
          </View>
          {active ? (
            <View style={{ alignSelf: 'flex-start' }}>
              <FreshBadge item={item} />
            </View>
          ) : (
            <T color={C.inkSoft}>{item.status === 'finished' ? 'Finished. Nicely done!' : 'Thrown out'}</T>
          )}
        </View>
      </Card>
      </Peeker>

      <Card style={{ gap: 10 }}>
        <Row icon="pin" k="Where" v={item.location_path ?? 'Somewhere…'} />
        <Row icon={item.kind === 'prepped' ? 'prep' : 'cart'} k={item.kind === 'prepped' ? 'Made' : 'Bought'} v={`${formatDate(item.bought_on)} (${describeAgo(item.bought_on, t)})`} />
        {item.expires_on ? <Row icon="calendar" k="Best before" v={formatDate(item.expires_on)} /> : null}
        {item.kind === 'bought' ? <Row icon="open" k="Opened" v={item.opened_on ? `${formatDate(item.opened_on)} (${describeAgo(item.opened_on, t)})` : 'Still sealed'} /> : null}
        {item.open_life_days != null ? (
          <Row icon="hourglass" k="Keeps for" v={`${item.open_life_days} day${item.open_life_days === 1 ? '' : 's'} ${item.kind === 'prepped' ? 'after making' : 'once opened'}`} />
        ) : null}
        <Row icon="calendar" k="Eat by" v={item.days_left == null ? 'No date' : `${formatDate(addDays(t, item.days_left))} · ${describeDaysLeft(item.days_left)}`} bold />
        <View style={{ gap: 4 }}>
          <Row
            icon="amount"
            k="Amount"
            v={[formatSize(item.size_qty, item.size_unit), item.level === 'na' ? '' : amountLabel(item.level, item.pct), item.count != null ? `${item.count} left` : ''].filter(Boolean).join(' · ') || 'Not tracked'}
          />
          {amountFill(item.level, item.pct) != null ? (
            <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden', marginLeft: 30 }}>
              <View style={{ width: `${(amountFill(item.level, item.pct) ?? 0) * 100}%`, height: 10, borderRadius: 5, backgroundColor: C.ok }} />
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="cats" size={24} />
            <T color={C.inkSoft}>Last used</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {item.last_used_coat ? <CatFace coat={item.last_used_coat} size={26} /> : null}
            <T weight="medium">{item.last_used_on ? `${item.last_used_name ?? 'someone'}, ${describeAgo(item.last_used_on, t)}` : 'Never'}</T>
          </View>
        </View>
        {item.note ? <Row icon="edit" k="Note" v={item.note} /> : null}
      </Card>

      {active ? (
        <>
          <SectionTitle icon="paw">Quick paws</SectionTitle>
          {/* gone off: tossing it is the likely job, so it leads */}
          {item.freshness === 'expired' ? (
            <Button
              icon="trash"
              label="It’s gone off: toss it"
              color={C.rose}
              textColor={C.ink}
              sfx="none"
              onPress={async () => {
                shieldTaps();
                await act(db, id, { type: 'discarded' }, who);
                fx.discarded();
                toast(`${item.name} is out. Bye!`, { mood: 'sad' });
              }}
            />
          ) : null}
          <UseFlow item={item} locs={locs} who={who} quiet={item.freshness === 'expired'} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {item.kind === 'bought' && !item.opened_on ? (
              <Button
                small
                icon="open"
                label="Opened today"
                variant="soft"
                sfx="none"
                onPress={async () => {
                  await act(db, id, { type: 'opened' }, who);
                  fx.saved();
                  toast('Opened. The countdown begins!', { icon: 'clock' });
                }}
              />
            ) : null}
            <Button small icon="move" label="Move" variant="ghost" onPress={() => setMoving((m) => !m)} />
            <Button small icon="edit" label="Edit" variant="ghost" onPress={() => router.push({ pathname: '/add', params: { id } })} />
          </View>
          {moving ? (
            <Appear>
              <ChipRow>
                {locs.map((l) => (
                  <Chip
                    key={l.id}
                    label={l.parent_id ? l.path : l.name}
                    icon={l.parent_id ? undefined : l.storage}
                    selected={l.id === item.location_id}
                    color={C.lavender}
                    onPress={async () => {
                      await act(db, id, { type: 'moved', locationId: l.id }, who);
                      fx.saved();
                      toast(`Moved to ${l.path}.`, { icon: 'move' });
                      setMoving(false);
                    }}
                  />
                ))}
              </ChipRow>
            </Appear>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Button
              style={{ flex: 1 }}
              icon="sparkle"
              label="All gone"
              color={C.mint}
              textColor={C.ink}
              sfx="none"
              onPress={async () => {
                shieldTaps(); // a burst of taps logs it once
                await act(db, id, { type: 'finished' }, who);
                fx.finished();
                celebrate();
                toast('All gone! Add more when you buy it.');
              }}
            />
            <Button
              style={{ flex: 1 }}
              icon="trash"
              label="Threw it out"
              color={C.rose}
              textColor={C.ink}
              sfx="none"
              onPress={async () => {
                shieldTaps();
                await act(db, id, { type: 'discarded' }, who);
                fx.discarded();
                toast('Oh no. Next time!', { mood: 'sad' });
              }}
            />
          </View>
          <Button small icon="cart" label="Bought another" variant="ghost" onPress={() => router.push({ pathname: '/add', params: { name: item.name } })} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            label="Oops, put it back"
            variant="ghost"
            sfx="none"
            onPress={async () => {
              await act(db, id, { type: 'restored' }, who);
              fx.saved();
              toast('Back in the stash!');
            }}
          />
          <Button label="Bought it again" icon="cart" onPress={() => router.push({ pathname: '/add', params: { name: item.name } })} />
        </View>
      )}

      <SectionTitle icon="history">History</SectionTitle>
      {events.map((e, k) => (
        <Appear key={e.id} index={k}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {e.member_coat ? <CatFace coat={e.member_coat} size={26} /> : <Icon name="paw" size={22} muted />}
            <T size={14} style={{ flex: 1 }}>
              <T size={14} weight="medium">
                {e.member_name ?? 'Someone'}
              </T>{' '}
              {e.action === 'put_back'
                ? `put it back in ${pathOf(e.detail) ?? 'its spot'}`
                : e.action === 'moved'
                  ? `moved it to ${pathOf(e.detail) ?? 'a new spot'}`
                  : ACTION_TEXT[e.action] ?? e.action}
              {e.action === 'used' && e.detail ? ` (now ${usedDetail(e.detail)})` : ''} · {describeAgo(today(new Date(e.at)), t)}
            </T>
          </View>
        </Appear>
      ))}
    </Screen>
  );
}

function Row({ k, v, bold, icon }: { k: string; v: string; bold?: boolean; icon: IconName }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={24} />
        <T color={C.inkSoft}>{k}</T>
      </View>
      <T weight={bold ? 'bold' : 'medium'} style={{ flexShrink: 1, textAlign: 'right' }}>
        {v}
      </T>
    </View>
  );
}
