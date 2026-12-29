import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { COATS } from '@/cats/catSvg';
import { useDbQuery } from '@/db/bus';
import { beCat, catsElsewhere, sameCat } from '@/db/phones';
import type { Member } from '@/db/repo';
import { isApple, isStandalone } from '@/sync/invite';
import { CoatPicker } from './CoatPicker';
import { Button, Card, Field, T } from './components';
import { fx } from './feedback';
import { notSaved, shortName, toast } from './overlay';
import { behind, Portrait } from './Portrait';
import { useTheme } from './settings';
import { C } from './theme';
import { useMe, useMembers } from './useMe';

export const useCatsElsewhere = () => useDbQuery(catsElsewhere, [], [] as string[]);

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Which cat this phone is: one that is still free, or a new one. Cats that other phones are come last and take a second tap. */
export function WhoIsThis() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: members, loading: l1 } = useMembers();
  const { data: elsewhere, loading: l2 } = useCatsElsewhere();
  const { data: me } = useMe();
  const free = members.filter((m) => !elsewhere.includes(m.id));
  const taken = members.filter((m) => elsewhere.includes(m.id));

  const [id] = useState(randomUUID); // made with the form: a second try can't add them twice
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [picked, setCoat] = useState<string | null>(null);
  const coat = picked ?? Object.keys(COATS).find((c) => !members.some((m) => m.coat === c)) ?? 'grey';
  const [sure, setSure] = useState<string | null>(null);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(null), 4000);
    return () => clearTimeout(t);
  }, [sure]);

  const working = useRef(false);
  const choose = async (m: Member, mine = false) => {
    if (working.current) return;
    working.current = true;
    try {
      await beCat(db, m, mine);
      fx.hello();
      toast(`Hi ${shortName(m.name.trim())}!`);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      notSaved(e);
    }
    working.current = false;
  };

  if (l1 || l2) return null;
  const known = members.find((m) => sameName(m.name, name)); // typed, but already here
  const clash = known && elsewhere.includes(known.id) ? known : null;
  return (
    <>
      {free.map((m) => (
        <Card key={m.id} sfx="none" onPress={() => choose(m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingLeft: 11, borderColor: behind(m.coat)[1] }}>
          <Portrait coat={m.coat} mood="happy" noPet />
          <View style={{ flex: 1 }}>
            <T weight="bold" size={18} numberOfLines={2}>
              {m.name}
            </T>
            <T size={13} color={C.inkSoft}>
              {COATS[m.coat]?.label ?? m.coat}
              {m.id === me?.id ? ' · this phone until now' : ''}
            </T>
          </View>
        </Card>
      ))}
      {open || !free.length ? (
        <Card style={{ gap: 6 }}>
          <Field label="Your name" maxLength={40} value={name} onChangeText={setName} />
          <CoatPicker value={coat} onChange={setCoat} />
          {clash ? (
            <T size={14} weight="medium" color={C.danger}>
              {clash.name} is on the other phone.
            </T>
          ) : null}
          <Button label="That’s me" icon="paw" sfx="none" disabled={!name.trim() || !!clash} style={{ marginTop: 10 }} onPress={() => choose(known ?? { id, name, coat })} />
          {free.length ? <Button small label="Cancel" variant="ghost" onPress={() => setOpen(false)} /> : null}
        </Card>
      ) : (
        <Button label="Someone new" icon="cats" variant="soft" onPress={() => setOpen(true)} />
      )}
      {taken.map((m) => (
        <Button
          key={m.id}
          small
          variant="ghost"
          sfx="none"
          label={sure === m.id ? `${shortName(m.name)} is on the other phone. Tap again` : `I’m ${shortName(m.name)}`}
          onPress={() => (sure === m.id ? choose(m, true) : (fx.select(), setSure(m.id)))}
        />
      ))}
    </>
  );
}

/** Two phones, one cat: ask once, on both. Nothing when each has its own. */
export function SameCatCard() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: cat } = useDbQuery(sameCat, [], null as Member | null);
  // Safari on an iPhone with the icon as well is one phone with two lists, not two phones
  if (!cat || (isApple() && !isStandalone())) return null;
  const name = shortName(cat.name);
  return (
    <Card style={{ gap: 10, backgroundColor: C.butter, borderColor: C.edgeButter }}>
      <T weight="bold" size={18}>
        Both phones are {name}
      </T>
      <Button label="I’m someone else" onPress={() => router.push('/who')} />
      <Button small label={`I’m ${name}`} variant="ghost" sfx="none" onPress={() => beCat(db, cat, true).then(() => fx.saved(), notSaved)} />
    </Card>
  );
}
