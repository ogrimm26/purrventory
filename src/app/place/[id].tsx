import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { deleteLocation, listInLocation, listLocations, renameLocation, type Location, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { STORAGE_INFO } from '@/domain/categories';
import { Button, Card, Empty, Field, PlaceDisc, Screen, StockRowCard, T } from '@/ui/components';
import { fx } from '@/ui/feedback';
import { openItemSheet, toast } from '@/ui/overlay';
import { WithTabBar } from '@/ui/QuickBar';
import { Cell } from '@/ui/Reflow';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

export default function Place() {
  useTheme();
  const { id, loose } = useLocalSearchParams<{ id: string; loose?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: locs } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: all, loading } = useDbQuery((d) => listInLocation(d, id), [id], [] as StockView[]);
  // from a "Loose in the fridge" row: only what's in the area itself, not on its shelves
  const items = loose ? all.filter((i) => i.location_id === id) : all;
  const loc = locs.find((l) => l.id === id);
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false); // removing takes a second tap: it has no Undo
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  const [name, setName] = useState('');

  return (
    <WithTabBar>
      <Screen>
        <Stack.Screen options={{ title: loc ? (loose ? `${loc.path} · loose` : loc.path) : '' }} />
        {loc ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PlaceDisc name={loc.name} storage={loc.storage} size={40} />
            <T size={15} color={C.inkSoft}>
              {STORAGE_INFO[loc.storage].nickname}
            </T>
          </View>
        ) : null}
        {!loading && items.length === 0 ? <Empty title="Empty spot" subtitle="A cat could nap here." coat="midnight" /> : null}
        <View>
          {items.map((i, k) => (
            <Cell key={i.id}>
              <StockRowCard item={i} index={k} onLongPress={openItemSheet} />
            </Cell>
          ))}
        </View>

        <View style={{ height: 16 }} />
        {editing ? (
          <Card>
            <Field label="Rename" value={name} onChangeText={setName} autoFocus />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                small
                label="Save"
                disabled={!name.trim()}
                sfx="none"
                onPress={async () => {
                  await renameLocation(db, id, name);
                  fx.saved();
                  setEditing(false);
                }}
              />
              <Button small label="Cancel" variant="ghost" onPress={() => setEditing(false)} />
            </View>
          </Card>
        ) : loose ? null : (
          // the "loose" view isn't a spot of its own: no renaming or removing the whole area from here
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              small
              label="Rename"
              icon="edit"
              variant="ghost"
              onPress={() => {
                setName(loc?.name ?? '');
                setEditing(true);
              }}
            />
            <Button
              small
              label={sure ? 'Tap again to remove' : 'Remove this place'}
              icon="trash"
              color={C.rose}
              textColor={C.ink}
              sfx="none"
              onPress={async () => {
                if (items.length === 0 && !sure) return (fx.select(), setSure(true));
                const ok = await deleteLocation(db, id);
                if (ok) {
                  fx.saved();
                  toast('Place removed.', { icon: 'trash' });
                  router.back();
                } else {
                  fx.error();
                  toast('Move or finish the items here first.', { mood: 'smug' });
                }
              }}
            />
          </View>
        )}
      </Screen>
    </WithTabBar>
  );
}
