import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Animated, Easing, Platform, View, type ScrollView } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import {
  addStock,
  editStock,
  findSameName,
  getStock,
  listLocations,
  recentNames,
  suggestNames,
  type Location,
  type NameSuggestion,
  type StockInput,
  type StockView,
} from '@/db/repo';
import { boughtFood } from '@/db/shopping';
import { useDbQuery } from '@/db/bus';
import { amountLabel, CATEGORIES, categoryById, pctFromLevel, type Level } from '@/domain/categories';
import { matchCategory, matchFoodIcon, matchStorage } from '@/domain/foodMatch';
import { guessLife, guessOpenLife } from '@/domain/life';
import type { SizeUnit } from '@/domain/amounts';
import { AmountPicker, SizePicker } from '@/ui/AmountPicker';
import { addDays, addMonths, describeDaysLeft, diffDays, effectiveExpiry, formatDate, formatDay, freshnessOf, isGuessed, moodFor, parseUserDate, today, type IsoDate, type Kind } from '@/domain/expiry';
import { describeLife, LIFE_STOPS, nearestStop, PRESETS, type Preset } from '@/domain/presets';
import { Appear, Button, Card, CatFace, Chip, ChipRow, Empty, Field, Icon, ItemIcon, Screen, shieldTaps, Squish, T } from '@/ui/components';
import { BottomBar } from '@/ui/BottomBar';
import { Enter } from '@/ui/Enter';
import { Leap, LEAP_MS, spotsOf, type Jump } from '@/ui/Leap';
import { SPRING, useReducedMotion } from '@/ui/motion';
import { Page, Top } from '@/ui/PageTop';
import { Plate } from '@/ui/Plate';
import { Roll } from '@/ui/Roll';
import { TintChip } from '@/ui/TintChip';
import { categoryTint, daysTint, PAGE, placeTint, tintOf } from '@/ui/tints';
import { useColumn } from '@/ui/wide';
import { PawSlider, Segmented, Stepper, Toggle } from '@/ui/controls';
import { fx } from '@/ui/feedback';
import { keepData } from '@/ui/keepData';
import { notSaved, shortName, toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { keepStock, markAdded } from '@/ui/stockCache';
import { useKeyboardGap } from '@/ui/useKeyboardGap';
import { useMe } from '@/ui/useMe';
import type { IconName } from '@/ui/icons';
import { C, R } from '@/ui/theme';

/** Only what the person chose. Null (undefined for openLife): not touched, so it follows the food (see `read`). */
interface Form {
  name: string;
  kind: Kind | null;
  category: string | null;
  locationId: string | null;
  level: Level;
  pct: number | null;
  count: number | null;
  size: { qty: number | null; unit: SizeUnit | null } | null;
  boughtOn: string; // as typed
  expiresOn: string | null; // as typed; '' is "No date"
  /** editing: the date it opened with was our guess, and nobody has touched it since */
  oldGuess: boolean;
  opened: boolean;
  openedOn: IsoDate | null;
  openLife: number | null | undefined;
  note: string;
}

/** The quick pick or earlier food the name came from, and what is known about it. */
type Picked = Partial<NameSuggestion> & { name: string; category: string; kind: Kind };

const blank = (name = '', locationId: string | null = null): Form => ({
  name,
  kind: null,
  category: null,
  locationId,
  level: 'full',
  pct: 100,
  count: null,
  size: null,
  boughtOn: dmy(today()),
  expiresOn: null,
  oldGuess: false,
  opened: false,
  openedOn: null,
  openLife: undefined,
  note: '',
});

const formOf = (s: StockView): Form => ({
  name: s.name,
  kind: s.kind,
  category: s.category,
  locationId: s.location_id,
  level: s.level,
  pct: s.pct ?? pctFromLevel(s.level),
  count: s.count,
  size: { qty: s.size_qty, unit: s.size_unit },
  boughtOn: dmy(s.bought_on),
  expiresOn: s.expires_on ? dmy(s.expires_on) : '',
  oldGuess: !!s.expires_guess,
  opened: !!s.opened_on,
  openedOn: s.opened_on,
  openLife: s.open_life_days,
  note: s.note ?? '',
});

/**
 * The whole form: what the person chose, and for the rest what the food suggests. Worked out afresh each time, so
 * another name takes everything we filled in away with it and leaves what the person touched.
 */
function read(f: Form, picked: Picked | null) {
  const t = today();
  const kind = f.kind ?? picked?.kind ?? 'bought';
  const known = picked?.kind === kind ? picked : null;
  const category = f.category ?? (kind === 'prepped' ? known?.category ?? 'prep' : known?.category ?? matchCategory(f.name) ?? 'other');
  const openLife = f.openLife !== undefined ? f.openLife : known?.open_life_days !== undefined && category === known.category ? known.open_life_days : kind === 'prepped' ? categoryById(category).openLifeDays : guessOpenLife(f.name, category);
  const size = f.size ?? { qty: known?.size_qty ?? null, unit: known?.size_unit ?? null };
  const bought = parseUserDate(f.boughtOn);
  const life = kind === 'bought' && f.expiresOn === null && f.name.trim() ? guessLife(f.name, category) : null;
  const expiresText = f.expiresOn ?? (life == null ? '' : dmy(addDays(bought ?? t, life)));
  // made food goes by the day it was made: a date typed before "Made it" was chosen doesn't count
  const expires = kind === 'bought' && expiresText.trim() ? parseUserDate(expiresText) : null;
  const guessed = !!expires && (f.expiresOn === null || f.oldGuess);
  const openedOn = kind === 'bought' && f.opened ? f.openedOn ?? t : null;
  return { kind, category, openLife, size, bought, expiresText, expires, guessed, openedOn };
}

const toInput = (f: Form, v: ReturnType<typeof read>, bought: IsoDate, locationId: string | null, who: string | null): StockInput => ({
  name: f.name,
  category: v.category,
  kind: v.kind,
  level: f.level,
  pct: f.level === 'na' ? null : f.pct,
  count: f.count,
  size_qty: v.size.qty,
  size_unit: v.size.unit,
  bought_on: bought,
  expires_on: v.expires,
  expires_guess: v.guessed ? 1 : 0,
  opened_on: v.openedOn,
  open_life_days: v.openLife,
  location_id: locationId,
  note: f.note.trim() || null,
  added_by: who,
});

const NO_LIMIT = -1;
const EDITING = { title: 'Edit item' };
const NATIVE = Platform.OS !== 'web';
const GLIDE = Easing.bezier(0.32, 0.72, 0, 1); // as a page comes in (AppStack.web.tsx)
/** The page has slid in by now: only then is made what is below the first screenful, so that work can't stutter the slide. */
const SETTLE = 340;

/** Day-first, as people here type dates (the form reads ISO too). */
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** Further out than this is almost certainly a typo (01/01/2099). */
const MAX_DAYS = 15 * 366;

export default function AddScreen() {
  useTheme();
  const params = useLocalSearchParams<{ id?: string; name?: string; place?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { two, room } = useColumn(true);
  const { data: me } = useMe();
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: recent } = useDbQuery((d) => recentNames(d, 8), [], [] as NameSuggestion[]);
  const [f, setF] = useState<Form>(() => blank(params.name, params.place));
  const [picked, setPicked] = useState<Picked | null>(null);
  const [newId] = useState(randomUUID); // chosen now, so a second try can't add it twice
  const [allSpots, setAllSpots] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editingId = params.id;
  const [before, setBefore] = useState<StockInput | null>(null); // editing: what the form opened with
  const [missing, setMissing] = useState(false);
  const [showMore, setShowMore] = useState(!!editingId); // the quick path: name, place, dates, done
  const set = (patch: Partial<Form>) => {
    setError(null);
    setF((x) => ({ ...x, ...patch }));
  };
  const setExpires = (expiresOn: string) => set({ expiresOn, oldGuess: false });

  useEffect(() => {
    if (!editingId) return;
    let alive = true;
    getStock(db, editingId)
      .then((s) => {
        if (!alive) return;
        if (!s) return setMissing(true);
        const form = formOf(s);
        setF(form);
        setBefore(toInput(form, read(form, null), s.bought_on, s.location_id, null));
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [db, editingId]);

  const v = read(f, picked);
  const { kind, category, bought, expires } = v;
  const t = today();

  const want = (kind === 'bought' && category === 'produce' && matchStorage(f.name)) || categoryById(category).storage; // aloo and pyaaz live in the basket
  const real = (id?: string | null) => (locs.some((l) => l.id === id) ? id! : null);
  // editing something whose place was removed: nothing chosen, until the person says where it is
  const locationId = editingId ? f.locationId : real(f.locationId) ?? real(picked?.location_id) ?? (locs.find((l) => l.storage === want) ?? locs[0])?.id ?? null;

  const setKind = (k: Kind) => set({ kind: k, category: k === 'prepped' ? 'prep' : f.category === 'prep' ? null : f.category });
  const pickCategory = (id: string) => set({ category: id, ...(id === 'prep' ? { kind: 'prepped' as Kind } : {}) });

  // a food picked from the tray leaps from there to the plate at the top
  const page = useRef<ComponentRef<typeof View>>(null);
  const plate = useRef<ComponentRef<typeof View>>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(0);
  const still = useReducedMotion();
  const [jump, setJump] = useState<Jump | null>(null);
  const [tray, setTray] = useState({ y: 0, h: 0 }); // where it is on the page
  const [covering, setCovering] = useState(0); // a number: the rest of the form is coming up over the tray, for the so many-th time
  const cover = () => setCovering((n) => Math.abs(n) + 1);
  const leap = (food: Jump['food'], from: RefObject<ComponentRef<typeof View> | null>) => {
    if (!still)
      spotsOf(page, [from, plate], ([a, b]) =>
        // to where the plate will be once the page is back at its top
        setJump((j) => ({ id: (j?.id ?? 0) + 1, food, from: a, to: { ...b, y: b.y + scrolled.current } })),
      );
    cover();
  };

  // back to the top with it, once the page has its new length
  useEffect(() => {
    if (covering > 0) scroller.current?.scrollTo({ y: 0, animated: !still });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [covering]);

  const [settled, setSettled] = useState(!!editingId);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), SETTLE);
    return () => clearTimeout(t);
  }, []);

  /** A quick pick or an earlier food: its name, and all we know about it wherever the person hasn't chosen. */
  const pick = (p: Picked) => {
    setPicked(p);
    // the food says what it is; bought or made stays as chosen if it agrees
    set({ name: p.name, category: null, ...(p.kind === kind ? {} : { kind: null }) });
    setNameFocused(false);
  };
  const pickPreset = (p: Preset, from: RefObject<ComponentRef<typeof View> | null>) => (leap(p, from), pick({ name: p.name, category: p.category, kind: p.kind, open_life_days: p.openLife }));

  // had it before: the same place, pack and kind as last time
  const again = editingId ? undefined : params.name;
  const typed = useRef(false);
  useEffect(() => {
    if (!again) return;
    let alive = true;
    suggestNames(db, again)
      .then((old) => {
        const last = old.find((s) => s.name.toLowerCase() === again.toLowerCase());
        if (alive && last && !typed.current) setPicked(last);
      })
      .catch(() => {}); // the guess stands
    return () => {
      alive = false;
    };
  }, [db, again]);

  const preview = bought ? effectiveExpiry({ kind, boughtOn: bought, expiresOn: expires, openedOn: v.openedOn, openLifeDays: v.openLife }) : null;
  const previewDays = preview ? diffDays(t, preview) : null;
  const badDate = kind === 'bought' && !!v.expiresText.trim() && !expires;

  const saving = useRef(false);
  const save = async () => {
    setError(null);
    const fail = (m: string) => (fx.error(), setError(m));
    const day = kind === 'prepped' ? 'Made' : 'Bought';
    if (!f.name.trim()) return fail('Give it a name, even a silly one.');
    if (!bought) return fail(`${day} date should look like 15/12/2026.`);
    if (bought > t) return fail(`${day} date is in the future. Check the day and year.`);
    if (badDate) return fail('That best-before date isn’t a real date. Try DD/MM/YYYY.');
    if (expires && !v.guessed && diffDays(t, expires) > MAX_DAYS) return fail('That best-before date is more than 15 years away. Typo?');
    if (expires && !v.guessed && diffDays(t, expires) < -2 * 366) return fail('That best-before date is years ago. Typo?');
    if (saving.current) return; // a double tap must not add it twice
    saving.current = true;
    shieldTaps(); // the next screen's buttons appear under the finger
    if (editingId) fx.using();
    else fx.adding();
    try {
      await persist(toInput(f, v, bought, locationId, me?.id ?? null));
    } catch (e) {
      saving.current = false; // only a failed save may be retried; after success this screen is leaving
      notSaved(e);
    }
  };
  const persist = async (input: StockInput) => {
    if (editingId && before) {
      const same = (Object.keys(input) as (keyof StockInput)[]).every((k) => k === 'added_by' || input[k] === before[k]);
      if (!same) {
        await editStock(db, editingId, input, before, me?.id ?? null);
        fx.saved();
        toast('Saved!');
      }
      if (router.canGoBack()) router.back();
      else router.replace(`/item/${editingId}`);
    } else {
      await addStock(db, input, me?.id ?? null, newId);
      if (input.kind === 'bought') await boughtFood(db, input.name).catch(() => {}); // the food is saved; a row left on the list is easily ticked
      keepData();
      fx.added();
      markAdded(newId);
      const saved = await getStock(db, newId).catch(() => null);
      if (saved) keepStock(saved); // its page opens with it, not blank
      toast(`Added to the stash: ${shortName(f.name.trim())}`, { food: { name: f.name, category } });
      router.replace(`/item/${newId}`);
    }
  };

  if (editingId && !before)
    return (
      <Screen>
        <Stack.Screen options={EDITING} />
        {missing ? <Empty title="Can’t find that one" subtitle="It may have been removed on the other phone." /> : null}
      </Screen>
    );

  const showQuick = !editingId && !f.name.trim();
  const ready = !!f.name.trim();
  const presets = PRESETS.filter((p) => p.kind === kind);
  const per = room < 250 ? 2 : room < 370 ? 3 : 4; // bigger letters leave room for fewer names
  const lifeStops = kind === 'prepped' ? LIFE_STOPS : ([NO_LIMIT, ...LIFE_STOPS] as const);
  const lifeValue = v.openLife == null ? (kind === 'prepped' ? 0 : NO_LIMIT) : nearestStop(v.openLife);
  const left = expires ? diffDays(t, expires) : 0;
  const coat = me?.coat ?? 'ginger';
  const mood = previewDays == null ? (ready ? 'happy' : 'neutral') : v.guessed && previewDays <= 0 ? 'smug' : moodFor(freshnessOf(previewDays));
  const eatBy = badDate ? 'Check the date above' : preview ? `Eat by ${preview.slice(0, 4) === t.slice(0, 4) ? formatDay(preview) : formatDate(preview)}` : 'No eat-by date';
  const eatByMore = badDate ? 'Then I’ll work out the eat-by.' : previewDays == null ? 'That’s fine for staples.' : v.guessed && preview === expires ? `${describeDaysLeft(previewDays, true)}, our guess` : describeDaysLeft(previewDays);

  const bar = (
    <>
      {error ? (
        <View role="alert">
          <T color={C.danger} weight="medium" size={15}>
            {error}
          </T>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Hop on={`${ready} ${mood}`}>
          <CatFace coat={coat} mood={mood} size={56} />
        </Hop>
        <Roll id={`${eatBy} ${eatByMore}`} style={{ flex: 1 }}>
          <T weight="bold" size={16}>
            {eatBy}
          </T>
          <T size={13} color={C.inkSoft}>
            {eatByMore}
          </T>
        </Roll>
        {/* pale until there is something to add; then it lights up, the obvious next step */}
        <Hop on={ready ? 'ready' : ''} swell>
          <Button label={editingId ? 'Save' : 'Add it'} icon="done" color={ready ? undefined : C.peach} textColor={ready ? undefined : C.ink} onPress={save} sfx="none" />
        </Hop>
      </View>
    </>
  );

  const top = (
    <Top tint={PAGE.add} pair beams={0.16} style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {/* only its food is measured: that is what the leaping one lands on */}
        <Hop on={jump ? '' : (matchFoodIcon(f.name) ?? category)} swell>
          <Plate food={{ name: f.name, category }} size={room < 330 ? 84 : 112} well={tintOf(categoryTint(category))[0]} rim={tintOf(categoryTint(category))[1]} bare={!!jump} at={plate} />
        </Hop>
        <View style={{ flex: 1, marginBottom: -4 }}>
          <Field
            label="What is it?"
            accessibilityLabel="What is it?"
            placeholder={kind === 'prepped' ? 'e.g. Rajma, chopped onions' : 'e.g. Amul butter 500 g'}
            value={f.name}
            onChangeText={(name) => {
              typed.current = true;
              if (showQuick && name.trim()) cover();
              // "Milk" made into "Milk 500 ml" is still that food; anything else starts afresh
              if (picked && !name.toLowerCase().includes(picked.name.toLowerCase())) setPicked(null);
              set({ name });
            }}
            onFocus={() => setNameFocused(true)}
          />
        </View>
      </View>
      {nameFocused ? <Suggestions name={f.name} onPick={pick} /> : null}
      <Dupes name={f.name} self={editingId ?? newId} coat={coat} />
      <Segmented<Kind>
        label="Bought or made"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'bought', label: 'Bought it', icon: 'cart' },
          { value: 'prepped', label: 'Made it', icon: 'prep' },
        ]}
      />
    </Top>
  );

  // picked from, it lies where it was until the form has covered it
  const treats = showQuick || covering > 0 ? (
    <View
      key="tray"
      pointerEvents={showQuick ? 'auto' : 'none'}
      onLayout={showQuick ? (e) => setTray({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height }) : undefined}
      style={[{ gap: 12 }, showQuick ? null : { position: 'absolute', top: tray.y, left: 16, right: 16, height: tray.h, overflow: 'hidden' }]}
    >
      <Enter index={1} from="below">
        <Card style={{ gap: 10, backgroundColor: C.raised, borderColor: tintOf('butter')[1] }}>
          <T weight="bold" size={17}>
            Quick picks
          </T>
          {Array.from({ length: Math.ceil(presets.length / per) }, (_, row) => (
            <View key={row} style={{ flexDirection: 'row', gap: 8 }}>
              {Array.from({ length: per }, (_, k) => presets[row * per + k]).map((p, k) =>
                p ? <Treat key={p.name} food={p} gone={!showQuick && jump?.food.name === p.name} onPick={(from) => pickPreset(p, from)} /> : <View key={k} style={{ flex: 1 }} />, // keeps the last row's cells as wide as the rest
              )}
            </View>
          ))}
          {recent.length ? (
            <>
              <T weight="bold" style={{ marginTop: 4 }}>
                Add again
              </T>
              <ChipRow scroll>
                {recent.map((r) => (
                  <TintChip key={r.name} label={r.name} tint={categoryTint(r.category)} food={r} onPress={() => (cover(), pick(r))} />
                ))}
              </ChipRow>
            </>
          ) : null}
        </Card>
      </Enter>
      <Enter index={2} from="below">
        <Squish
          onPress={() => router.replace('/putaway')}
          sfx="open"
          edge={tintOf(PAGE.putaway)[1]}
          style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: R.md, borderWidth: 2, borderColor: tintOf(PAGE.putaway)[1], backgroundColor: tintOf(PAGE.putaway)[0] }}
        >
          <Icon name="cart" size={28} />
          <T size={15} weight="medium" style={{ flex: 1 }}>
            Several things? Put them away in one go ›
          </T>
        </Squish>
      </Enter>
    </View>
  ) : null;

  // below the tray nobody sees it yet; without the tray, or beside it, it is needed at once
  const rest =
    settled || !showQuick || two ? (
      <Rise key="rest" lap={covering} from={two ? 0 : tray.h} onDone={() => setCovering((n) => -Math.abs(n))}>
        <Label icon="other">Category</Label>
        <ChipRow scroll={!two} bleed={!two}>
          {CATEGORIES.map((c) => (
            <TintChip key={c.id} label={c.label} tint={categoryTint(c.id)} icon={c.id as IconName} selected={category === c.id} onPress={() => pickCategory(c.id)} />
          ))}
        </ChipRow>

        <Label icon="pin">Where does it live?</Label>
        <ChipRow>
          {/* the main spots (plus the chosen one); every shelf and drawer after "More spots" */}
          {locs
            .filter((l) => allSpots || !l.parent_id || l.id === locationId)
            .map((l) => (
              <TintChip key={l.id} label={l.parent_id ? l.path : l.name} tint={placeTint(l)} icon={l.parent_id ? undefined : /store/i.test(l.name) ? 'storeroom' : l.storage} selected={locationId === l.id} onPress={() => set({ locationId: l.id })} />
            ))}
          {!allSpots && locs.some((l) => l.parent_id) ? <Chip label="More spots…" onPress={() => setAllSpots(true)} /> : null}
        </ChipRow>
        {editingId && !locationId ? (
          <T size={12} color={C.inkSoft}>
            Its old place was removed. Pick a new one.
          </T>
        ) : null}

        <Label icon={kind === 'prepped' ? 'prep' : 'cart'}>{kind === 'prepped' ? 'Made on' : 'Bought on'}</Label>
        <ChipRow>
          {RECENT_DAYS.map((label, n) => (
            <TintChip key={label} label={label} tint="lavender" selected={bought === addDays(t, -n)} onPress={() => set({ boughtOn: dmy(addDays(t, -n)) })} />
          ))}
        </ChipRow>
        <Field label="" accessibilityLabel={kind === 'prepped' ? 'Made on' : 'Bought on'} value={f.boughtOn} onChangeText={(boughtOn) => set({ boughtOn })} hint={bought ? formatDate(bought) : 'DD/MM/YYYY'} />

        {kind === 'bought' ? (
          <>
            <Label icon="calendar">Best before / use by (from the pack)</Label>
            <ChipRow>
              <TintChip label="No date" tint="lavender" selected={!v.expiresText.trim()} onPress={() => setExpires('')} />
              {[
                ['+3 days', addDays(t, 3)],
                ['+1 week', addDays(t, 7)],
                ['+1 month', addMonths(t, 1)],
                ['+3 months', addMonths(t, 3)],
                ['+6 months', addMonths(t, 6)],
                ['+1 year', addMonths(t, 12)],
              ].map(([label, d]) => (
                <TintChip key={label} label={label} tint={daysTint(diffDays(t, d))} selected={expires === d && !v.guessed} onPress={() => setExpires(dmy(d))} />
              ))}
            </ChipRow>
            <Field
              label=""
              accessibilityLabel="Best before date"
              placeholder="DD/MM/YYYY, or tap above"
              value={v.expiresText}
              onChangeText={setExpires}
              hint={
                !v.expiresText.trim()
                  ? 'Leave empty if there is no date.'
                  : !expires
                    ? 'That isn’t a real date. Try DD/MM/YYYY.'
                    : v.guessed
                      ? left > 0
                        ? `${describeDaysLeft(left, true).replace(/^a/, 'A')}, our guess. Change it if the pack says so.`
                        : 'By our guess its day has come: check it. Change this if the pack says otherwise.'
                      : left > MAX_DAYS
                        ? 'That’s more than 15 years away. Typo?'
                        : left < -2 * 366
                          ? 'That’s years ago. Typo?'
                          : left < 0
                            ? `${formatDate(expires)} · already past. Typo, or adding something gone off?`
                            : `${formatDate(expires)} · ${describeDaysLeft(left)}`
              }
            />
            <Card style={{ gap: 8, borderColor: tintOf('mint')[1] }}>
              <Toggle label="Already opened" icon="open" value={f.opened} onChange={(opened) => set({ opened })} />
              {v.openedOn ? (
                <ChipRow>
                  {RECENT_DAYS.map((label, n) => (
                    <TintChip key={label} label={label} tint="mint" selected={v.openedOn === addDays(t, -n)} onPress={() => set({ openedOn: addDays(t, -n) })} />
                  ))}
                  {v.openedOn < addDays(t, -2) ? <TintChip label={formatDate(v.openedOn)} tint="mint" selected /> : null}
                </ChipRow>
              ) : null}
            </Card>
          </>
        ) : null}

        {showMore ? (
          <>
            <Label icon="amount">How much is there?</Label>
            <Card style={{ gap: 14, borderColor: tintOf('butter')[1] }}>
              <SizePicker key={picked?.name ?? ''} category={category} qty={v.size.qty} unit={v.size.unit} onChange={(qty, unit) => set({ size: { qty, unit } })} />
              <AmountPicker level={f.level} pct={f.pct} onChange={(level, pct) => set({ level, pct })} />
              <Stepper label="How many? (eggs, cans…)" name="How many" value={f.count} onChange={(count) => set({ count })} />
            </Card>

            <Label icon="hourglass">{kind === 'prepped' ? 'How long does it keep?' : 'How long does it keep once opened?'}</Label>
            <Card style={{ gap: 4, borderColor: tintOf('peach')[1] }}>
              <PawSlider
                name={kind === 'prepped' ? 'How long does it keep?' : 'How long does it keep once opened?'}
                stops={lifeStops}
                value={lifeValue as (typeof lifeStops)[number]}
                onChange={(n) => set({ openLife: n === NO_LIMIT ? null : n })}
                label={(n) => describeLife(n === NO_LIMIT ? null : n, kind)}
                color={C.peachDeep}
                ends={[kind === 'prepped' ? 'Same day' : 'No limit', '1 year']}
              />
              <T size={12} color={C.inkSoft}>
                Filled in from the category as a rough guide. Check the pack.
              </T>
            </Card>

            <Field label="Note (optional)" accessibilityLabel="Note" placeholder="e.g. for Sunday's biryani" maxLength={2000} value={f.note} onChangeText={(note) => set({ note })} />
          </>
        ) : (
          <Chip label="More details: amount, pack size, note" icon="more" onPress={() => setShowMore(true)} />
        )}
      </Rise>
    ) : null;

  return (
    <WithBar bar={bar} over={jump ? <Leap key={jump.id} jump={jump} onLand={() => setJump(null)} /> : null} page={page}>
      {editingId ? <Stack.Screen options={EDITING} /> : null}
      <Page tint={PAGE.add} pair scroller={scroller} onScroll={(y) => (scrolled.current = y)} style={{ paddingBottom: 52 }}>
        {top}
        {two && !editingId ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 20 }}>
            {showQuick ? <View style={{ flex: 1 }}>{treats}</View> : null}
            <View style={{ flex: 1 }}>{rest}</View>
          </View>
        ) : (
          <>
            {treats}
            {rest}
          </>
        )}
      </Page>
    </WithBar>
  );
}

