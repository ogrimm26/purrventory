import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { deleteLocation, listActive, listInLocation, listLocations, renameLocation, type Location, type StockView } from '@/db/repo';
import { useDbQuery } from '@/db/bus';
import { Button, Card, Empty, Field, PlaceDisc, placeNickname, shieldTaps, StockRowCard, T } from '@/ui/components';
import { useHouseholdCoats } from '@/ui/companions';
import { Enter } from '@/ui/Enter';
import { Page, Top } from '@/ui/PageTop';
import { Mascot } from '@/ui/SpriteCat';
import { placeTint, tintOf, type Tint } from '@/ui/tints';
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

  const coats = useHouseholdCoats();
  const tint: Tint = loc ? placeTint(loc) : 'lavender';
  const face = tintOf(tint)[0];
  const title = none ? 'No place yet' : loc ? (loose ? `${loc.path} · loose` : loc.path) : '';
  const header = useMemo(() => ({ title, headerStyle: { backgroundColor: face } }), [title, face]); // one object: a new one redraws the header each time
  const empty = !loading && !finding && !left && !items.length;

  return (
    <WithTabBar>
      <Stack.Screen options={header} />
      <Page tint={tint}>
        <Top tint={tint} beams={0.14} style={{ minHeight: 118 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {loc ? (
              <View style={{ borderRadius: 40, backgroundColor: C.card, padding: 5 }}>
                <PlaceDisc name={loc.name} storage={loc.storage} size={62} />
              </View>
            ) : null}
            <T weight={loc ? 'bold' : 'regular'} size={loc ? 22 : 16} style={{ flex: 1 }}>
              {loc ? nickname ?? loc.name : none && items.length ? 'Open one and tap “Move it somewhere”.' : ''}
            </T>
            {/* somebody keeps an eye on what is here */}
            {items.length ? (
              <View style={{ alignSelf: 'flex-end', marginBottom: -30, marginRight: 8 }}>
                <Mascot coat={coats[1]} mood="neutral" height={84} />
              </View>
            ) : null}
          </View>
        </Top>
        {!empty ? null : none ? (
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
        <Enter index={1}>
          {items.map((i) => (
            <Cell key={i.id}>
              <StockRowCard item={i} enter={false} onLongPress={openItemSheet} />
            </Cell>
          ))}
        </Enter>

        <View style={{ height: 8 }} />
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
              style={{ flexGrow: 1 }}
              onPress={() => {
                setName(loc.name);
                setEditing(true);
              }}
            />
            <Button small label={sure ? 'Tap again to remove' : 'Remove this place'} icon="trash" variant="ghost" style={{ flexGrow: 1 }} color={sure ? C.rose : undefined} sfx="none" onPress={remove} />
          </View>
        )}
      </Page>
    </WithTabBar>
  );
}
