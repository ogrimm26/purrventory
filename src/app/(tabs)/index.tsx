import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { listActive, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { moodFor, worst } from '@/domain/expiry';
import type { Mood } from '@/cats/catSvg';
import { Card, CatFace, Empty, Screen, SectionTitle, StockRowCard, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { useMe } from '@/ui/useMe';
import { C } from '@/ui/theme';

const LINES: Record<Mood, string> = {
  happy: 'All purr-fect. Nothing is about to go off.',
  smug: 'A few things need eating soon. I am watching.',
  shocked: 'Meow-ttention! Something expires today!',
  sad: 'Something has gone off. I am disappointed.',
  neutral: 'Add expiry dates so I can keep watch.',
  sleepy: 'The stash is empty. Tap + to add your first item.',
  love: 'Prrrrrr… 💕',
};

const PET_LINES = [
  'Prrrrrr… 💕',
  'More chin scratches, please.',
  'I would also accept paneer as payment.',
  'Mrrp! I guard the fridge with my life.',
  'You may pet me 3 more times.',
  'I checked the fridge. Twice. For science.',
];

export default function Home() {
  const [petLine, setPetLine] = useState<string | null>(null);
  const router = useRouter();
  const { data: me } = useMe();
  const { data: items, loading } = useDbQuery(listActive, [], [] as StockView[]);

  const urgent = items.filter((i) => i.freshness === 'expired' || i.freshness === 'today' || i.freshness === 'soon');
  const urgentIds = new Set(urgent.map((i) => i.id));
  const opened = items.filter((i) => i.opened_on && !urgentIds.has(i.id));
  const low = items.filter((i) => (i.level === 'low' || i.level === 'out') && !urgentIds.has(i.id));
  const dated = items.filter((i) => i.freshness !== 'unknown');
  const mood: Mood = items.length === 0 ? 'sleepy' : dated.length === 0 ? 'neutral' : moodFor(worst(dated.map((i) => i.freshness)));

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Card style={styles.hero}>
          <AnimatedCat
            coat={me?.coat ?? 'ginger'}
            mood={mood}
            size={108}
            onPet={() => {
              setPetLine(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]);
              setTimeout(() => setPetLine(null), 2200);
            }}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="bold" size={20}>
              {me ? `Hi ${me.name}!` : 'Hello!'}
            </T>
            <T size={15} color={C.inkSoft}>
              {petLine ?? LINES[mood]}
            </T>
          </View>
        </Card>

        <View style={styles.stats}>
          <Stat n={items.length} label="items" color={C.lavender} />
          <Stat n={urgent.length} label="use soon" color={C.butter} />
          <Stat n={items.filter((i) => i.opened_on).length} label="opened" color={C.mint} />
        </View>

        {!loading && items.length === 0 ? (
          <Empty title="Nothing here yet" subtitle="Purr-fectly organised… because there's nothing to organise. Add what's in the fridge first." />
        ) : null}

        {urgent.length > 0 ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
              <CatFace coat={me?.coat ?? 'ginger'} mood="shocked" size={30} />
              <T weight="bold" size={19}>
                Eat me first
              </T>
            </View>
            {urgent.map((i) => (
              <StockRowCard key={i.id} item={i} />
            ))}
          </>
        ) : null}
        {opened.length > 0 ? (
          <>
            <SectionTitle>🥫 Opened</SectionTitle>
            {opened.map((i) => (
              <StockRowCard key={i.id} item={i} />
            ))}
          </>
        ) : null}
        {low.length > 0 ? (
          <>
            <SectionTitle>🛒 Running low</SectionTitle>
            {low.map((i) => (
              <StockRowCard key={i.id} item={i} />
            ))}
          </>
        ) : null}
        {items.length > 0 && urgent.length + opened.length + low.length === 0 ? (
          <T color={C.inkSoft} style={{ textAlign: 'center', marginTop: 12 }}>
            Nothing urgent. Browse everything under 📦 Places.
          </T>
        ) : null}
      </Screen>
      <Pressable accessibilityLabel="Add item" onPress={() => router.push('/add')} style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.94 }] }]}>
        <T size={34} weight="bold" color="#fff" style={{ marginTop: -3 }}>
          +
        </T>
      </Pressable>
    </View>
  );
}

function Stat({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <View style={[styles.stat, { backgroundColor: color }]}>
      <T weight="bold" size={22}>
        {n}
      </T>
      <T size={13} color={C.inkSoft}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.peach, borderColor: C.ink },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: 16, paddingVertical: 10, alignItems: 'center', borderWidth: 2, borderColor: C.line },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.peachDeep,
    borderWidth: 3,
    borderColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
