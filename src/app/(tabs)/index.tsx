import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SvgXml } from 'react-native-svg';
import { listActive, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { moodFor, worst } from '@/domain/expiry';
import { STORAGE_INFO, type Storage } from '@/domain/categories';
import type { Mood } from '@/cats/catSvg';
import { Card, Chip, ChipRow, Empty, Screen, SectionTitle, Squish, StockRowCard, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { openItemSheet } from '@/ui/overlay';
import { fabSvg, type IconName } from '@/ui/icons';
import { useMe } from '@/ui/useMe';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

const NATIVE = Platform.OS !== 'web';

const LINES: Record<Mood, string> = {
  happy: 'All purr-fect. Nothing is about to go off.',
  smug: 'A few things need eating soon. I am watching.',
  shocked: 'Meow-ttention! Something expires today!',
  sad: 'Something has gone off. I am disappointed.',
  neutral: 'Add expiry dates so I can keep watch.',
  sleepy: 'The stash is empty. Tap the cat button to add something.',
  love: 'Prrrrrr… 💕',
};

const PET_LINES = [
  'Prrrrrr…',
  'More chin scratches, please.',
  'I would also accept paneer as payment.',
  'Mrrp! I guard the fridge with my life.',
  'You may pet me three more times.',
  'I checked the fridge. Twice. For science.',
  'Is it dinner time? It feels like dinner time.',
  'I knocked nothing off the shelf today. You are welcome.',
];

type Filter = 'all' | Storage;

export default function Home() {
  useTheme();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: all, loading } = useDbQuery(listActive, [], [] as StockView[]);
  const [petLine, setPetLine] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const items = filter === 'all' ? all : all.filter((i) => i.storage === filter);
  const urgent = items.filter((i) => i.freshness === 'expired' || i.freshness === 'today' || i.freshness === 'soon');
  const shown = new Set(urgent.map((i) => i.id));
  const opened = items.filter((i) => i.opened_on && !shown.has(i.id));
  opened.forEach((i) => shown.add(i.id));
  const low = items.filter((i) => (i.level === 'low' || i.level === 'out') && !shown.has(i.id));
  low.forEach((i) => shown.add(i.id));
  const rest = items.filter((i) => !shown.has(i.id));

  const dated = all.filter((i) => i.freshness !== 'unknown');
  const mood: Mood = all.length === 0 ? 'sleepy' : dated.length === 0 ? 'neutral' : moodFor(worst(dated.map((i) => i.freshness)));
  const coat = me?.coat ?? 'ginger';

  const storages = (Object.keys(STORAGE_INFO) as Storage[]).filter((s) => all.some((i) => i.storage === s));
  let n = 0; // stagger index across sections
  const section = (title: string, list: StockView[], icon: IconName | null, catMood?: Mood) =>
    list.length ? (
      <View style={{ gap: 10 }}>
        <SectionTitle icon={icon ?? undefined} coat={icon ? undefined : coat} mood={catMood}>
          {title}
        </SectionTitle>
        {list.map((i) => (
          <StockRowCard key={i.id} item={i} index={n++} onLongPress={openItemSheet} />
        ))}
      </View>
    ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Screen>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.peach, borderColor: C.ink }}>
          <AnimatedCat
            coat={coat}
            mood={mood}
            size={112}
            onPet={() => {
              setPetLine(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]);
              setTimeout(() => setPetLine(null), 2400);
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

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat n={all.length} label="in the stash" color={C.lavender} />
          <Stat n={all.filter((i) => ['soon', 'today', 'expired'].includes(i.freshness)).length} label="eat soon" color={C.butter} />
          <Stat n={all.filter((i) => i.opened_on).length} label="opened" color={C.mint} />
        </View>

        {storages.length > 1 ? (
          <ChipRow scroll>
            <Chip label="Everywhere" icon="paw" selected={filter === 'all'} onPress={() => setFilter('all')} />
            {storages.map((s) => (
              <Chip key={s} label={STORAGE_INFO[s].label} icon={s} selected={filter === s} onPress={() => setFilter(s)} color={C.lavender} />
            ))}
          </ChipRow>
        ) : null}

        {!loading && all.length === 0 ? (
          <Empty title="Nothing here yet" subtitle="Purr-fectly organised… because there's nothing to organise. Start with what's in the fridge." coat={coat} />
        ) : null}

        {section('Eat me first', urgent, null, 'shocked')}
        {section('Opened', opened, 'open')}
        {section('Running low', low, 'cart')}
        {section(urgent.length + opened.length + low.length ? 'Everything else' : 'In the stash', rest, 'shelf')}

        {all.length > 0 ? (
          <T size={13} color={C.inkSoft} style={{ textAlign: 'center', marginTop: 6 }}>
            Tip: press and hold an item for quick paws.
          </T>
        ) : null}
      </Screen>
      <Fab onPress={() => router.push('/add')} />
    </View>
  );
}

function Stat({ n, label, color }: { n: number; label: string; color: string }) {
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => {
    v.setValue(1.35);
    Animated.spring(v, { toValue: 1, friction: 4, useNativeDriver: NATIVE }).start();
  }, [n, v]);
  return (
    <View style={{ flex: 1, borderRadius: 16, paddingVertical: 10, alignItems: 'center', borderWidth: 2, borderColor: C.line, backgroundColor: color }}>
      <Animated.View style={{ transform: [{ scale: v }] }}>
        <T weight="bold" size={22}>
          {n}
        </T>
      </Animated.View>
      <T size={13} color={C.inkSoft}>
        {label}
      </T>
    </View>
  );
}

/** Cat-head add button: pops in, then gives a little wiggle every so often. */
function Fab({ onPress }: { onPress: () => void }) {
  useTheme();
  const [v] = useState(() => new Animated.Value(0));
  const [w] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 4, tension: 80, useNativeDriver: NATIVE }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(5200),
        Animated.timing(w, { toValue: 1, duration: 90, easing: Easing.linear, useNativeDriver: NATIVE }),
        Animated.timing(w, { toValue: -1, duration: 140, easing: Easing.linear, useNativeDriver: NATIVE }),
        Animated.timing(w, { toValue: 0.6, duration: 120, easing: Easing.linear, useNativeDriver: NATIVE }),
        Animated.timing(w, { toValue: 0, duration: 110, easing: Easing.linear, useNativeDriver: NATIVE }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, w]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        right: 18,
        bottom: 20,
        transform: [{ scale: v }, { rotate: w.interpolate({ inputRange: [-1, 1], outputRange: ['-10deg', '10deg'] }) }],
      }}
    >
      <Squish onPress={onPress} sfx="open" accessibilityLabel="Add item" scaleTo={0.85}>
        <SvgXml xml={fabSvg(C.peachDeep, C.catLine)} width={78} height={78} />
      </Squish>
    </Animated.View>
  );
}
