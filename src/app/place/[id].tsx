import { useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { deleteLocation, listInLocation, listLocations, renameLocation, type Location, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { STORAGE_INFO } from '@/domain/categories';
import { Button, Card, Empty, Field, Screen, StockRowCard, T } from '@/ui/components';
import { C } from '@/ui/theme';

export default function Place() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: items, loading } = useDbQuery((d) => listInLocation(d, id), [id], [] as StockView[]);
  const loc = locs.find((l) => l.id === id);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <Screen>
      <Stack.Screen options={{ title: loc?.path ?? '' }} />
      {loc ? (
        <T size={14} color={C.inkSoft}>
          {STORAGE_INFO[loc.storage].emoji} {STORAGE_INFO[loc.storage].nickname}
        </T>
      ) : null}
      {!loading && items.length === 0 ? <Empty title="Empty spot" subtitle="A cat could nap here." coat="midnight" /> : null}
      {items.map((i) => (
        <StockRowCard key={i.id} item={i} />
      ))}

      <View style={{ height: 16 }} />
      {editing ? (
        <Card>
          <Field label="Rename" value={name} onChangeText={setName} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              small
              label="Save"
              disabled={!name.trim()}
              onPress={async () => {
                await renameLocation(db, id, name);
                setEditing(false);
              }}
            />
            <Button small label="Cancel" color="#fff" textColor={C.ink} onPress={() => setEditing(false)} />
          </View>
        </Card>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            small
            label="Rename"
            color="#fff"
            textColor={C.ink}
            onPress={() => {
              setName(loc?.name ?? '');
              setEditing(true);
            }}
          />
          <Button
            small
            label="Remove spot"
            color={C.rose}
            textColor={C.ink}
            onPress={async () => {
              const ok = await deleteLocation(db, id);
              if (ok) router.back();
              else setMsg('Move or finish the items here first.');
            }}
          />
        </View>
      )}
      {msg ? <T color={C.danger}>{msg}</T> : null}
    </Screen>
  );
}
