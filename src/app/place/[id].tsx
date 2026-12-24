import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { deleteLocation, listActive, listInLocation, listLocations, renameLocation, type Location, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { Button, Card, Empty, Field, PlaceDisc, placeNickname, Screen, shieldTaps, StockRowCard, T } from '@/ui/components';
import { fx } from '@/ui/feedback';
import { notSaved, openItemSheet, toast } from '@/ui/overlay';
import { WithTabBar } from '@/ui/QuickBar';
import { Cell } from '@/ui/Reflow';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

export default function Place() {
  useTheme();
  const { id, loose } = useLocalSearchParams<{ id: string; loose?: string }>();
  const none = id === 'none'; // from Places: things whose place was removed
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: locs, loading: finding } = useDbQuery(listLocations, [], [] as Location[]);
  const { data: all, loading } = useDbQuery(async (d) => (none ? (await listActive(d)).filter((i) => !i.location_id) : listInLocation(d, id)), [id], [] as StockView[]);
  // from a "Loose in the fridge" row: only what's in the area itself, not on its shelves
  const items = loose ? all.filter((i) => i.location_id === id) : all;
  const loc = locs.find((l) => l.id === id);
  const nickname = loc ? placeNickname(loc) : null;
  const [editing, setEditing] = useState(false);
  const [left, setLeft] = useState(false); // removed here a moment ago: the page is on its way out
  const [sure, setSure] = useState(false); // removing takes a second tap: it has no Undo
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  const [name, setName] = useState('');

  const saving = useRef(false);
  /** One write at a time, and a failed one says so. */
  const once = async (fn: () => Promise<void>) => {
    if (saving.current) return;
    saving.current = true;
    try {
      await fn();
    } catch (e) {
      setLeft(false);
      notSaved(e);
    } finally {
      saving.current = false;
    }
  };
  const rename = () =>
    once(async () => {
      await renameLocation(db, id, name);
      fx.saved();
      setEditing(false);
    });
  const remove = () => {
    if (items.length === 0 && !sure) return (fx.select(), setSure(true));
    return once(async () => {
      setLeft(true);
      if (await deleteLocation(db, id)) {
        fx.saved();
        toast('Place removed.', { icon: 'trash' });
        if (router.canGoBack()) router.back();
        else router.replace('/places');
      } else {
        setLeft(false);
        fx.error();
        toast('Move or finish the items here first.', { mood: 'smug' });
      }
    });
  };

  return (
    <WithTabBar>
      <Screen>
        <Stack.Screen options={{ title: none ? 'No place yet' : loc ? (loose ? `${loc.path} · loose` : loc.path) : '' }} />
        {loc ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PlaceDisc name={loc.name} storage={loc.storage} size={40} />
            <T size={15} color={C.inkSoft} style={{ flex: 1 }}>
              {nickname ?? loc.name}
            </T>
          </View>
        ) : null}
        {none && items.length ? <T color={C.inkSoft}>Open one and tap “Move it somewhere”.</T> : null}
        {loading || finding || left || items.length ? null : none ? (
          <Empty title="Everything has a place" subtitle="Nothing is lost. The cats checked." coat="midnight" />
        ) : loc ? (
          <Empty title="Empty spot" subtitle="A cat could nap here." coat="midnight">
            <Button
              label="Add something here"
              icon="more"
              style={{ marginTop: 10 }}
              onPress={() => {
                shieldTaps(350);
                router.push({ pathname: '/add', params: { place: id } });
              }}
            />
          </Empty>
        ) : (
          <Empty title="This place is gone" subtitle="It was removed. Anything left in it is under No place yet on the Places tab." coat="midnight" />
        )}
        <View>
          {items.map((i, k) => (
            <Cell key={i.id}>
              <StockRowCard item={i} index={k} onLongPress={openItemSheet} />
            </Cell>
          ))}
        </View>

        <View style={{ height: 16 }} />
        {!loc || loose ? null /* the "loose" view isn't a spot of its own: no renaming or removing the whole area from here */ : editing ? (
          <Card>
            <Field label="Rename" maxLength={80} accessibilityLabel="New name" value={name} onChangeText={setName} autoFocus />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small label="Save" disabled={!name.trim()} sfx="none" onPress={rename} />
              <Button small label="Cancel" variant="ghost" onPress={() => setEditing(false)} />
            </View>
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button
              small
              label="Rename"
              icon="edit"
              variant="ghost"
              onPress={() => {
                setName(loc.name);
                setEditing(true);
              }}
            />
            <Button small label={sure ? 'Tap again to remove' : 'Remove this place'} icon="trash" variant="ghost" color={sure ? C.rose : undefined} sfx="none" onPress={remove} />
          </View>
        )}
      </Screen>
    </WithTabBar>
  );
}
