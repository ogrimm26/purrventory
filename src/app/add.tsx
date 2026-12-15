import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  addStock,
  editStock,
  findSameName,
  getStock,
  listLocations,
  suggestNames,
  type Location,
  type NameSuggestion,
  type StockInput,
  type StockView,
} from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { CATEGORIES, categoryById, LEVELS, type Level } from '@/domain/categories';
import {
  addDays,
  addMonths,
  describeDaysLeft,
  effectiveExpiry,
  diffDays,
  formatDate,
  parseUserDate,
  today,
  type Kind,
} from '@/domain/expiry';
import { Button, Card, Chip, ChipRow, Field, Screen, T } from '@/ui/components';
import { useMe } from '@/ui/useMe';
import { C } from '@/ui/theme';

interface Form {
  name: string;
  kind: Kind;
  category: string;
  locationId: string | null;
  level: Level;
  count: string;
  boughtOn: string; // as typed
  expiresOn: string;
  opened: boolean;
  openedOn: string | null;
  openLife: string;
  note: string;
}

const blank = (name = ''): Form => ({
  name,
  kind: 'bought',
  category: 'other',
  locationId: null,
  level: 'full',
  count: '',
  boughtOn: today(),
  expiresOn: '',
  opened: false,
  openedOn: null,
  openLife: '',
  note: '',
});

