import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { addLocation, countByLocation, listLocations, type Location } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { STORAGE_INFO, type Storage } from '@/domain/categories';
import { Appear, Button, Card, Chip, ChipRow, Field, Icon, PlaceArt, placeNickname, Screen, SectionTitle, shieldTaps, Squish, T } from '@/ui/components';
import { Segmented } from '@/ui/controls';
import { fx } from '@/ui/feedback';
import { notSaved, shortName, toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { placeKind } from '@/ui/placeArt';
import { C, placeTint, R, roomStyle } from '@/ui/theme';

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
    <Screen room="places">
      {counts[''] ? (
        <Appear>
          <Card style={{ backgroundColor: C.butter, borderColor: C.edgeButter }} onPress={() => open('none')}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 56, alignItems: 'center' }}>
                <Icon name="pin" size={48} />
              </View>
              <View style={{ flex: 1 }}>
                <T weight="bold" size={18}>
                  No place yet
                </T>
                <T size={13} color={C.inkSoft}>
                  Their old place was removed. Give them a new one.
                </T>
              </View>
              <Count n={counts['']} edge={C.edgeButter} />
            </View>
          </Card>
        </Appear>
      ) : null}
      {parents.map((p, k) => {
        const [tint, edge] = placeTint(placeKind(p));
        const inside = locs.some((c) => c.parent_id === p.id);
        const round = R.md - 2; // inside the card's outline
        const foot = inside ? 0 : round;
        return (
          <Appear key={p.id} index={k}>
            <Card style={{ padding: 0, borderColor: edge }}>
              {/* the area's own colour, still while what's on it answers the press */}
              <View style={{ borderTopLeftRadius: round, borderTopRightRadius: round, borderBottomLeftRadius: foot, borderBottomRightRadius: foot, backgroundColor: tint, boxShadow: `inset 0px 2px 0px ${C.gloss}` }}>
                <Squish onPress={() => open(p.id)} scaleTo={0.98}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
                    <PlaceArt name={p.name} storage={p.storage} size={76} />
                    <View style={{ flex: 1 }}>
                      <T weight="bold" size={20}>
                        {p.name}
                      </T>
                      <T size={13} color={C.inkSoft}>
                        {placeNickname(p)}
                      </T>
                    </View>
                    <Count n={total(p)} edge={edge} />
                  </View>
                </Squish>
              </View>
              {/* things kept in the area itself, not on one of its shelves */}
              {(counts[p.id] ?? 0) > 0 && inside ? (
                <Squish onPress={() => open(p.id, true)} scaleTo={0.98}>
                  <View style={ROW}>
                    <Ledge color={edge} />
                    <T style={{ flex: 1 }}>{p.storage === 'counter' || p.storage === 'shelf' ? 'Loose on the' : 'Loose in the'} {p.name.toLowerCase()}</T>
                    <Count n={counts[p.id] ?? 0} small />
                  </View>
                </Squish>
              ) : null}
              {locs
                .filter((c) => c.parent_id === p.id)
                .map((c) => (
                  <Squish key={c.id} onPress={() => open(c.id)} scaleTo={0.98}>
                    <View style={ROW}>
                      <Ledge color={edge} />
                      <T style={{ flex: 1 }}>{c.name}</T>
                      <Count n={counts[c.id] ?? 0} small />
                    </View>
                  </Squish>
                ))}
            </Card>
          </Appear>
        );
      })}

      <SectionTitle icon="pin">Add a shelf, drawer or box</SectionTitle>
      <Card style={{ gap: 8, borderColor: roomStyle('places').edge }}>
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

const ROW = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 } as const;

/** A little shelf with something on it, in the area's colour: what a row stands for. */
function Ledge({ color }: { color: string }) {
  return (
    <View style={{ width: 22, alignItems: 'center' }}>
      <View style={{ width: 9, height: 8, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color, opacity: 0.55 }} />
      <View style={{ width: 22, height: 5, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}

/** How many things are there; the fuller the spot, the warmer the pill. `edge`: on an area's colour, a white one. */
function Count({ n, small, edge }: { n: number; small?: boolean; edge?: string }) {
  const bg = edge ? C.card : n === 0 ? C.track : n < 4 ? C.butter : C.peach;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, minWidth: small ? 30 : 42, alignItems: 'center', paddingHorizontal: small ? 9 : 10, paddingVertical: small ? 2 : 5, borderWidth: edge ? 2 : 0, borderColor: edge, boxShadow: edge ? `0px 2px 0px ${edge}` : undefined }}>
      <T weight="bold" size={small ? 14 : 18} color={n === 0 ? C.inkSoft : C.ink}>
        {n}
      </T>
    </View>
  );
}
