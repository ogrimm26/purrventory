import { useState } from 'react';
import { Mascot } from '@/ui/SpriteCat';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { searchStock, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { describeAgo, formatDate, today } from '@/domain/expiry';
import { isLow } from '@/domain/categories';
import { Appear, Button, Card, Chip, ChipRow, Field, ItemIcon, Screen, StockRowCard, T } from '@/ui/components';
import { Peeker, useHouseholdCoats } from '@/ui/companions';
import { openItemSheet } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

export default function Search() {
  useTheme();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [showGone, setShowGone] = useState(false);
  const { data: results } = useDbQuery((db) => searchStock(db, q, showGone), [q, showGone], [] as StockView[]);
  const active = results.filter((r) => r.status === 'active');
  const gone = results.filter((r) => r.status !== 'active');
  // what's actually usable: in the house and not gone off
  const usable = active.filter((r) => r.freshness !== 'expired');
  const spoilt = active.length - usable.length;
  const allLow = usable.length > 0 && usable.every((r) => isLow(r.level));
  const term = q.trim();
  const coats = useHouseholdCoats();

  return (
    <Screen>
      <View style={{ height: 14 }} />
      <Peeker coat={coats[1]} edge={26}>
        <Field
          label="Standing in the shop? Check here first."
          placeholder="e.g. paneer, jeera, oat milk…"
          value={q}
          onChangeText={setQ}
          autoFocus
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </Peeker>
      <ChipRow>
        <Chip label="Include finished & thrown out" icon="archive" selected={showGone} onPress={() => setShowGone((v) => !v)} />
      </ChipRow>

      {!term ? (
        <View style={{ alignItems: 'center', paddingTop: 20, gap: 6 }}>
          <Mascot mood="neutral" height={88} />
          <T color={C.inkSoft} style={{ textAlign: 'center', maxWidth: 280 }}>
            Type anything. I’ll sniff out every shelf, drawer and fridge door.
          </T>
        </View>
      ) : null}

      {term && active.length > 0 && usable.length === 0 ? (
        <Appear>
          <Card style={{ alignItems: 'center', gap: 8, backgroundColor: C.rose }}>
            <Mascot mood="shocked" height={64} noPet />
            <T weight="bold" size={17} style={{ textAlign: 'center' }}>
              {spoilt === 1 ? 'There’s one at home, but it’s gone off.' : `There are ${spoilt} at home, but they’ve all gone off.`} Buy fresh!
            </T>
            <Button small icon="cart" label={`Add fresh “${term}”`} onPress={() => router.push({ pathname: '/add', params: { name: term } })} />
          </Card>
        </Appear>
      ) : null}

      {term && active.length === 0 ? (
        <Appear>
          <Card style={{ alignItems: 'center', gap: 8, backgroundColor: C.mint }}>
            <Mascot mood="happy" height={64} />
            <T weight="bold" size={17} style={{ textAlign: 'center' }}>
              No “{term}” in the house. Safe to buy!
            </T>
            <Button small icon="cart" label={`Add “${term}”`} onPress={() => router.push({ pathname: '/add', params: { name: term } })} />
          </Card>
        </Appear>
      ) : null}

      {usable.length > 0 ? (
        <Appear>
          <Card style={{ backgroundColor: C.butter, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Mascot mood="smug" height={64} noPet />
            <T weight="bold" style={{ flex: 1 }}>
              {allLow
                ? `We have ${usable.length === 1 ? 'one' : usable.length}, but it’s running low. Buy more if you need it.`
                : `We already have ${usable.length === 1 ? 'one' : usable.length}! Maybe don’t buy more.`}
              {spoilt > 0 ? ` (${spoilt} more ${spoilt === 1 ? 'has' : 'have'} gone off.)` : ''}
            </T>
          </Card>
        </Appear>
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
              <Card onPress={() => router.push(`/item/${i.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: 0.85 }}>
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
    </Screen>
  );
}
