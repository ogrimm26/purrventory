import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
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
import { useDbQuery } from '@/db/bus';
import { amountLabel, CATEGORIES, categoryById, pctFromLevel, type Level } from '@/domain/categories';
import { matchCategory, matchStorage } from '@/domain/foodMatch';
import type { SizeUnit } from '@/domain/amounts';
import { AmountPicker, SizePicker } from '@/ui/AmountPicker';
import { addDays, addMonths, describeDaysLeft, diffDays, effectiveExpiry, formatDate, freshnessOf, moodFor, parseUserDate, today, type Kind } from '@/domain/expiry';
import { describeLife, LIFE_STOPS, nearestStop, PRESETS, type Preset } from '@/domain/presets';
import { Appear, Button, Card, CatFace, Chip, ChipRow, Field, ItemIcon, Screen, shieldTaps, Squish, T } from '@/ui/components';
import { PawSlider, Segmented, Stepper, Toggle } from '@/ui/controls';
import { fx } from '@/ui/feedback';
import { keepData } from '@/ui/keepData';
import { shortName, toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { keepStock, markAdded } from '@/ui/stockCache';
import { useMe } from '@/ui/useMe';
import type { IconName } from '@/ui/icons';
import { C } from '@/ui/theme';

interface Form {
  name: string;
  kind: Kind;
  category: string;
  locationId: string | null; // null = default for the category
  level: Level;
  pct: number | null;
  count: number | null;
  sizeQty: number | null;
  sizeUnit: SizeUnit | null;
  boughtOn: string; // as typed
  expiresOn: string;
  opened: boolean;
  openedOn: string | null;
  openLife: number | null;
  note: string;
}

const blank = (name = ''): Form => ({
  name,
  kind: 'bought',
  category: 'other',
  locationId: null,
  level: 'full',
  pct: 100,
  count: null,
  sizeQty: null,
  sizeUnit: null,
  boughtOn: dmy(today()),
  expiresOn: '',
  opened: false,
  openedOn: null,
  openLife: null,
  note: '',
});

/** A form that opens with a name in it (Add another, Add from Search) guesses the category, and so the place, as typing does. */
const started = (name: string): Form => {
  const guess = matchCategory(name);
  return guess ? { ...blank(name), category: guess, openLife: categoryById(guess).openLifeDays } : blank(name);
};

const NO_LIMIT = -1;
const EDITING = { title: 'Edit item' };

/** Day-first, as people here type dates (the form reads ISO too). */
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** Further out than this is almost certainly a typo (01/01/2099). */
const MAX_DAYS = 15 * 366;

export default function AddScreen() {
  useTheme();
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: recent } = useDbQuery((d) => recentNames(d, 8), [], [] as NameSuggestion[]);
  const [f, setF] = useState<Form>(() => started(params.name ?? ''));
  const [lifeTouched, setLifeTouched] = useState(false);
  const [catTouched, setCatTouched] = useState(false); // once the user picks a category, typing no longer guesses it
  const [guessedDate, setGuessedDate] = useState(false); // a quick pick's date is a rough one, not the pack's
  const [allSpots, setAllSpots] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const editingId = params.id;
  const [showMore, setShowMore] = useState(!!editingId); // the quick path: name, place, dates, done
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));

  useEffect(() => {
    if (!editingId) return;
    getStock(db, editingId).then((s) => {
      if (!s) return;
      setF({
        name: s.name,
        kind: s.kind,
        category: s.category,
        locationId: s.location_id,
        level: s.level,
        pct: s.pct ?? pctFromLevel(s.level),
        count: s.count,
        sizeQty: s.size_qty,
        sizeUnit: s.size_unit,
        boughtOn: dmy(s.bought_on),
        expiresOn: s.expires_on ? dmy(s.expires_on) : '',
        opened: !!s.opened_on,
        openedOn: s.opened_on,
        openLife: s.open_life_days,
        note: s.note ?? '',
      });
      setLifeTouched(true);
      setLoaded(true);
    });
  }, [db, editingId]);

  const want = (f.kind === 'bought' && f.category === 'produce' && matchStorage(f.name)) || categoryById(f.category).storage; // aloo and pyaaz live in the basket
  const locationId = (locs.some((l) => l.id === f.locationId) ? f.locationId : null) ?? (locs.find((l) => l.storage === want) ?? locs[0])?.id ?? null;

  const pickCategory = (id: string) => {
    const c = categoryById(id);
    set({
      category: id,
      ...(lifeTouched ? {} : { openLife: c.openLifeDays }),
      ...(id === 'prep' ? { kind: 'prepped' as Kind } : {}),
    });
  };

  const t = today();
  const applyPreset = (p: Preset) => {
    setF((x) => ({
      ...x,
      name: p.name,
      category: p.category,
      kind: p.kind,
      openLife: p.openLife,
      expiresOn: p.expiresIn != null ? dmy(addDays(t, p.expiresIn)) : '',
      locationId: null,
    }));
    setLifeTouched(true);
    setCatTouched(true);
    setGuessedDate(p.expiresIn != null);
  };
  const applySuggestion = (s: NameSuggestion) => {
    set({ name: s.name, category: s.category, kind: s.kind, locationId: s.location_id ?? null, openLife: s.open_life_days, sizeQty: s.size_qty, sizeUnit: s.size_unit });
    setLifeTouched(true);
    setCatTouched(true);
    setNameFocused(false);
  };

  // had it before: the same place, pack and kind as last time
  const again = editingId ? undefined : params.name;
  const typed = useRef(false);
  useEffect(() => {
    if (!again) return;
    let alive = true;
    suggestNames(db, again)
      .then((old) => {
        const last = old.find((s) => s.name.toLowerCase() === again.toLowerCase());
        if (alive && last && !typed.current) applySuggestion(last);
      })
      .catch(() => {}); // the guess stands
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, again]);

  const bought = parseUserDate(f.boughtOn);
  const expires = f.expiresOn.trim() ? parseUserDate(f.expiresOn) : null;
  const openedOn = f.kind === 'bought' && f.opened ? f.openedOn ?? t : null;
  const preview = bought ? effectiveExpiry({ kind: f.kind, boughtOn: bought, expiresOn: expires, openedOn, openLifeDays: f.openLife }) : null;
  const previewDays = preview ? diffDays(t, preview) : null;

  const saving = useRef(false);
  const save = async () => {
    setError(null);
    const fail = (m: string) => (fx.error(), setError(m));
    if (!f.name.trim()) return fail('Give it a name, even a silly one.');
    if (!bought) return fail(`${f.kind === 'prepped' ? 'Made' : 'Bought'} date should look like 15/12/2026.`);
    if (bought > t) return fail(`${f.kind === 'prepped' ? 'Made' : 'Bought'} date is in the future. Check the day and year.`);
    if (f.expiresOn.trim() && !expires) return fail('That expiry date isn’t a real date. Try DD/MM/YYYY.');
    if (expires && diffDays(t, expires) > MAX_DAYS) return fail('That expiry date is more than 15 years away. Typo?');
    if (expires && diffDays(t, expires) < -2 * 366) return fail('That expiry date is years ago. Typo?');
    if (saving.current) return; // a double tap must not add it twice
    saving.current = true;
    const input: StockInput = {
      name: f.name,
      category: f.category,
      kind: f.kind,
      level: f.level,
      pct: f.level === 'na' ? null : f.pct,
      count: f.count,
      size_qty: f.sizeQty,
      size_unit: f.sizeUnit,
      bought_on: bought,
      expires_on: expires,
      opened_on: openedOn,
      open_life_days: f.openLife,
      location_id: locationId,
      note: f.note.trim() || null,
      added_by: me?.id ?? null,
    };
    shieldTaps(); // the next screen's buttons appear under the finger
    try {
      await persist(input);
    } catch (e) {
      saving.current = false; // only a failed save may be retried; after success this screen is leaving
      console.warn('[add]', e);
      fail('That didn’t save. Please try again.');
    }
  };
  const persist = async (input: StockInput) => {
    if (editingId) {
      await editStock(db, editingId, input, input, me?.id ?? null);
      fx.saved();
      toast('Saved!');
      router.back();
    } else {
      const id = await addStock(db, input, me?.id ?? null);
      keepData();
      fx.added();
      markAdded(id);
      const saved = await getStock(db, id).catch(() => null);
      if (saved) keepStock(saved); // its page opens with it, not blank
      toast(`Added to the stash: ${shortName(f.name.trim())}`, { food: { name: f.name, category: f.category } });
      router.replace(`/item/${id}`);
    }
  };

  const showQuick = !editingId && !f.name.trim();
  const presets = PRESETS.filter((p) => p.kind === f.kind);
  const lifeStops = f.kind === 'prepped' ? LIFE_STOPS : ([NO_LIMIT, ...LIFE_STOPS] as const);
  const lifeValue = f.openLife == null ? (f.kind === 'prepped' ? 0 : NO_LIMIT) : nearestStop(f.openLife);

  return (
    <Screen>
      {editingId ? <Stack.Screen options={EDITING} /> : null}
      <Segmented<Kind>
        value={f.kind}
        onChange={(k) => (k === 'prepped' ? pickCategory('prep') : set({ kind: 'bought', category: f.category === 'prep' ? 'other' : f.category }))}
        options={[
          { value: 'bought', label: 'Bought it', icon: 'cart' },
          { value: 'prepped', label: 'Made it', icon: 'prep' },
        ]}
      />

      {showQuick ? (
        <Appear>
          <Card style={{ gap: 8 }}>
            <T weight="bold">Quick picks</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {presets.map((p) => (
                <Squish
                  key={p.name}
                  onPress={() => applyPreset(p)}
                  sfx="select"
                  scaleTo={0.94}
                  style={{ flexGrow: 1, flexBasis: 74, maxWidth: 92, alignItems: 'center', paddingVertical: 6, borderRadius: 14, backgroundColor: C.bg, borderWidth: 2, borderColor: C.line }}
                >
                  <ItemIcon name={p.name} category={p.category} size={38} />
                  <T size={12} numberOfLines={1}>
                    {p.name}
                  </T>
                </Squish>
              ))}
            </View>
            {recent.length ? (
              <>
                <T weight="bold" style={{ marginTop: 4 }}>
                  Add again
                </T>
                <ChipRow scroll>
                  {recent.map((r) => (
                    <Chip key={r.name} label={r.name} food={r} onPress={() => applySuggestion(r)} />
                  ))}
                </ChipRow>
              </>
            ) : null}
          </Card>
        </Appear>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <View style={{ marginBottom: 14 }}>
          <ItemIcon name={f.name} category={f.category} size={46} />
        </View>
        <View style={{ flex: 1 }}>
      <Field
        label="What is it?"
        placeholder={f.kind === 'prepped' ? 'e.g. Rajma, chopped onions' : 'e.g. Amul butter 500 g'}
        value={f.name}
        onChangeText={(name) => {
          typed.current = true;
          // guess the category (and so the place: dairy → fridge) from the name, until the user picks one
          const guess = !catTouched && !editingId && f.kind === 'bought' ? matchCategory(name) : null;
          if (guess && guess !== f.category) {
            const c = categoryById(guess);
            set({ name, category: guess, ...(lifeTouched ? {} : { openLife: c.openLifeDays }) });
          } else set({ name });
        }}
        onFocus={() => setNameFocused(true)}
      />
        </View>
      </View>
      {nameFocused ? <Suggestions name={f.name} onPick={applySuggestion} /> : null}
      <Dupes name={f.name} editingId={editingId} coat={me?.coat ?? 'ginger'} />

      <Label>Category</Label>
      <ChipRow scroll>
        {CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            label={c.label}
            icon={c.id as IconName}
            selected={f.category === c.id}
            onPress={() => {
              setCatTouched(true);
              pickCategory(c.id);
            }}
          />
        ))}
      </ChipRow>

      <Label>Where does it live?</Label>
      <ChipRow>
        {/* the main spots (plus the chosen one); every shelf and drawer after "More spots" */}
        {locs
          .filter((l) => allSpots || !l.parent_id || l.id === locationId)
          .map((l) => (
            <Chip key={l.id} label={l.parent_id ? l.path : l.name} icon={l.parent_id ? undefined : /store/i.test(l.name) ? 'storeroom' : l.storage} selected={locationId === l.id} color={C.lavender} onPress={() => set({ locationId: l.id })} />
          ))}
        {!allSpots && locs.some((l) => l.parent_id) ? <Chip label="More spots…" onPress={() => setAllSpots(true)} /> : null}
      </ChipRow>

      <Label>{f.kind === 'prepped' ? 'Made on' : 'Bought on'}</Label>
      <ChipRow>
        <Chip label="Today" selected={bought === t} onPress={() => set({ boughtOn: dmy(t) })} />
        <Chip label="Yesterday" selected={bought === addDays(t, -1)} onPress={() => set({ boughtOn: dmy(addDays(t, -1)) })} />
        <Chip label="2 days ago" selected={bought === addDays(t, -2)} onPress={() => set({ boughtOn: dmy(addDays(t, -2)) })} />
      </ChipRow>
      <Field label="" accessibilityLabel={f.kind === 'prepped' ? 'Made on' : 'Bought on'} value={f.boughtOn} onChangeText={(boughtOn) => set({ boughtOn })} hint={bought ? formatDate(bought) : 'DD/MM/YYYY'} />

      {f.kind === 'bought' ? (
        <>
          <Label>Best before / use by (from the pack)</Label>
          <ChipRow>
            <Chip label="No date" color={C.lavender} selected={!f.expiresOn.trim()} onPress={() => (set({ expiresOn: '' }), setGuessedDate(false))} />
            {[
              ['+3 days', addDays(t, 3)],
              ['+1 week', addDays(t, 7)],
              ['+1 month', addMonths(t, 1)],
              ['+3 months', addMonths(t, 3)],
              ['+6 months', addMonths(t, 6)],
              ['+1 year', addMonths(t, 12)],
            ].map(([label, d]) => (
              <Chip key={label} label={label} selected={expires === d} onPress={() => (set({ expiresOn: dmy(d) }), setGuessedDate(false))} />
            ))}
          </ChipRow>
          <Field
            label=""
            accessibilityLabel="Best before date"
            placeholder="DD/MM/YYYY, or tap above"
            value={f.expiresOn}
            onChangeText={(expiresOn) => (set({ expiresOn }), setGuessedDate(false))}
            hint={
              !f.expiresOn.trim()
                ? 'Leave empty if there is no date.'
                : !expires
                  ? 'That isn’t a real date. Try DD/MM/YYYY.'
                  : diffDays(t, expires) > MAX_DAYS
                    ? 'That’s more than 15 years away. Typo?'
                    : diffDays(t, expires) < -2 * 366
                      ? 'That’s years ago. Typo?'
                    : diffDays(t, expires) < 0
                      ? `${formatDate(expires)} · already past. Typo, or adding something gone off?`
                      : `${formatDate(expires)} · ${describeDaysLeft(diffDays(t, expires))}${guessedDate ? '. Our guess: check the pack.' : ''}`
            }
          />
          <Card>
            <Toggle label="Already opened" icon="open" value={f.opened} onChange={(opened) => set({ opened })} />
          </Card>
        </>
      ) : null}

      {showMore ? (
        <>
      <Label>How much is there?</Label>
      <Card style={{ gap: 14 }}>
        <SizePicker key={loaded ? 'loaded' : 'init'} category={f.category} qty={f.sizeQty} unit={f.sizeUnit} onChange={(sizeQty, sizeUnit) => set({ sizeQty, sizeUnit })} />
        <AmountPicker level={f.level} pct={f.pct} onChange={(level, pct) => set({ level, pct })} />
        <Stepper label="How many? (eggs, cans…)" value={f.count} onChange={(count) => set({ count })} />
      </Card>

      <Label>{f.kind === 'prepped' ? 'How long does it keep?' : 'How long does it keep once opened?'}</Label>
      <Card style={{ gap: 4 }}>
        <PawSlider
          stops={lifeStops}
          value={lifeValue as (typeof lifeStops)[number]}
          onChange={(v) => {
            set({ openLife: v === NO_LIMIT ? null : v });
            setLifeTouched(true);
          }}
          label={(v) => describeLife(v === NO_LIMIT ? null : v, f.kind)}
          color={C.peachDeep}
          ends={[f.kind === 'prepped' ? 'Same day' : 'No limit', '1 year']}
        />
        <T size={12} color={C.inkSoft}>
          Filled in from the category as a rough guide. Check the pack.
        </T>
      </Card>

      <Field label="Note (optional)" placeholder="e.g. for Sunday's biryani" value={f.note} onChangeText={(note) => set({ note })} />
        </>
      ) : (
        <Chip label="More details: amount, pack size, count, how long it keeps, note" icon="more" onPress={() => setShowMore(true)} />
      )}

      <Card style={{ backgroundColor: C.peach, borderColor: C.ink, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <CatFace coat={me?.coat ?? 'ginger'} mood={previewDays == null ? 'neutral' : moodFor(freshnessOf(previewDays))} size={56} />
        <T weight="bold" style={{ flex: 1 }}>
          {f.expiresOn.trim() && !expires
            ? 'Fix the date above and I’ll work out the eat-by.'
            : preview
              ? `Eat by ${formatDate(preview)} (${describeDaysLeft(previewDays)})`
              : 'No eat-by date yet. That’s fine for staples.'}
        </T>
      </Card>

      {error ? (
        <T color={C.danger} weight="medium">
          {error}
        </T>
      ) : null}
      <Button label={editingId ? 'Save changes' : 'Add it'} icon="done" onPress={save} sfx="none" />
    </Screen>
  );
}

function Label({ children }: { children: string }) {
  return (
    <View style={{ marginTop: 6 }}>
      <T weight="medium" size={14} color={C.inkSoft}>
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
    <Card style={{ marginTop: -8, paddingVertical: 4 }}>
      {suggestions.map((s) => (
        <Squish key={s.name} onPress={() => onPick(s)} sfx="select" scaleTo={0.98}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
            <ItemIcon name={s.name} category={s.category} size={28} />
            <T>{s.name}</T>
          </View>
        </Squish>
      ))}
    </Card>
  );
}

/** The "you already have this" note. */
function Dupes({ name, editingId, coat }: { name: string; editingId?: string; coat: string }) {
  const router = useRouter();
  const { data: dupes } = useDbQuery((d) => findSameName(d, name, editingId), [name, editingId], [] as StockView[]);
  if (!dupes.length) return null;
  return (
    <Appear>
      <Card style={{ backgroundColor: C.butter, gap: 4, flexDirection: 'row', alignItems: 'center' }}>
        <CatFace coat={coat} mood="smug" size={54} />
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="bold">Psst, you already have {dupes.length === 1 ? 'one' : dupes.length}:</T>
          {dupes.map((d) => (
            <T key={d.id} size={14} onPress={() => (keepStock(d), router.push(`/item/${d.id}`))}>
              {d.location_path ?? 'somewhere'} · {amountLabel(d.level, d.pct).toLowerCase()} · {describeDaysLeft(d.days_left)}
            </T>
          ))}
        </View>
      </Card>
    </Appear>
  );
}
