import { useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { act, getStock, listEvents, listLocations, type EventView, type Location, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { categoryById, LEVELS } from '@/domain/categories';
import { addDays, describeAgo, describeDaysLeft, formatDate, moodFor, today } from '@/domain/expiry';
import { Button, Card, CatFace, Chip, ChipRow, FreshBadge, Screen, SectionTitle, T } from '@/ui/components';
import { useMe } from '@/ui/useMe';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { UseFlow } from '@/ui/UseFlow';
import { C } from '@/ui/theme';

const ACTION_TEXT: Record<string, string> = {
  added: 'added it',
  made: 'made it',
  edited: 'edited details',
  used: 'used some',
  opened: 'opened it',
  moved: 'moved it',
  finished: 'finished it 🎉',
  discarded: 'threw it out 😿',
  restored: 'put it back on the list',
};

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: item, loading } = useDbQuery((d) => getStock(d, id), [id], null as StockView | null);
  const { data: events } = useDbQuery((d) => listEvents(d, id), [id], [] as EventView[]);
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const [moving, setMoving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const who = me?.id ?? null;

  if (!item) return <Screen>{loading ? null : <T>This item ran away. 🐈</T>}</Screen>;

  const t = today();
  const cat = categoryById(item.category);
  const active = item.status === 'active';

  return (
    <Screen>
      <Stack.Screen options={{ title: '' }} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.peach, borderColor: C.ink }}>
        <AnimatedCat coat={me?.coat ?? 'ginger'} mood={active ? moodFor(item.freshness) : 'sleepy'} size={88} />
        <View style={{ flex: 1, gap: 4 }}>
          <T weight="bold" size={22}>
            {cat.emoji} {item.name}
          </T>
          {active ? <FreshBadge item={item} /> : <T color={C.inkSoft}>{item.status === 'finished' ? 'Finished' : 'Thrown out'}</T>}
        </View>
      </Card>

      <Card style={{ gap: 8 }}>
        <Row k="📍 Where" v={item.location_path ?? 'Somewhere…'} />
        <Row k={item.kind === 'prepped' ? '🍳 Made' : '🛒 Bought'} v={`${formatDate(item.bought_on)} (${describeAgo(item.bought_on, t)})`} />
        {item.expires_on ? <Row k="📅 Pack date" v={formatDate(item.expires_on)} /> : null}
        {item.kind === 'bought' ? <Row k="🥫 Opened" v={item.opened_on ? `${formatDate(item.opened_on)} (${describeAgo(item.opened_on, t)})` : 'Still sealed'} /> : null}
        {item.open_life_days != null ? (
          <Row k="⏳ Good for" v={`${item.open_life_days} days ${item.kind === 'prepped' ? 'after making' : 'once opened'}`} />
        ) : null}
        <Row k="🍽️ Eat by" v={item.days_left == null ? 'No date' : `${formatDate(addDays(t, item.days_left))} · ${describeDaysLeft(item.days_left)}`} bold />
        <Row k="📏 Amount" v={`${LEVELS.find((l) => l.id === item.level)?.label ?? item.level}${item.count != null ? ` · ${item.count} left` : ''}`} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T color={C.inkSoft}>🐾 Last used</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {item.last_used_coat ? <CatFace coat={item.last_used_coat} size={24} /> : null}
            <T weight="medium">{item.last_used_on ? `${item.last_used_name ?? 'someone'}, ${describeAgo(item.last_used_on, t)}` : 'Never'}</T>
          </View>
        </View>
        {item.note ? <Row k="📝 Note" v={item.note} /> : null}
      </Card>

      {active ? (
        <>
          <SectionTitle>Quick paws</SectionTitle>
          <UseFlow item={item} locs={locs} who={who} onDone={setToast} />
          {toast ? (
            <T weight="medium" color="#2E6B52">
              {toast}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {item.kind === 'bought' && !item.opened_on ? (
              <Button small label="🥫 Opened today" color={C.lavender} textColor={C.ink} onPress={() => act(db, id, { type: 'opened' }, who)} />
            ) : null}
            <Button small label="📦 Move" color="#fff" textColor={C.ink} onPress={() => setMoving((m) => !m)} />
            <Button small label="✏️ Edit" color="#fff" textColor={C.ink} onPress={() => router.push({ pathname: '/add', params: { id } })} />
          </View>
          {moving ? (
            <ChipRow>
              {locs.map((l) => (
                <Chip
                  key={l.id}
                  label={l.parent_id ? l.path : l.name}
                  selected={l.id === item.location_id}
                  color={C.lavender}
                  onPress={async () => {
                    await act(db, id, { type: 'moved', locationId: l.id }, who);
                    setMoving(false);
                  }}
                />
              ))}
            </ChipRow>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Button style={{ flex: 1 }} label="All gone 🎉" color={C.mint} textColor={C.ink} onPress={() => act(db, id, { type: 'finished' }, who)} />
            <Button style={{ flex: 1 }} label="Threw it out 😿" color={C.rose} textColor={C.ink} onPress={() => act(db, id, { type: 'discarded' }, who)} />
          </View>
          <Button
            small
            label="🛒 Bought another"
            color="#fff"
            textColor={C.ink}
            onPress={() => router.push({ pathname: '/add', params: { name: item.name } })}
          />
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Oops, put it back" color="#fff" textColor={C.ink} onPress={() => act(db, id, { type: 'restored' }, who)} />
          <Button label="Bought it again" onPress={() => router.push({ pathname: '/add', params: { name: item.name } })} />
        </View>
      )}

      <SectionTitle>History</SectionTitle>
      {events.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {e.member_coat ? <CatFace coat={e.member_coat} size={22} /> : <T>•</T>}
          <T size={14}>
            <T size={14} weight="medium">
              {e.member_name ?? 'Someone'}
            </T>{' '}
            {e.action === 'put_back'
              ? `put it back in ${locs.find((l) => l.id === e.detail)?.path ?? 'its spot'}`
              : e.action === 'moved'
                ? `moved it to ${locs.find((l) => l.id === e.detail)?.path ?? 'a new spot'}`
                : ACTION_TEXT[e.action] ?? e.action}
            {e.action === 'used' && e.detail ? ` (now ${LEVELS.find((l) => l.id === e.detail)?.label.toLowerCase()})` : ''} ·{' '}
            {describeAgo(today(new Date(e.at)), t)}
          </T>
        </View>
      ))}
    </Screen>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T color={C.inkSoft}>{k}</T>
      <T weight={bold ? 'bold' : 'medium'} style={{ flexShrink: 1, textAlign: 'right' }}>
        {v}
      </T>
    </View>
  );
}
