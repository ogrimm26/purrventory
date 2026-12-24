import { useState } from 'react';
import { View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useDbQuery } from '@/db/bus';
import { addToList, listShopping, type Shopping } from '@/db/shopping';
import { howSoon } from '@/domain/expiry';
import { sameFood } from '@/domain/foodMatch';
import type { Idea } from '@/domain/meals';
import { Button, Card, Icon, shieldTaps, T } from './components';
import { fx } from './feedback';
import { notSaved, toast } from './overlay';
import { Sheet } from './Sheet';
import { useTheme } from './settings';
import { C } from './theme';

const joinAnd = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** For the middle of a sentence: "Paneer" → "paneer", but "Amul Taaza milk" and "MTR rava" keep their names. */
const mid = (name: string) => (/^(?!French)\S[^A-Z]*$/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);
/** "Finish the leftover rajma": it is cooked already. */
const ready = (idea: Idea) => idea.id.startsWith('finish-');
const uses = (idea: Idea) =>
  `Uses ${joinAnd(idea.uses.map((u) => {
    const soon = howSoon(u.days_left);
    return `${mid(u.name)}${soon ? ` (${soon})` : ''}`;
  }))}`;

/** What to cook with the food that is due: the best idea on a row like the food's, the others in a sheet. */
export function CookFirst({ ideas, who }: { ideas: Idea[]; who: string | null }) {
  useTheme();
  const [open, setOpen] = useState(false);
  const first = ideas[0];
  if (!first) return null;
  return (
    <>
      <Card onPress={() => (shieldTaps(350), setOpen(true))} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.butter, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="prep" size={36} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="bold" size={17} numberOfLines={2}>
            {ready(first) ? first.title : `Cook first: ${mid(first.title)}`}
          </T>
          <T size={13} color={C.inkSoft} numberOfLines={2}>
            {uses(first)}
          </T>
        </View>
        <T size={22} color={C.inkSoft}>
          ›
        </T>
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)}>
        <Ideas ideas={ideas} who={who} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

const NOTHING: Shopping = { need: [], got: [], low: [], usual: [] };

function Ideas({ ideas, who, onClose }: { ideas: Idea[]; who: string | null; onClose: () => void }) {
  const db = useSQLiteContext();
  const { data: list, loading } = useDbQuery(listShopping, [], NOTHING);
  const listed = (name: string) => [...list.need, ...list.got].some((r) => sameFood(r.name, name));
  const put = (names: string[]) =>
    addToList(db, names.map((n) => ({ name: n[0].toUpperCase() + n.slice(1), why: 'meal' })), who).then(() => {
      fx.added();
      toast(`On the shopping list: ${joinAnd(names)}.`, { icon: 'cart' });
    }, notSaved);
  return (
    <>
      <T weight="bold" size={18}>
        {ideas.some(ready) ? 'Good to eat first' : ideas.length > 1 ? 'Cook one of these first' : 'Cook this first'}
      </T>
      {ideas.map((idea) => {
        const toBuy = idea.missing.filter((m) => !listed(m));
        return (
          <Card key={idea.id} style={{ gap: 4 }}>
            <T weight="bold" size={17}>
              {idea.title}
            </T>
            <T size={14}>{uses(idea)}.</T>
            {idea.note ? (
              <T size={13} color={C.inkSoft}>
                {idea.note}
              </T>
            ) : null}
            {idea.missing.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 6, marginTop: 4 }}>
                <T size={14} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130 }}>
                  You’d need: {joinAnd(idea.missing)}
                </T>
                {/* the button says how it went: it can't be pressed twice */}
                <Button
                  small
                  icon={toBuy.length ? 'cart' : 'done'}
                  label={toBuy.length ? 'Put on the list' : 'On the list'}
                  variant="soft"
                  sfx="none"
                  disabled={loading || !toBuy.length}
                  onPress={() => put(toBuy)}
                />
              </View>
            ) : (
              <T size={14} color={C.ok} weight="medium">
                You have the main things.
              </T>
            )}
          </Card>
        );
      })}
      <View style={{ flexDirection: 'row' }}>
        <Button small label="Close" variant="ghost" onPress={onClose} />
      </View>
    </>
  );
}