const RECENT_DAYS = ['Today', 'Yesterday', '2 days ago'];

/** The form scrolls; what it comes to and the button that saves it stay in reach below, above the keyboard. `over`: drawn over all of it. */
function WithBar({ bar, over, page, children }: { bar: ReactNode; over: ReactNode; page: RefObject<ComponentRef<typeof View> | null>; children: ReactNode }) {
  useTheme();
  const { ref, gap } = useKeyboardGap();
  return (
    <View ref={ref} style={{ flex: 1, backgroundColor: C.bg, paddingBottom: gap }}>
      <View ref={page} collapsable={false} style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>{children}</View>
        <BottomBar gap={!!gap}>{bar}</BottomBar>
        {over}
      </View>
    </View>
  );
}

/** One food on the tray: big, on the colour of its kind. */
function Treat({ food, gone, onPick }: { food: Preset; /** it has just leapt out */ gone: boolean; onPick: (from: RefObject<ComponentRef<typeof View> | null>) => void }) {
  useTheme();
  const picture = useRef<ComponentRef<typeof View>>(null);
  const [face, edge] = tintOf(categoryTint(food.category));
  return (
    <Squish onPress={() => onPick(picture)} sfx="select" edge={edge} style={{ flex: 1, alignItems: 'center', gap: 1, paddingTop: 5, paddingBottom: 6, paddingHorizontal: 2, borderRadius: R.md, borderWidth: 2, borderColor: edge, backgroundColor: face }}>
      <View ref={picture} collapsable={false} style={{ opacity: gone ? 0 : 1 }}>
        <ItemIcon name={food.name} category={food.category} size={52} />
      </View>
      <T size={13} weight="medium" numberOfLines={2} style={{ textAlign: 'center' }}>
        {food.name}
      </T>
    </Squish>
  );
}

