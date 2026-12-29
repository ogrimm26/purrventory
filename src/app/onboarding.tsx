import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, upsertMember } from '@/db/repo';
import { BottomBar } from '@/ui/BottomBar';
import { CatsTop, OnTheHill } from '@/ui/CatsTop';
import { Appear, Button, Card, ChipRow, Field, SectionTitle, T } from '@/ui/components';
import { Enter } from '@/ui/Enter';
import { Page } from '@/ui/PageTop';
import { TintChip } from '@/ui/TintChip';
import { coatTint, PAGE, tintOf } from '@/ui/tints';
import { useColumn } from '@/ui/wide';
import { CoatPicker } from '@/ui/CoatPicker';
import { fx } from '@/ui/feedback';
import { InstallCard } from '@/ui/Install';
import { notSaved, toast } from '@/ui/overlay';
import { useSettings, useTheme } from '@/ui/settings';
import { Toggle } from '@/ui/controls';
import { askReminderPermission, remindersSupported } from '@/ui/reminders';
import { C } from '@/ui/theme';
import { useKeyboardGap } from '@/ui/useKeyboardGap';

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
  const { two: beside } = useColumn(true);
  const { ref, gap } = useKeyboardGap();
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
    fx.hello();
    toast(`Welcome home, ${(two && !meIsA ? b : a).name.trim()}!`);
    router.replace('/');
  };

  const card = (who: 'a' | 'b') => {
    const [x, set] = who === 'a' ? [a, setA] : [b, setB];
    return (
      <Card style={{ gap: 4, borderColor: tintOf(coatTint(x.coat))[1], ...(beside ? { flex: 1 } : null) }}>
        {who === 'a' ? (
          <Field label="First person’s name" placeholder="e.g. Arjun" maxLength={40} value={a.name} onChangeText={(name) => setA({ ...a, name })} />
        ) : (
          <Field label="Second person’s name (optional)" placeholder="e.g. Meera" maxLength={40} value={b.name} onChangeText={(name) => (setB({ ...b, name }), name.trim() || setMeIsA(true))} />
        )}
        <CoatPicker value={x.coat} onChange={(coat) => (set({ ...x, coat }), react(who))} />
      </Card>
    );
  };

  return (
    <View ref={ref} style={{ flex: 1, backgroundColor: C.bg, paddingBottom: gap }}>
      <View style={{ flex: 1 }}>
        <Page tint={PAGE.welcome} pair style={{ paddingBottom: 48 }}>
          {/* the two cats greet you, in the coats chosen below */}
          <CatsTop
            tint={PAGE.welcome}
            pair
            clear
            title="Welcome to Purrventory"
            text="Two cats, one kitchen. Pick a name and a cat for each of you."
            cats={<OnTheHill coats={[a.coat, b.coat]} height={126} cues={[cueFor('a'), cueFor('b')]} />}
          />
          {onIphone ? <InstallCard /> : null}
          <Enter index={1} from="below" style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small label="I have an invite link" color={C.lavender} textColor={C.ink} variant="ghost" style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => router.push('/join')} />
              <Button small label="Bring back a saved copy" color={C.mint} textColor={C.ink} variant="ghost" style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => router.push({ pathname: '/join', params: { copy: '1' } })} />
            </View>
            <View style={{ flexDirection: beside ? 'row' : 'column', gap: beside ? 20 : 12 }}>
              {card('a')}
              {card('b')}
            </View>
          </Enter>

          {two ? (
            <Appear style={{ gap: 10 }}>
              <SectionTitle>Whose phone is this?</SectionTitle>
              <ChipRow>
                <TintChip label={a.name.trim() || 'First person'} tint={coatTint(a.coat)} selected={meIsA} onPress={() => setMeIsA(true)} />
                <TintChip label={b.name.trim()} tint={coatTint(b.coat)} selected={!meIsA} onPress={() => setMeIsA(false)} />
              </ChipRow>
            </Appear>
          ) : null}

          <Card style={{ borderColor: tintOf('butter')[1] }}>
            {remindersSupported ? (
              <Toggle label="Remind us at 7 pm when food needs eating" icon="bell" value={remind} onChange={setRemind} />
            ) : (
              <T size={14}>Reminders need the phone app. Here, Home shows what to eat first.</T>
            )}
          </Card>
        </Page>
      </View>
      <BottomBar gap={!!gap}>
        <Button label={ready ? "Let's go" : 'Add a name first'} icon="paw" sfx="none" disabled={!ready} onPress={start} />
      </BottomBar>
    </View>
  );
}
