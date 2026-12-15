import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { addLocation, countByLocation, listLocations, type Location } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { STORAGE_INFO, type Storage } from '@/domain/categories';
import { Button, Card, Chip, ChipRow, Field, Screen, SectionTitle, T } from '@/ui/components';
import { C } from '@/ui/theme';

export default function Places() {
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

  return (
    <Screen>
      {parents.map((p) => (
        <Card key={p.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable style={{ flex: 1 }} onPress={() => router.push(`/place/${p.id}`)}>
              <T weight="bold" size={18}>
                {STORAGE_INFO[p.storage].emoji} {p.name}
              </T>
              <T size={13} color={C.inkSoft}>
                {STORAGE_INFO[p.storage].nickname}
              </T>
            </Pressable>
            <Count n={total(p)} />
          </View>
          {locs
            .filter((c) => c.parent_id === p.id)
            .map((c) => (
              <Pressable
                key={c.id}
                onPress={() => router.push(`/place/${c.id}`)}
                style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 12, paddingVertical: 6 }}
              >
                <T>└ {c.name}</T>
                <Count n={counts[c.id] ?? 0} small />
              </Pressable>
            ))}
        </Card>
      ))}

      <SectionTitle>New hiding spot</SectionTitle>
      <Card>
        <Field label="Name" placeholder="e.g. Bottom drawer, Masala dabba" value={name} onChangeText={setName} />
        <T size={14} color={C.inkSoft} style={{ marginBottom: 6 }}>
          Inside…
        </T>
        <ChipRow>
          <Chip label="Nowhere (new area)" selected={parent === null} onPress={() => setParent(null)} />
          {parents.map((p) => (
            <Chip
              key={p.id}
              label={p.name}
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
            <T size={14} color={C.inkSoft} style={{ marginVertical: 6 }}>
              Kind of storage
            </T>
            <ChipRow>
              {(Object.keys(STORAGE_INFO) as Storage[]).map((s) => (
                <Chip key={s} label={`${STORAGE_INFO[s].emoji} ${STORAGE_INFO[s].label}`} selected={storage === s} onPress={() => setStorage(s)} />
              ))}
            </ChipRow>
          </>
        ) : null}
        <Button
          label="Add spot"
          style={{ marginTop: 14 }}
          disabled={!name.trim()}
          onPress={async () => {
            await addLocation(db, name, storage, parent);
            setName('');
          }}
        />
      </Card>
    </Screen>
  );
}

function Count({ n, small }: { n: number; small?: boolean }) {
  return (
    <View style={{ backgroundColor: n ? C.peach : C.bg, borderRadius: 999, paddingHorizontal: small ? 8 : 12, paddingVertical: small ? 2 : 6 }}>
      <T weight="bold" size={small ? 13 : 15}>
        {n}
      </T>
    </View>
  );
}
