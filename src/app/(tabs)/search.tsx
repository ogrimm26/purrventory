import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { searchStock, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { describeAgo, formatDate, today } from '@/domain/expiry';
import { Button, Card, Chip, ChipRow, Field, Screen, StockRowCard, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { C } from '@/ui/theme';

export default function Search() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [showGone, setShowGone] = useState(false);
  const { data: results } = useDbQuery((db) => searchStock(db, q, showGone), [q, showGone], [] as StockView[]);
  const active = results.filter((r) => r.status === 'active');
  const gone = results.filter((r) => r.status !== 'active');
  const term = q.trim();

  return (
    <Screen>
      <Field
        label="Standing in the shop? Check here first."
        placeholder="e.g. paneer, jeera, oat milk…"
        value={q}
        onChangeText={setQ}
        autoFocus
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      <ChipRow>
        <Chip label="Include finished & thrown out" selected={showGone} onPress={() => setShowGone((v) => !v)} />
      </ChipRow>

      {term && active.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: 8, backgroundColor: C.mint }}>
          <AnimatedCat coat="grey" mood="happy" size={76} />
          <T weight="bold" size={17} style={{ textAlign: 'center' }}>
            No “{term}” in the house — safe to buy! 🛒
          </T>
          <Button small label={`Add “${term}”`} onPress={() => router.push({ pathname: '/add', params: { name: term } })} />
        </Card>
      ) : null}

      {active.length > 0 ? (
        <Card style={{ backgroundColor: C.butter, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <AnimatedCat coat="calico" mood="smug" size={54} />
          <T weight="bold" style={{ flex: 1 }}>
            We already have {active.length === 1 ? 'one' : active.length}! Maybe don’t buy more.
          </T>
        </Card>
      ) : null}
      {active.map((i) => (
        <StockRowCard key={i.id} item={i} />
      ))}

      {gone.length > 0 ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <T weight="bold" color={C.inkSoft}>
            In the past
          </T>
          {gone.map((i) => (
            <Card key={i.id} onPress={() => router.push(`/item/${i.id}`)}>
              <T weight="medium">{i.name}</T>
              <T size={13} color={C.inkSoft}>
                {i.status === 'finished' ? 'Finished' : 'Thrown out'} · bought {formatDate(i.bought_on)} · last used {describeAgo(i.last_used_on, today())}
              </T>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