/** A little jump each time `on` becomes something new (nothing: none), and `swell`s instead where there is no room above. */
function Hop({ on, swell, children }: { on: string; swell?: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  const was = useRef(on);
  useEffect(() => {
    if (on === was.current) return;
    was.current = on;
    if (!on || still) return;
    v.setValue(swell ? 1 : 0.6);
    Animated.spring(v, { toValue: 0, ...SPRING.pop, useNativeDriver: NATIVE }).start();
  }, [on, swell, still, v]);
  return (
    <Animated.View style={{ transform: swell ? [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }] }}>{children}</Animated.View>
  );
}

/** The rest of the form. Each new `lap` (above 0) it slides up over the tray, `from` so far below, behind the food that has just leapt out of it. */
function Rise({ lap, from, onDone, children }: { lap: number; from: number; onDone: () => void; children: ReactNode }) {
  const still = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  // before the browser shows the form in its new place
  useLayoutEffect(() => {
    if (lap <= 0) return;
    if (still || !from) return done.current();
    v.setValue(from);
    Animated.timing(v, { toValue: 0, duration: LEAP_MS, easing: GLIDE, useNativeDriver: NATIVE }).start(({ finished }) => finished && done.current());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lap]);
  return <Animated.View style={{ gap: 12, marginHorizontal: -16, paddingHorizontal: 16, backgroundColor: C.bg, transform: [{ translateY: v }] }}>{children}</Animated.View>;
}

