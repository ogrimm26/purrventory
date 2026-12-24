import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { addLocation, countByLocation, listLocations, type Location } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { STORAGE_INFO, type Storage } from '@/domain/categories';
import { Appear, Button, Card, Chip, ChipRow, Field, Icon, PlaceDisc, placeNickname, Screen, SectionTitle, shieldTaps, Squish, T } from '@/ui/components';
import { Segmented } from '@/ui/controls';
import { fx } from '@/ui/feedback';
import { notSaved, shortName, toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

export default function Places() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: counts } = useDbQuery(countByLocation, [], {} as Record<string, number>);
  const [name, setName] = useState('');
  const [parent, setParent] = useState<string | null>(null);
  const [storage, setStorage] = useState<Storage>('shelf');

  const total = (l: Location) =>
    (counts[l.id] ?? 0) + locs.filter((c) => c.parent_id === l.id).reduce((s, c) => s + (counts[c.id] ?? 0), 0);
  const parents = locs.filter((l) => !l.parent_id);

  const saving = useRef(false); // a double tap must not add it twice
  const add = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      await addLocation(db, name, storage, parent);
      fx.saved();
      toast(`New place: ${shortName(name.trim())}!`, { icon: 'pin' });
      setName('');
    } catch (e) {
      notSaved(e);
    } finally {
      saving.current = false;
    }
  };

  const open = (id: string, loose?: boolean) => {
    shieldTaps(350); // a double tap's second tap must not press something on the page it opens
    router.push({ pathname: '/place/[id]', params: loose ? { id, loose: '1' } : { id } });
  };

  return (
    <Screen style={{ paddingTop: 4 }}>
      {counts[''] ? (
        <Appear>
          <Card style={{ backgroundColor: C.butter }} onPress={() => open('none')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 46, alignItems: 'center' }}>
                <Icon name="pin" size={34} />
              </View>
              <View style={{ flex: 1 }}>
                <T weight="bold" size={18}>
                  No place yet
                </T>
                <T size={13} color={C.inkSoft}>
                  Their old place was removed. Give them a new one.
                </T>
              </View>
              <Count n={counts['']} />
            </View>
          </Card>
        </Appear>
      ) : null}
      {parents.map((p, k) => (
        <Appear key={p.id} index={k}>
          <Card style={{ gap: 4 }}>
            <Squish onPress={() => open(p.id)} scaleTo={0.98}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <PlaceDisc name={p.name} storage={p.storage} />
                <View style={{ flex: 1 }}>
                  <T weight="bold" size={18}>
                    {p.name}
                  </T>
                  <T size={13} color={C.inkSoft}>
                    {placeNickname(p)}
                  </T>
                </View>
                <Count n={total(p)} />
              </View>
            </Squish>
            {/* things kept in the area itself, not on one of its shelves */}
            {(counts[p.id] ?? 0) > 0 && locs.some((c) => c.parent_id === p.id) ? (
              <Squish onPress={() => open(p.id, true)} scaleTo={0.98}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 58, paddingVertical: 12 }}>
                  <T>{p.storage === 'counter' || p.storage === 'shelf' ? 'Loose on the' : 'Loose in the'} {p.name.toLowerCase()}</T>
                  <Count n={counts[p.id] ?? 0} small />
                </View>
              </Squish>
            ) : null}
            {locs
              .filter((c) => c.parent_id === p.id)
              .map((c) => (
                <Squish key={c.id} onPress={() => open(c.id)} scaleTo={0.98}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 58, paddingVertical: 12 }}>
                    <T>{c.name}</T>
                    <Count n={counts[c.id] ?? 0} small />
                  </View>
                </Squish>
              ))}
          </Card>
        </Appear>
      ))}

      <SectionTitle icon="pin">Add a shelf, drawer or box</SectionTitle>
      <Card style={{ gap: 8 }}>
        <Field label="Name" maxLength={80} placeholder="e.g. Bottom drawer, Masala dabba" value={name} onChangeText={setName} />
        <T size={14} color={C.inkSoft}>
          Is it inside another place?
        </T>
        <ChipRow>
          <Chip label="No, it’s separate" selected={parent === null} onPress={() => setParent(null)} />
          {parents.map((p) => (
            <Chip
              key={p.id}
              label={p.name}
              icon={/store/i.test(p.name) ? 'storeroom' : p.storage}
              selected={parent === p.id}
              onPress={() => {
                setParent(p.id);
                setStorage(p.storage);
              }}
            />
          ))}
        </ChipRow>
        {parent === null ? (
          <>
            <T size={14} color={C.inkSoft}>
              Kind of storage
            </T>
            <Segmented
              label="Kind of storage"
              value={storage}
              onChange={setStorage}
              options={(Object.keys(STORAGE_INFO) as Storage[]).map((s) => ({ value: s, label: STORAGE_INFO[s].label }))}
            />
          </>
        ) : null}
        <Button
          label="Add this place"
          icon="pin"
          style={{ marginTop: 6 }}
          disabled={!name.trim()}
          sfx="none"
          onPress={add}
        />
      </Card>
    </Screen>
  );
}

/** How many things are there; the fuller the spot, the warmer the pill. */
function Count({ n, small }: { n: number; small?: boolean }) {
  const bg = n === 0 ? C.track : n < 4 ? C.butter : C.peach;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, minWidth: small ? 28 : 34, alignItems: 'center', paddingHorizontal: small ? 8 : 12, paddingVertical: small ? 2 : 6 }}>
      <T weight="bold" size={small ? 13 : 15} color={n === 0 ? C.inkSoft : C.ink}>
        {n}
      </T>
    </View>
  );
}
