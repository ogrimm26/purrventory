import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, upsertMember } from '@/db/repo';
import { Appear, Button, Card, Chip, ChipRow, Field, Screen, Squish, T } from '@/ui/components';
import { Mascot } from '@/ui/SpriteCat';
import { CoatPicker } from '@/ui/CoatPicker';
import { fx } from '@/ui/feedback';
import { InstallCard } from '@/ui/Install';
import { notSaved, toast } from '@/ui/overlay';
import { useSettings, useTheme } from '@/ui/settings';
import { Toggle } from '@/ui/controls';
import { askReminderPermission, remindersSupported } from '@/ui/reminders';
import { C } from '@/ui/theme';

/** On an iPhone the app on the home screen starts with a list of its own, so it is better put there before this. */
const onIphone = Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);

export default function Onboarding() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const [a, setA] = useState({ name: '', coat: 'ginger' });
  const [b, setB] = useState({ name: '', coat: 'calico' });
  const [remind, setRemind] = useState(true);
  const { update } = useSettings();
  const [meIsA, setMeIsA] = useState(true);
  // the cat whose coat was just picked reacts to it
  const [cue, setCue] = useState<{ id: number; who: 'a' | 'b' }>({ id: 0, who: 'a' });
  const react = (who: 'a' | 'b') => setCue((c) => ({ id: c.id + 1, who }));
  const cueFor = (who: 'a' | 'b') => (cue.who === who ? { id: cue.id, kind: 'perk' as const } : undefined);
  const [ids] = useState(() => ({ a: randomUUID(), b: randomUUID() })); // chosen now, so a second try can't add the cats twice
  const saving = useRef(false);
  const ready = a.name.trim().length > 0;
  const two = b.name.trim().length > 0;

  const start = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      await upsertMember(db, { ...a, id: ids.a });
      if (two) await upsertMember(db, { ...b, id: ids.b });
      await setSetting(db, 'me', two && !meIsA ? ids.b : ids.a);
    } catch (e) {
      saving.current = false;
      return notSaved(e);
    }
    // reminders are on unless switched off here; the phone asks for permission now, once
    if (remind && remindersSupported) {
      if (await askReminderPermission().catch(() => false)) update('remind', true);
      else toast('Reminders are blocked. Turn on notifications for Purrventory in your phone settings.', { mood: 'sad' });
    }
    fx.finished();
    toast(`Welcome home, ${(two && !meIsA ? b : a).name.trim()}!`);
    router.replace('/');
  };

  return (
    <Screen style={{ paddingTop: 56 }}>
      {onIphone ? <InstallCard /> : null}
      <Appear style={{ alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <View style={{ flexDirection: 'row' }}>
          <Mascot coat={a.coat} mood="happy" height={92} noPet cue={cueFor('a')} />
          <Mascot coat={b.coat} mood="neutral" height={92} noPet cue={cueFor('b')} />
        </View>
        <T weight="bold" size={26} style={{ textAlign: 'center' }}>
          Welcome to Purrventory
        </T>
        <T color={C.inkSoft} style={{ textAlign: 'center' }}>
          Two cats, one kitchen. Pick a name and a cat for each of you.
        </T>
        <Button label="I have an invite link" variant="ghost" style={{ marginTop: 6 }} onPress={() => router.push('/join')} />
        <Squish onPress={() => router.push({ pathname: '/join', params: { copy: '1' } })} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
          <T size={14} weight="medium" color={C.link}>
            Bring back a saved copy
          </T>
        </Squish>
      </Appear>

      <Appear index={2}>
        <Card style={{ gap: 4 }}>
          <Field label="First person’s name" placeholder="e.g. Arjun" maxLength={40} value={a.name} onChangeText={(name) => setA({ ...a, name })} />
          <CoatPicker value={a.coat} onChange={(coat) => (setA({ ...a, coat }), react('a'))} />
        </Card>
      </Appear>
      <Appear index={3}>
        <Card style={{ gap: 4 }}>
          <Field label="Second person’s name (optional)" placeholder="e.g. Meera" maxLength={40} value={b.name} onChangeText={(name) => (setB({ ...b, name }), name.trim() || setMeIsA(true))} />
          <CoatPicker value={b.coat} onChange={(coat) => (setB({ ...b, coat }), react('b'))} />
        </Card>
      </Appear>

      <Appear index={4} style={{ gap: 12 }}>
        {two ? (
          <>
            <T weight="medium">Whose phone is this?</T>
            <ChipRow>
              <Chip label={a.name.trim() || 'First person'} selected={meIsA} onPress={() => setMeIsA(true)} />
              <Chip label={b.name.trim()} selected={!meIsA} onPress={() => setMeIsA(false)} />
            </ChipRow>
          </>
        ) : null}

        <Card>
          {remindersSupported ? (
            <Toggle label="Remind us at 7 pm when food needs eating" icon="bell" value={remind} onChange={setRemind} />
          ) : (
            <T size={14}>Reminders need the phone app. Here, Home shows what to eat first.</T>
          )}
        </Card>

        <Button
          label={ready ? "Let's go" : 'Add a name first'}
          icon="paw"
          sfx="none"
          disabled={!ready}
          style={{ marginTop: 8 }}
          onPress={start}
        />
      </Appear>
    </Screen>
  );
}