function Label({ children, icon }: { children: string; icon: IconName }) {
  return (
    <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name={icon} size={24} />
      <T weight="bold" style={{ flexShrink: 1 }}>
        {children}
      </T>
    </View>
  );
}

/** Names typed before that fit. On its own, so an answer from the database redraws this and not the whole form. */
function Suggestions({ name, onPick }: { name: string; onPick: (s: NameSuggestion) => void }) {
  const { data: suggestions } = useDbQuery((d) => suggestNames(d, name), [name], [] as NameSuggestion[]);
  if (!suggestions.length || (suggestions.length === 1 && suggestions[0].name === name)) return null;
  return (
    <Card style={{ marginTop: -14, paddingVertical: 4 }}>
      {suggestions.map((s) => (
        <Squish key={s.name} onPress={() => onPick(s)} sfx="select" scaleTo={0.98}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <ItemIcon name={s.name} category={s.category} size={28} />
            <T style={{ flex: 1 }}>{s.name}</T>
          </View>
        </Squish>
      ))}
    </Card>
  );
}

/** The "you already have this" note. `self`: this form's own item, which must not count as another. */
function Dupes({ name, self, coat }: { name: string; self: string; coat: string }) {
  const router = useRouter();
  const { data: dupes } = useDbQuery((d) => findSameName(d, name, self), [name, self], [] as StockView[]);
  if (!dupes.length) return null;
  return (
    <Appear>
      <Card style={{ backgroundColor: C.butter, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
        <CatFace coat={coat} mood="smug" size={54} />
        <View style={{ flex: 1 }}>
          <T weight="bold">Psst, you already have {dupes.length === 1 ? 'one' : dupes.length}:</T>
          {dupes.map((d) => (
            <Squish key={d.id} onPress={() => (keepStock(d), router.push(`/item/${d.id}`))} scaleTo={0.98}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
                <T size={14} style={{ flex: 1 }}>
                  {d.location_path ?? 'No place yet'} · {amountLabel(d.level, d.pct).toLowerCase()} · {describeDaysLeft(d.days_left, isGuessed(d))}
                </T>
                <T size={20} color={C.inkSoft}>
                  ›
                </T>
              </View>
            </Squish>
          ))}
        </View>
      </Card>
    </Appear>
  );
}
