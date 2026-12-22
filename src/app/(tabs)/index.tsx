import { useCallback, useEffect, useState } from 'react';
import { Mascot } from '@/ui/SpriteCat';
import { Animated, Easing, Platform, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { act, listActive, type StockView } from '@/db/repo';
import { addSampleFood, DEMO } from '@/db/demo';
import { useSQLiteContext } from 'expo-sqlite';
import { SwipeAway } from '@/ui/SwipeAway';
import { fx } from '@/ui/feedback';
import { useDbQuery } from '@/db/bus';
import { moodFor, worst } from '@/domain/expiry';
import { isLow, STORAGE_INFO, type Storage } from '@/domain/categories';
import type { Mood } from '@/cats/catSvg';
import { Button, Card, Chip, ChipRow, Empty, Screen, SectionTitle, StockRowCard, T } from '@/ui/components';
import { openItemSheet, toast } from '@/ui/overlay';
import type { IconName } from '@/ui/icons';
import { BatPaw, useHouseholdCoats } from '@/ui/companions';
import { useMe } from '@/ui/useMe';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

const NATIVE = Platform.OS !== 'web';

const LINES: Record<Mood, string> = {
  happy: 'All purr-fect. Nothing is about to go off.',
  smug: 'A few things need eating soon. I am watching.',
  shocked: 'Meow-ttention! Something expires today!',
  sad: 'Oh no, something has expired!',
  neutral: 'Add expiry dates so I can keep watch.',
  sleepy: 'The stash is empty. Tap the cat button to add something.',
  love: 'Prrrrrr…',
};

/** After the expiry notice has been seen once (per app opening): calm, and a hint instead of a fuss. */
const EXPIRED_CALM = 'Gone-off things are at the top. Swipe one left to toss it.';
/** Once this app opening has shown 'something has expired', the cat stops fussing about it. */
let expiredNoticeSeen = false;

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
  const { data: me } = useMe();
  const db = useSQLiteContext();
  const { data: all, loading } = useDbQuery(listActive, [], [] as StockView[]);
  const [petLine, setPetLine] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const items = filter === 'all' ? all : all.filter((i) => i.storage === filter);
  const urgent = items.filter((i) => i.freshness === 'expired' || i.freshness === 'today' || i.freshness === 'soon');
  const shown = new Set(urgent.map((i) => i.id));
  const opened = items.filter((i) => i.opened_on && !shown.has(i.id));
  opened.forEach((i) => shown.add(i.id));
  const low = items.filter((i) => isLow(i.level) && !shown.has(i.id));
  low.forEach((i) => shown.add(i.id));
  const rest = items.filter((i) => !shown.has(i.id));

  const dated = all.filter((i) => i.freshness !== 'unknown');
  const rawMood: Mood = all.length === 0 ? 'sleepy' : dated.length === 0 ? 'neutral' : moodFor(worst(dated.map((i) => i.freshness)));
  // something gone off: the cat stays neutral; it says so once per app opening, then just points the way
  const [noticeSeen, setNoticeSeen] = useState(expiredNoticeSeen);
  const expired = rawMood === 'sad';
  const mood: Mood = expired ? 'neutral' : rawMood;
  // name the food: "Paneer expires today", not "something"
  const named = (f: string) => {
    const l = dated.filter((i) => i.freshness === f).map((i) => i.name);
    return l.length === 0 ? null : l.length === 1 ? l[0] : `${l[0]} and ${l.length - 1} more`;
  };
  const plural = (f: string) => dated.filter((i) => i.freshness === f).length > 1;
  const todayLine = named('today') && `Meow-ttention! ${named('today')} ${plural('today') ? 'expire' : 'expires'} today!`;
  const soonLine = named('soon') && `${named('soon')} ${plural('soon') ? 'need' : 'needs'} eating soon. I am watching.`;
  // once the gone-off notice has been read, the card goes on to the next most urgent thing
  const line = expired
    ? noticeSeen
      ? todayLine || soonLine || EXPIRED_CALM
      : `Oh no, ${named('expired')} ${plural('expired') ? 'have' : 'has'} gone off!`
    : mood === 'shocked'
      ? todayLine || LINES.shocked
      : mood === 'smug'
        ? soonLine || LINES.smug
        : LINES[mood];
  useEffect(() => {
    if (!expired || noticeSeen) return;
    const t = setTimeout(() => {
      expiredNoticeSeen = true;
      setNoticeSeen(true);
    }, 6000); // long enough to read; leaving the screen sooner also counts as read (below)
    return () => clearTimeout(t);
  }, [expired, noticeSeen]);
  useFocusEffect(
    useCallback(() => {
      return () => {
        if (expired) expiredNoticeSeen = true;
      };
    }, [expired]),
  );
  const coat = me?.coat ?? 'ginger';
  const coats = useHouseholdCoats();
  const firstId = (urgent[0] ?? opened[0] ?? low[0] ?? rest[0])?.id;

  const storages = (Object.keys(STORAGE_INFO) as Storage[]).filter((s) => all.some((i) => i.storage === s));
  /** Throw out (with undo). */
  const throwOut = async (list: StockView[]) => {
    for (const i of list) await act(db, i.id, { type: 'discarded' }, me?.id ?? null);
    toast(list.length === 1 ? `${list[0].name} is out. Bye!` : `${list.length} gone-off things are out.`, {
      mood: 'sad',
      action: {
        label: 'Undo',
        onPress: async () => {
          for (const i of list) await act(db, i.id, { type: 'restored' }, me?.id ?? null);
          fx.saved();
        },
      },
    });
  };
  const spoilt = all.filter((i) => i.freshness === 'expired').length; // the tile counts the whole stash, like its neighbours
  const goneOff = items.filter((i) => i.freshness === 'expired');

  let n = 0; // stagger index across sections
  const section = (title: string, list: StockView[], icon: IconName | null, catMood?: Mood) =>
    list.length ? (
      <View style={{ gap: 10 }}>
        <SectionTitle icon={icon ?? undefined} coat={icon ? undefined : coat} mood={catMood}>
          {title}
        </SectionTitle>
        {list.map((i) => {
          const row = <StockRowCard item={i} index={n++} onLongPress={openItemSheet} />;
          const body = i.id === firstId ? <BatPaw coat={coats[1]}>{row}</BatPaw> : row;
          // gone-off things can be swiped away
          return i.freshness === 'expired' ? (
            <SwipeAway key={i.id} label={`Toss ${i.name.length > 14 ? i.name.slice(0, 13) + '…' : i.name}`} onSwipe={() => throwOut([i])}>
              {body}
            </SwipeAway>
          ) : (
            <View key={i.id}>{body}</View>
          );
        })}
      </View>
    ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Screen>
        <Card
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: C.peach,
            borderColor: C.heroLine,
          }}
        >
          <Mascot
            leaps
            mood={mood}
            height={88}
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
              {line}
            </T>
            {/* a pet gets a reply under the status line, never instead of it */}
            <T size={13} color={C.inkSoft} numberOfLines={1} style={{ opacity: petLine ? 1 : 0 }}>
              {petLine ?? ' '}
            </T>
          </View>
        </Card>

        {/* no napping cat on the tiles: it didn't fit, and its drop behind the tile read as falling off (owner, 22 Dec) */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat n={all.length} label="in the stash" color={C.lavender} />
          <Stat
            n={all.filter((i) => ['soon', 'today'].includes(i.freshness)).length}
            label={spoilt ? `eat soon\n${spoilt} gone off` : 'eat soon'}
            color={C.butter}
          />
          <Stat n={all.filter((i) => i.opened_on).length} label="opened" color={C.mint} />
        </View>

        {storages.length > 1 ? (
          <ChipRow scroll>
            <Chip label="Everywhere" icon="everywhere" selected={filter === 'all'} onPress={() => setFilter('all')} />
            {storages.map((s) => (
              <Chip key={s} label={STORAGE_INFO[s].label} icon={s} selected={filter === s} onPress={() => setFilter(s)} color={C.lavender} />
            ))}
          </ChipRow>
        ) : null}

        {!loading && all.length === 0 ? (
          <Empty box title="Nothing here yet" subtitle="Purr-fectly organised… because there's nothing to organise. Start with what's in the fridge." coat={coat} />
        ) : null}
        {DEMO && !loading && all.length === 0 ? (
          <View style={{ alignItems: 'center' }}>
            <Button
              label="Fill with sample food (demo)"
              icon="more"
              variant="soft"
              onPress={async () => {
                const n = await addSampleFood(db, me?.id ?? null);
                toast(`Added ${n} sample items. Some have gone off on purpose.`, { mood: 'happy' });
              }}
            />
          </View>
        ) : null}

        {section('Eat me first', urgent, null, 'shocked')}
        {goneOff.length ? (
          <View style={{ alignItems: 'center', gap: 6, marginTop: -4 }}>
            {goneOff.length > 1 ? <Button label={`Throw out all ${goneOff.length} gone-off`} icon="trash" onPress={() => throwOut(goneOff)} small /> : null}
          </View>
        ) : null}
        {section('Opened', opened, 'open')}
        {section('Running low', low, 'cart')}
        {section(urgent.length + opened.length + low.length ? 'Everything else' : 'In the stash', rest, 'shelf')}

        {all.length > 0 ? (
          <T size={13} color={C.inkSoft} style={{ textAlign: 'center', marginTop: 6 }}>
            Tip: press and hold an item for quick paws.
          </T>
        ) : null}
      </Screen>
    </View>
  );
}

function Stat({ n, label, color }: { n: number; label: string; color: string }) {
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => {
    v.setValue(0.4);
    Animated.timing(v, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start();
  }, [n, v]);
  return (
    <View
      style={{
        flex: 1,
        borderRadius: 16,
        paddingVertical: 10,
        alignItems: 'center',
        borderWidth: 2,
        borderColor: C.line,
        backgroundColor: color,
      }}
    >
      <Animated.View style={{ opacity: v }}>
        <T weight="bold" size={22}>
          {n}
        </T>
      </Animated.View>
      <T size={13} color={C.inkSoft} style={{ textAlign: 'center', paddingHorizontal: 6 }}>
        {label}
      </T>
    </View>
  );
}
