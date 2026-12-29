import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Mascot } from '@/ui/SpriteCat';
import { Animated, Platform, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { actAll, byUrgency, getSetting, listActive, setSetting, type StockView } from '@/db/repo';
import { addSampleFood, DEMO } from '@/db/demo';
import { useSQLiteContext } from 'expo-sqlite';
import { SwipeAway } from '@/ui/SwipeAway';
import { useDbQuery } from '@/db/bus';
import { manyOf, moodFor, today, worst } from '@/domain/expiry';
import { isLow, STORAGE_INFO, type Storage } from '@/domain/categories';
import type { Mood } from '@/cats/catSvg';
import { Button, Card, Chip, ChipRow, Empty, Icon, Screen, SectionTitle, shieldTaps, StockRowCard, T } from '@/ui/components';
import { fx } from '@/ui/feedback';
import { goneToast, notSaved, openItemSheet, shortName, toast } from '@/ui/overlay';
import { Landed } from '@/ui/Landed';
import { Cell, LayoutAnimationConfig } from '@/ui/Reflow';
import { D, EASE, SPRING, useReducedMotion } from '@/ui/motion';
import type { IconName } from '@/ui/icons';
import { HeroScene } from '@/ui/HeroScene';
import { BatPaw, useHouseholdCoats } from '@/ui/companions';
import { useMe } from '@/ui/useMe';
import { useTheme } from '@/ui/settings';
import { SameCatCard } from '@/ui/WhoIsThis';
import { C, freshStyle, placeTint, sticker } from '@/ui/theme';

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
const EXPIRED_CALM = 'Gone-off things are at the top. Swipe one left to throw it out.';
/** Once this app opening has shown 'something has expired', the cat stops fussing about it. */
let expiredNoticeSeen = false;
/** The cat stretches awake on the day's first look at a stash with food in it. */
let greetingChecked = false;

/** Short, for the narrow space beside the cat: at most 24 letters each (tests/catlines.test.ts checks). */
const PET_LINES = [
  'Prrrrrr…',
  'Chin scratches, please.',
  'Payable in paneer.',
  'I guard this fridge.',
  'You get three more pets.',
  'Fridge checked. Twice.',
  'Is it dinner time yet?',
  'I broke nothing. Yet.',
];
/** Holds the reply's room open while the cat says nothing: a line where it fits, more on a small phone with big text. */
const LONGEST_PET_LINE = PET_LINES.reduce((a, b) => (b.length > a.length ? b : a));

type Filter = 'all' | Storage;
/** A row swiped away: kept on the list while it slides off, however fast the save is. `lap`: which copy of the row. */
type Slide = { item: StockView; lap: number; gone: boolean };

export default function Home() {
  useTheme();
  const { data: me } = useMe();
  const db = useSQLiteContext();
  const { data: all, loading } = useDbQuery(listActive, [], [] as StockView[]);
  const [petLine, setPetLine] = useState<string | null>(null);
  const petTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(petTimer.current), []);
  const [picked, setFilter] = useState<Filter>('all');
  const storages = (Object.keys(STORAGE_INFO) as Storage[]).filter((s) => all.some((i) => i.storage === s));
  const filter = picked !== 'all' && storages.includes(picked) ? picked : 'all';
  if (!loading && picked !== filter) setFilter('all'); // its last item gone: back to everything, and it stays there
  const here = (list: StockView[]) => (filter === 'all' ? list : list.filter((i) => i.storage === filter));

  const [slides, setSlides] = useState<Slide[]>([]);
  const [laps, setLaps] = useState<Record<string, number>>({}); // an undone row comes back as a new copy, in its place
  const have = new Set(all.map((i) => i.id));
  if (slides.some((s) => s.gone && !have.has(s.item.id))) setSlides(slides.filter((s) => !s.gone || have.has(s.item.id)));
  const slidOff = new Set(slides.filter((s) => s.gone).map((s) => s.item.id));
  const sliding = slides.filter((s) => !s.gone && !have.has(s.item.id)).map((s) => s.item);
  const rows = sliding.length || slidOff.size ? [...all.filter((i) => !slidOff.has(i.id)), ...sliding].sort(byUrgency) : all;

  const [settled, setSettled] = useState(false); // rows only make an entrance on the first load
  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => setSettled(true), 400);
    return () => clearTimeout(t);
  }, [loading]);

  const [cue, setCue] = useState<{ id: number; kind: 'perk' | 'wake' }>({ id: 0, kind: 'perk' });
  const [arrived, setArrived] = useState<{ id: number; ids: string[] }>({ id: 0, ids: [] });
  const seen = useRef<Set<string> | null>(null);
  // what's new since you last looked at this screen: the cat perks up and the new row flashes
  useFocusEffect(
    useCallback(() => {
      if (loading) return;
      const before = seen.current;
      seen.current = new Set(all.map((i) => i.id));
      const fresh = before ? all.filter((i) => !before.has(i.id)).map((i) => i.id) : [];
      if (!fresh.length) return;
      setCue((c) => ({ id: c.id + 1, kind: 'perk' }));
      if (fresh.length <= 12) setArrived((a) => ({ id: a.id + 1, ids: fresh }));
    }, [all, loading]),
  );
  // the flash is for now, not for whenever a filter brings the row back
  useEffect(() => {
    if (!arrived.ids.length) return;
    const t = setTimeout(() => setArrived((a) => ({ ...a, ids: [] })), 700);
    return () => clearTimeout(t);
  }, [arrived]);
  // On the web a cell remembers where it was at its last render, to fade out from there; a render while this screen was
  // hidden left it with nothing, so render once more when the screen is back and still.
  const [, setVisit] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      const t = setTimeout(() => setVisit((v) => v + 1), D.screen + 80);
      return () => clearTimeout(t);
    }, []),
  );
  useEffect(() => {
    if (loading || greetingChecked) return;
    greetingChecked = true;
    if (!all.length) return;
    getSetting(db, 'greeted')
      .then((day) => {
        if (day === today()) return;
        setCue((c) => ({ id: c.id + 1, kind: 'wake' }));
        return setSetting(db, 'greeted', today());
      })
      .catch(() => {});
  }, [db, loading, all.length]);

  const items = here(rows);
  const spoiltRows = items.filter((i) => i.freshness === 'expired');
  // what is only due by our guess comes after what surely is
  const urgent = [...items.filter((i) => ['today', 'soon'].includes(i.freshness) && !i.check), ...items.filter((i) => i.check)];
  const shown = new Set([...spoiltRows, ...urgent].map((i) => i.id));
  // before the opened ones: food runs low because it is open, and low is the news (each row says both)
  const low = items.filter((i) => isLow(i.level) && !shown.has(i.id));
  low.forEach((i) => shown.add(i.id));
  const opened = items.filter((i) => i.opened_on && !shown.has(i.id));
  opened.forEach((i) => shown.add(i.id));
  const rest = items.filter((i) => !shown.has(i.id));

  const dated = all.filter((i) => i.freshness !== 'unknown');
  const rawMood: Mood = all.length === 0 ? 'sleepy' : dated.length === 0 ? 'neutral' : moodFor(worst(dated.map((i) => i.freshness)));
  // something gone off: the cat stays neutral; it says so once per app opening, then just points the way
  const [noticeSeen, setNoticeSeen] = useState(expiredNoticeSeen);
  const expired = rawMood === 'sad';
  const mood: Mood = expired ? 'neutral' : rawMood;
  // name the food: "Paneer expires today", not "something"
  const due = (f: string) => dated.filter((i) => (i.check ? 'check' : i.freshness) === f);
  const named = (f: string) => {
    const l = due(f).map((i) => i.name);
    return l.length === 0 ? null : l.length === 1 ? l[0] : `${l[0]} and ${l.length - 1} more`;
  };
  const plural = (f: string) => due(f).length > 1 || manyOf(due(f)[0]?.name ?? '');
  const todayLine = named('today') && `Meow-ttention! ${named('today')} ${plural('today') ? 'expire' : 'expires'} today!`;
  const soonLine = named('soon') && `${named('soon')} ${plural('soon') ? 'need' : 'needs'} eating soon. I am watching.`;
  const checkLine = named('check') && `${named('check')} could do with a sniff. Still good?`;
  // once the gone-off notice has been read, the card goes on to the next most urgent thing
  const line = loading
    ? ' ' // not "The stash is empty" before anyone has looked
    : expired
    ? noticeSeen
      ? todayLine || soonLine || checkLine || EXPIRED_CALM
      : `Oh no, ${named('expired')} ${plural('expired') ? 'have' : 'has'} gone off!`
    : mood === 'shocked'
      ? todayLine || LINES.shocked
      : mood === 'smug'
        ? soonLine || checkLine || LINES.smug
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
  const firstId = (spoiltRows[0] ?? urgent[0] ?? opened[0] ?? low[0] ?? rest[0])?.id;

  /** Throw out (with undo). */
  const throwOut = async (list: StockView[]) => {
    const ids = list.map((i) => i.id);
    try {
      await actAll(db, ids, { type: 'discarded' }, me?.id ?? null);
    } catch (e) {
      putBack(ids);
      return notSaved(e);
    }
    goneToast(db, ids, me?.id ?? null, list.length === 1 ? `Thrown out: ${shortName(list[0].name)}. Bye!` : `${list.length} gone-off things are out.`, 'sad', () => putBack(ids));
  };
  /** Forget that rows were swiped away, so they show again (as new copies: the old ones are off to the side). */
  const putBack = (ids: string[]) => {
    setSlides((list) => list.filter((s) => !ids.includes(s.item.id)));
    setLaps((l) => ({ ...l, ...Object.fromEntries(ids.map((id) => [id, (l[id] ?? 0) + 1])) }));
  };
  const spoilt = all.filter((i) => i.freshness === 'expired').length; // the tile counts the whole stash, like its neighbours
  const [twoLines, setTwoLines] = useState(false); // once a tile has needed a second line, it keeps its room: the list mustn't jump
  if (spoilt > 0 && !twoLines) setTwoLines(true);
  const soon = all.filter((i) => ['soon', 'today'].includes(i.freshness)).length;
  const goneOff = here(all).filter((i) => i.freshness === 'expired');
  const dueToday = all.some((i) => i.freshness === 'today');

  // One flat list of cells, headings and rows alike, each with a key that stays the same: a row that moves to another
  // section glides there instead of being rebuilt.
  const cells: ReactNode[] = [];
  let n = 0; // stagger index across sections
  const section = (id: string, title: string, list: StockView[], icon: IconName | null, mark: string, catMood?: Mood) => {
    if (!list.length) return;
    cells.push(
      <Cell key={`section:${id}`} fades>
        <SectionTitle icon={icon ?? undefined} coat={icon ? undefined : coat} mood={catMood} mark={mark}>
          {title}
        </SectionTitle>
      </Cell>,
    );
    for (const i of list) {
      const lap = laps[i.id] ?? 0;
      const card = <StockRowCard item={i} index={n++} enter={!settled} flash={arrived.ids.includes(i.id) ? arrived.id : 0} onLongPress={openItemSheet} />;
      // gone-off things can be swiped away
      const row =
        i.freshness === 'expired' ? (
          <SwipeAway
            key={lap}
            food={i}
            label={`Throw out ${i.name.length > 14 ? i.name.slice(0, 13) + '…' : i.name}`}
            onSwipe={() => {
              setSlides((list) => [...list, { item: i, lap, gone: false }]);
              throwOut([i]);
            }}
            onGone={() => setSlides((list) => list.map((s) => (s.item.id === i.id && s.lap === lap ? { ...s, gone: true } : s)))}
          >
            {card}
          </SwipeAway>
        ) : (
          card
        );
      cells.push(
        <Cell key={i.id} fades>
          {/* every row has the wrapper: one that becomes the first must not be rebuilt under the finger */}
          <BatPaw coat={i.id === firstId ? coats[1] : undefined}>{row}</BatPaw>
        </Cell>,
      );
    }
  };
  section('gone-off', 'Gone off', spoiltRows, null, C.rose, 'sad');
  if (goneOff.length > 1)
    cells.push(
      <Cell key="throw-all" fades>
        <View style={{ alignItems: 'center' }}>
          <Button label={`Throw out all ${goneOff.length}`} icon="trash" sfx="none" onPress={() => (shieldTaps(), fx.tossing(goneOff), fx.discarded(), throwOut(goneOff))} small />
        </View>
      </Cell>,
    );
  section('urgent', 'Eat me first', urgent, null, freshStyle('today').bg, 'shocked');
  section('opened', urgent.some((i) => i.opened_on) ? 'Also opened' : 'Opened', opened, 'open', C.mint);
  section('low', 'Running low', low, 'cart', C.sky);
  section('rest', spoiltRows.length + urgent.length + opened.length + low.length ? 'Everything else' : 'In the stash', rest, 'shelf', C.lavender);
  if (rows.length)
    cells.push(
      // not a Cell: gliding, it would cross the rows
      <Tip key="tip" rows={items.length} />,
    );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Screen room="home">
        <Card
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end', // the cat sits on the sill, however many lines the words take
            gap: 12,
            paddingTop: 12,
            paddingBottom: 13,
            minHeight: 138,
            backgroundColor: C.peach,
            borderColor: C.heroLine,
          }}
        >
          <HeroScene />
          <Mascot
            leaps
            mood={mood}
            height={94}
            cue={cue}
            onPet={() => {
              setPetLine(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]);
              clearTimeout(petTimer.current);
              petTimer.current = setTimeout(() => setPetLine(null), 2400);
            }}
          />
          <View style={{ flex: 1, gap: 2, alignSelf: 'stretch' }}>
            <T weight="bold" size={26}>
              {me ? `Hi ${me.name}!` : 'Hello!'}
            </T>
            <T size={15}>
              {line}
            </T>
            {/* a pet gets a reply under the status line, never instead of it: never cut, and nothing below moves for it */}
            <View>
              <View aria-hidden style={{ opacity: 0 }}>
                <T size={13}>{LONGEST_PET_LINE}</T>
              </View>
              {petLine ? (
                <T size={13} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
                  {petLine}
                </T>
              ) : null}
            </View>
          </View>
        </Card>

        {/* no napping cat on the tiles: it didn't fit, and its drop behind the tile read as falling off (owner, 22 Dec) */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Landed id={arrived.id} color={C.lavender} radius={16}>
            <Stat n={loading ? null : all.length} label="at home" icon="everywhere" color={C.lavender} edge={C.edgeLavender} />
          </Landed>
          <Stat
            key={spoilt ? 'spoilt' : 'soon'} // they count different things: no rolling from one to the other
            n={loading ? null : spoilt || soon}
            icon={spoilt ? 'trash' : 'clock'}
            label={spoilt ? `gone off\n+${soon} eat soon` : twoLines ? 'eat soon\n ' : 'eat soon'}
            color={spoilt ? freshStyle('expired').bg : dueToday ? freshStyle('today').bg : C.butter}
            edge={spoilt ? C.edgeRose : dueToday ? C.edgeToday : C.edgeButter}
            ink={spoilt ? freshStyle('expired').fg : dueToday ? freshStyle('today').fg : undefined}
          />
          <Stat n={loading ? null : all.filter((i) => i.opened_on).length} label="opened" icon="open" color={C.mint} edge={C.edgeMint} />
        </View>

        <SameCatCard />

        {storages.length > 1 ? (
          <ChipRow scroll bleed start={filter === 'all'}>
            <Chip label="Everywhere" icon="everywhere" selected={filter === 'all'} onPress={() => setFilter('all')} />
            {storages.map((s) => (
              <Chip key={s} label={STORAGE_INFO[s].label} icon={s} selected={filter === s} onPress={() => setFilter(s)} color={placeTint(s)[0]} />
            ))}
          </ChipRow>
        ) : null}

        {!loading && rows.length === 0 ? (
          <Empty box title="Nothing here yet" subtitle="Purr-fectly organised… because there's nothing to organise. Start with what's in the fridge." coat={coat} />
        ) : null}
        {DEMO && !loading && all.length === 0 ? (
          <View style={{ alignItems: 'center' }}>
            <Button
              label="Fill with sample food (demo)"
              icon="more"
              variant="soft"
              onPress={async () => {
                const n = await addSampleFood(db, me?.id ?? null).catch(notSaved);
                if (n) toast(`Added ${n} sample items. Some have gone off on purpose.`, { mood: 'happy' });
              }}
            />
          </View>
        ) : null}

        {loading ? null : (
          <LayoutAnimationConfig skipEntering>
            <View>{cells}</View>
          </LayoutAnimationConfig>
        )}
      </Screen>
    </View>
  );
}

