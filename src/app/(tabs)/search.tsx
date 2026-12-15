import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { searchStock, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { describeAgo, formatDate, today } from '@/domain/expiry';
import { Appear, Button, Card, Chip, ChipRow, Field, ItemIcon, Screen, StockRowCard, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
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
  const term = q.trim();
  const coats = useHouseholdCoats();

  return (
    <Screen>
      <View style={{ height: 14 }} />
      <Peeker coat={coats[1]}>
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
        <Chip label="Include finished & thrown out" icon="clock" selected={showGone} onPress={() => setShowGone((v) => !v)} />
      </ChipRow>

      {!term ? (
        <View style={{ alignItems: 'center', paddingTop: 20, gap: 6 }}>
          <AnimatedCat coat="grey" mood="neutral" size={110} />
          <T color={C.inkSoft} style={{ textAlign: 'center', maxWidth: 280 }}>
            Type anything. I’ll sniff out every shelf, drawer and fridge door.
          </T>
        </View>
      ) : null}

      {term && active.length === 0 ? (
        <Appear>
          <Card style={{ alignItems: 'center', gap: 8, backgroundColor: C.mint }}>
            <AnimatedCat coat="grey" mood="happy" size={92} />
            <T weight="bold" size={17} style={{ textAlign: 'center' }}>
              No “{term}” in the house. Safe to buy!
            </T>
            <Button small icon="cart" label={`Add “${term}”`} onPress={() => router.push({ pathname: '/add', params: { name: term } })} />
          </Card>
        </Appear>
      ) : null}

      {active.length > 0 ? (
        <Appear>
          <Card style={{ backgroundColor: C.butter, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <AnimatedCat coat="calico" mood="smug" size={60} />
            <T weight="bold" style={{ flex: 1 }}>
              We already have {active.length === 1 ? 'one' : active.length}! Maybe don’t buy more.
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