export default function AddScreen() {
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const [f, setF] = useState<Form>(blank(params.name ?? ''));
  const [touched, setTouched] = useState({ location: false, openLife: false });
  const [nameFocused, setNameFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editingId = params.id;
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));

  // Load existing item when editing.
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
        count: s.count != null ? String(s.count) : '',
        boughtOn: s.bought_on,
        expiresOn: s.expires_on ?? '',
        opened: !!s.opened_on,
        openedOn: s.opened_on,
        openLife: s.open_life_days != null ? String(s.open_life_days) : '',
        note: s.note ?? '',
      });
      setTouched({ location: true, openLife: true });
    });
  }, [db, editingId]);

  // Default location: first spot matching the category's storage.
  useEffect(() => {
    if (touched.location || locs.length === 0) return;
    const want = categoryById(f.category).storage;
    const match = locs.find((l) => l.storage === want) ?? locs[0];
    setF((x) => ({ ...x, locationId: match.id }));
  }, [f.category, locs, touched.location]);

  const { data: suggestions } = useDbQuery((d) => suggestNames(d, f.name), [f.name], [] as NameSuggestion[]);
  const { data: dupes } = useDbQuery((d) => findSameName(d, f.name, editingId), [f.name, editingId], [] as StockView[]);

  const pickCategory = (id: string) => {
    const c = categoryById(id);
    set({
      category: id,
      ...(touched.openLife ? {} : { openLife: c.openLifeDays != null ? String(c.openLifeDays) : '' }),
      ...(id === 'prep' ? { kind: 'prepped' as Kind } : {}),
    });
  };

  const applySuggestion = (s: NameSuggestion) => {
    set({
      name: s.name,
      category: s.category,
      kind: s.kind,
      locationId: s.location_id ?? f.locationId,
      openLife: s.open_life_days != null ? String(s.open_life_days) : f.openLife,
    });
    setTouched({ location: !!s.location_id, openLife: s.open_life_days != null });
    setNameFocused(false);
  };

  const t = today();
  const bought = parseUserDate(f.boughtOn);
  const expires = f.expiresOn.trim() ? parseUserDate(f.expiresOn) : null;
  const openLife = f.openLife.trim() ? Number(f.openLife) : null;
  const openedOn = f.kind === 'bought' && f.opened ? f.openedOn ?? t : null;
  const preview = useMemo(
    () => (bought ? effectiveExpiry({ kind: f.kind, boughtOn: bought, expiresOn: expires, openedOn, openLifeDays: openLife }) : null),
    [bought, expires, openedOn, openLife, f.kind],
  );

  const save = async () => {
    setError(null);
    if (!f.name.trim()) return setError('Give it a name, even a silly one.');
    if (!bought) return setError(`${f.kind === 'prepped' ? 'Made' : 'Bought'} date should look like 15/12/2026.`);
    if (f.expiresOn.trim() && !expires) return setError('Expiry date should look like 15/12/2026.');
    if (openLife != null && (!Number.isInteger(openLife) || openLife < 0)) return setError('"Good for" should be a whole number of days.');
    const count = f.count.trim() ? Number(f.count) : null;
    if (count != null && (!Number.isInteger(count) || count < 0)) return setError('Count should be a whole number.');
    const input: StockInput = {
      name: f.name,
      category: f.category,
      kind: f.kind,
      level: f.level,
      count,
      bought_on: bought,
      expires_on: expires,
      opened_on: openedOn,
      open_life_days: openLife,
      location_id: f.locationId,
      note: f.note.trim() || null,
      added_by: me?.id ?? null,
    };
    if (editingId) {
      await editStock(db, editingId, input, me?.id ?? null);
      router.back();
    } else {
      const id = await addStock(db, input, me?.id ?? null);
      router.replace(`/item/${id}`);
    }
  };

  const showSuggestions = nameFocused && suggestions.length > 0 && !(suggestions.length === 1 && suggestions[0].name === f.name);

  return (
    <Screen>
      <Stack.Screen options={{ title: editingId ? 'Edit item' : 'Add to the stash' }} />
      <ChipRow>
        <Chip label="🛒 Bought it" selected={f.kind === 'bought'} onPress={() => set({ kind: 'bought' })} />
        <Chip label="🍳 Made it (prep / leftovers)" selected={f.kind === 'prepped'} onPress={() => pickCategory('prep')} />
      </ChipRow>

      <Field
        label="What is it?"
        placeholder={f.kind === 'prepped' ? 'e.g. Rajma, chopped onions' : 'e.g. Amul butter 500 g'}
        value={f.name}
        onChangeText={(name) => set({ name })}
        onFocus={() => setNameFocused(true)}
        autoFocus={!editingId}
      />
      {showSuggestions ? (
        <Card style={{ marginTop: -10, paddingVertical: 4 }}>
          {suggestions.map((s) => (
            <Pressable key={s.name} onPress={() => applySuggestion(s)} style={{ paddingVertical: 8 }}>
              <T>
                {categoryById(s.category).emoji} {s.name}
              </T>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {dupes.length > 0 ? (
        <Card style={{ backgroundColor: C.butter, gap: 4 }}>
          <T weight="bold">😼 Psst — you already have {dupes.length === 1 ? 'one' : dupes.length}:</T>
          {dupes.map((d) => (
            <T key={d.id} size={14} onPress={() => router.push(`/item/${d.id}`)}>
              • {d.location_path ?? 'somewhere'} · {d.level === 'full' ? 'full' : d.level === 'out' ? 'almost gone' : d.level} · {describeDaysLeft(d.days_left)}
            </T>
          ))}
        </Card>
      ) : null}

      <Label>Category</Label>
      <ChipRow>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} label={`${c.emoji} ${c.label}`} selected={f.category === c.id} onPress={() => pickCategory(c.id)} />
        ))}
      </ChipRow>

      <Label>Where does it live?</Label>
      <ChipRow>
        {locs.map((l) => (
          <Chip
            key={l.id}
            label={l.parent_id ? l.path : l.name}
            selected={f.locationId === l.id}
            color={C.lavender}
            onPress={() => {
              set({ locationId: l.id });
              setTouched((x) => ({ ...x, location: true }));
            }}
          />
        ))}
      </ChipRow>

      <Label>How much?</Label>
      <ChipRow>
        {LEVELS.map((l) => (
          <Chip key={l.id} label={`${l.emoji} ${l.label}`} selected={f.level === l.id} color={C.mint} onPress={() => set({ level: l.id })} />
        ))}
      </ChipRow>
      <Field label="Count (optional — eggs, cans…)" keyboardType="number-pad" value={f.count} onChangeText={(count) => set({ count })} style={{ width: 120 }} />

      <Field
        label={f.kind === 'prepped' ? 'Made on' : 'Bought on'}
        value={f.boughtOn}
        onChangeText={(boughtOn) => set({ boughtOn })}
        hint={bought ? formatDate(bought) : 'DD/MM/YYYY'}
      />
      <ChipRow>
        <Chip label="Today" selected={bought === t} onPress={() => set({ boughtOn: t })} />
        <Chip label="Yesterday" selected={bought === addDays(t, -1)} onPress={() => set({ boughtOn: addDays(t, -1) })} />
      </ChipRow>

      {f.kind === 'bought' ? (
        <>
          <Field
            label="Best before / use by (from the pack)"
            placeholder="DD/MM/YYYY, or tap below"
            value={f.expiresOn}
            onChangeText={(expiresOn) => set({ expiresOn })}
            hint={expires ? `${formatDate(expires)} · ${describeDaysLeft(diffDays(t, expires))}` : 'Leave empty if there is no date.'}
            style={{ marginTop: 6 }}
          />
          <ChipRow>
            {[
              ['+3 days', addDays(t, 3)],
              ['+1 week', addDays(t, 7)],
              ['+1 month', addMonths(t, 1)],
              ['+3 months', addMonths(t, 3)],
              ['+6 months', addMonths(t, 6)],
              ['+1 year', addMonths(t, 12)],
            ].map(([label, d]) => (
              <Chip key={label} label={label} selected={expires === d} onPress={() => set({ expiresOn: d })} />
            ))}
            {f.expiresOn ? <Chip label="✕ No date" onPress={() => set({ expiresOn: '' })} /> : null}
          </ChipRow>
          <Label>Already opened?</Label>
          <ChipRow>
            <Chip label="Sealed" selected={!f.opened} onPress={() => set({ opened: false })} />
            <Chip label={`Opened${f.openedOn && f.openedOn !== t ? ` ${formatDate(f.openedOn)}` : ' today'}`} selected={f.opened} onPress={() => set({ opened: true })} />
          </ChipRow>
        </>
      ) : null}

      <Field
        label={f.kind === 'prepped' ? 'Good for how many days?' : 'Good for how many days once opened?'}
        keyboardType="number-pad"
        value={f.openLife}
        onChangeText={(openLife) => {
          set({ openLife });
          setTouched((x) => ({ ...x, openLife: true }));
        }}
        hint="A rough default is filled in from the category — check the pack and adjust."
        style={{ width: 120, marginTop: 6 }}
      />

      <Field label="Note (optional)" placeholder="e.g. for Sunday's biryani" value={f.note} onChangeText={(note) => set({ note })} />

      <Card style={{ backgroundColor: C.peach, borderColor: C.ink }}>
        <T weight="bold">
          {preview ? `Eat by ${formatDate(preview)} (${describeDaysLeft(diffDays(t, preview))})` : 'No eat-by date yet — that’s fine for staples.'}
        </T>
      </Card>

      {error ? <T color={C.danger}>{error}</T> : null}
      <Button label={editingId ? 'Save changes' : 'Add it 🐾'} onPress={save} />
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