/** Steps out while the rows above it rearrange, and is back once they are still. */
function Tip({ rows }: { rows: number }) {
  const [v] = useState(() => new Animated.Value(1));
  const last = useRef(rows);
  useLayoutEffect(() => {
    if (last.current === rows) return;
    last.current = rows;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: D.exit, delay: D.enter + 40, useNativeDriver: NATIVE }).start();
  }, [rows, v]);
  return (
    <Animated.View style={{ opacity: v }}>
      <T size={13} color={C.inkSoft} style={{ textAlign: 'center', marginTop: 6 }}>
        Tip: press and hold an item to use, open or finish it.
      </T>
    </Animated.View>
  );
}

/** `n` null while the stash is still being read: the first real number is simply there, only changes move. */
function Stat({ n, label, icon, color, edge, ink }: { n: number | null; label: string; icon: IconName; color: string; edge: string; ink?: string }) {
  const reducedMotion = useReducedMotion();
  const [num, setNum] = useState<{ now: number | null; was: number | null }>({ now: n, was: null });
  if (n !== num.now) setNum({ now: n, was: num.now });
  const [roll] = useState(() => new Animated.Value(1)); // 0: the old number, 1: the new one
  const [pop] = useState(() => new Animated.Value(1));
  // before the browser paints, or the new number shows for a frame before it rolls in
  useLayoutEffect(() => {
    if (num.was === null || reducedMotion) return;
    roll.setValue(0);
    pop.setValue(1.04);
    Animated.parallel([
      Animated.timing(roll, { toValue: 1, duration: D.pressOut, easing: EASE.in, useNativeDriver: NATIVE }),
      Animated.spring(pop, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }),
    ]).start();
  }, [num, roll, pop, reducedMotion]);
  const digits = (v: number | null) => (
    <T weight="bold" size={30} color={ink} style={{ lineHeight: 36 }}>
      {v ?? ' '}
    </T>
  );
  return (
    <Animated.View
      style={{
        flex: 1,
        borderRadius: 16,
        paddingVertical: 8,
        alignItems: 'center',
        borderWidth: 2,
        borderColor: edge,
        boxShadow: sticker(edge),
        backgroundColor: color,
        transform: [{ scale: pop }],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name={icon} size={22} />
        <View>
          {num.was === null ? null : (
            <Animated.View
              aria-hidden
              style={{ position: 'absolute', left: -20, right: -20, top: 0, alignItems: 'center', opacity: roll.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 0, 0] }), transform: [{ translateY: roll.interpolate({ inputRange: [0, 1], outputRange: [0, -20] }) }] }}
            >
              {digits(num.was)}
            </Animated.View>
          )}
          <Animated.View style={{ opacity: roll.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] }), transform: [{ translateY: roll.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>{digits(num.now)}</Animated.View>
        </View>
      </View>
      <T size={13} color={ink ?? C.inkSoft} style={{ textAlign: 'center', paddingHorizontal: 6 }}>
        {label}
      </T>
    </Animated.View>
  );
}
