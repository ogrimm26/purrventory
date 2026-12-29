import { useEffect, useRef, useState } from 'react';
import { Linking, useWindowDimensions, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { beCat, sameCat } from '@/db/phones';
import { useDbQuery } from '@/db/bus';
import { removeMember, upsertMember, type Member } from '@/db/repo';
import { COATS } from '@/cats/catSvg';
import { Appear, Button, Card, Field, Screen, SectionTitle, Squish, T } from '@/ui/components';
import { behind, Portrait } from '@/ui/Portrait';
import { CoatPicker } from '@/ui/CoatPicker';
import { PawSlider, Segmented, Toggle } from '@/ui/controls';
import { canBuzz } from '@/ui/buzz';
import { fx } from '@/ui/feedback';
import { notSaved, shortName, toast } from '@/ui/overlay';
import { BackupCard } from '@/ui/BackupCard';
import { InstallCard } from '@/ui/Install';
import { SharingCard } from '@/ui/SharingCard';
import { SameCatCard, useCatsElsewhere } from '@/ui/WhoIsThis';
import { useSettings, type ThemePref } from '@/ui/settings';
import { askReminderPermission, remindersSupported, sendTestReminder } from '@/ui/reminders';
import { hourLabel } from '@/domain/reminders';
import { useSync } from '@/sync/engine';
import { useMe, useMembers } from '@/ui/useMe';
import { C } from '@/ui/theme';

const SOON_STOPS = [1, 2, 3, 4, 5, 6, 7] as const;
const HOUR_STOPS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] as const;

export default function Cats() {
  const db = useSQLiteContext();
  const { settings, update } = useSettings();
  const { data: me } = useMe();
  const { data: members } = useMembers();
  const { data: elsewhere } = useCatsElsewhere();
  const small = useWindowDimensions().width < 350;
  const router = useRouter();
  const { on: shares } = useSync();
  const [editing, setEditing] = useState<(Partial<Member> & { name: string; coat: string }) | null>(null);
  const { data: both } = useDbQuery(sameCat, [], null as Member | null); // the other phone is my cat too, by accident as far as we know
  const [spare, setSpare] = useState(randomUUID); // the id of my own cat, should this one turn out to be theirs

  /** A new name for a cat that two phones are: whoever types it means this phone, not the other one. */
  const saveCat = async (m: NonNullable<typeof editing>) => {
    const name = m.name.trim();
    if (!both || m.id !== both.id || name === both.name) return save(() => upsertMember(db, m), `${shortName(name)} is looking good!`);
    const known = members.find((x) => x.id !== m.id && x.name.trim().toLowerCase() === name.toLowerCase());
    const ok = await save(() => beCat(db, known ?? { id: spare, name, coat: m.coat }), `Hi ${shortName(name)}!`);
    if (ok) setSpare(randomUUID());
    return ok;
  };

  const busy = useRef(false); // one write at a time: a double tap must not add a cat twice
  /** Says it worked only once it has. */
  const save = async (work: () => Promise<unknown>, done: string) => {
    if (busy.current) return false;
    busy.current = true;
    try {
      await work();
      fx.saved();
      toast(done);
      return true;
    } catch (e) {
      notSaved(e);
      return false;
    } finally {
      busy.current = false;
    }
  };

  const [sure, setSure] = useState(false); // removing a cat takes a second tap
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);

  return (
    <Screen room="cats">
      <SameCatCard />
      {members.map((m, k) => (
        <Appear key={m.id} index={k}>
          {/* the cat, the name and "This is me" side by side: a button inside a button can't be reached by a screen reader */}
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingLeft: 11, borderColor: behind(m.coat)[1] }}>
            <Portrait coat={m.coat} mood={m.id === me?.id ? 'happy' : 'neutral'} size={small ? 68 : 82} />
            <Squish style={{ flex: 1, minHeight: 64, justifyContent: 'center' }} accessibilityLabel={`Edit ${m.name}`} onPress={() => (setSure(false), setEditing({ ...m }))}>
              <T weight="bold" size={18} numberOfLines={2}>
                {m.name}
              </T>
              <T size={13} color={C.inkSoft}>
                {COATS[m.coat]?.label ?? m.coat}
                {m.id === me?.id ? (elsewhere.includes(m.id) ? ' · both phones' : ' · this phone') : elsewhere.includes(m.id) ? ' · other phone' : ''} · tap to edit
              </T>
            </Squish>
            {m.id !== me?.id && !elsewhere.includes(m.id) ? (
              <Button
                small
                label="This is me"
                variant="ghost"
                sfx="none"
                onPress={() => save(() => beCat(db, m), `Hi ${shortName(m.name)}!`)}
              />
            ) : null}
          </Card>
        </Appear>
      ))}

      {editing ? (
        <Appear>
          <Card style={{ gap: 6, borderColor: C.edgeLavender }}>
            <Field label="Name" maxLength={40} value={editing.name} onChangeText={(name) => setEditing({ ...editing, name })} />
            {editing.id && elsewhere.includes(editing.id) ? (
              <T size={14} color={C.inkSoft} style={{ marginBottom: 6 }}>
                {both?.id === editing.id ? `The other phone is ${shortName(both.name)} too. A new name gives this phone its own cat.` : 'Changes show on the other phone too.'}
              </T>
            ) : null}
            <CoatPicker value={editing.coat} onChange={(coat) => setEditing({ ...editing, coat })} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Button
                label="Save"
                disabled={!editing.name.trim()}
                sfx="none"
                onPress={async () => {
                  if (await saveCat(editing)) setEditing(null);
                }}
              />
              <Button label="Cancel" variant="ghost" onPress={() => setEditing(null)} />
            </View>
            {shares && editing.id && editing.id === me?.id && !both ? (
              <Button small label="Someone else uses this phone" variant="ghost" style={{ marginTop: 6 }} onPress={() => router.push('/who')} />
            ) : null}
            {editing.id && editing.id !== me?.id ? (
              <Button
                small
                icon="trash"
                label={sure ? 'Tap again to remove' : 'Remove this cat'}
                variant="ghost"
                sfx="none"
                style={{ marginTop: 6 }}
                onPress={async () => {
                  if (!sure) return (fx.select(), setSure(true));
                  if (await save(() => removeMember(db, editing.id!), `${shortName(editing.name.trim()) || 'The cat'} has left the house.`)) setEditing(null);
                }}
              />
            ) : null}
          </Card>
        </Appear>
      ) : (
        <Button label="Add a cat" icon="cats" variant="soft" onPress={() => setEditing({ name: '', coat: 'grey' })} />
      )}

      <SharingCard />

      <SectionTitle icon="gear">Settings</SectionTitle>
      <InstallCard />
      <Card style={{ gap: 14, borderColor: C.edgeLavender }}>
        <View style={{ gap: 6 }}>
          <T weight="medium" size={14} color={C.inkSoft}>
            Look
          </T>
          <Segmented<ThemePref>
            value={settings.theme}
            onChange={(v) => update('theme', v)}
            options={[
              { value: 'system', label: 'Auto' },
              { value: 'light', label: 'Day', icon: 'sun' },
              { value: 'dark', label: 'Night', icon: 'moon' },
            ]}
          />
        </View>
        <Toggle
          label="Sounds"
          icon="speaker"
          value={settings.sound}
          onChange={(v) => {
            update('sound', v);
            if (v) fx.soundsOn();
          }}
        />
        {/* iPhone browsers and computers can't (buzz.web.ts) */}
        {canBuzz() ? (
          <Toggle
            label="Vibration"
            icon="haptics"
            value={settings.haptics}
            onChange={(v) => {
              update('haptics', v);
              if (v) fx.hapticsOn();
            }}
          />
        ) : null}
        <Toggle label="Playful cats on screen" icon="cats" value={settings.companions} onChange={(v) => update('companions', v)} />
        <View style={{ gap: 4 }}>
          <T weight="medium" size={14} color={C.inkSoft}>
            Call it “eat soon” when it has…
          </T>
          <PawSlider
            stops={SOON_STOPS}
            value={settings.soonDays}
            onChange={(v) => update('soonDays', v)}
            label={(v) => `${v} day${v === 1 ? '' : 's'} left`}
            ends={['1 day', '7 days']}
          />
        </View>
      </Card>

      {remindersSupported ? (
        <>
          <SectionTitle icon="bell">Reminders</SectionTitle>
          <Card style={{ gap: 12, borderColor: C.edgeLavender }}>
            <Toggle
              label="Remind us when food needs eating"
              value={settings.remind}
              onChange={async (v) => {
                if (!v) return update('remind', false);
                const ok = await askReminderPermission();
                if (!ok) {
                  fx.error();
                  return toast('Notifications are off for Purrventory. Turn them on in your phone settings.', { mood: 'sad' });
                }
                update('remind', true);
                fx.saved();
                toast('I’ll meow when something needs eating.');
              }}
            />
            {settings.remind ? (
              <>
                <PawSlider
                  stops={HOUR_STOPS}
                  value={settings.remindHour as (typeof HOUR_STOPS)[number]}
                  onChange={(h) => update('remindHour', h)}
                  label={(h) => `Every ${h < 17 ? 'day' : 'evening'} at ${hourLabel(h)}`}
                  ends={['7 am', '10 pm']}
                />
                <T size={12} color={C.inkSoft}>
                  Only on days when something is due today or tomorrow. Quiet otherwise.
                </T>
                <Button
                  small
                  icon="sparkle"
                  label="Send a test in 5 seconds"
                  variant="ghost"
                  sfx="none"
                  onPress={async () => {
                    const ok = await sendTestReminder();
                    if (ok) {
                      fx.saved();
                      toast('Test on its way!', { icon: 'bell' });
                    } else {
                      fx.error();
                      toast('Notifications are off for Purrventory.', { mood: 'sad' });
                    }
                  }}
                />
              </>
            ) : null}
          </Card>
        </>
      ) : null}

      <BackupCard />

      <SectionTitle icon="info">About</SectionTitle>
      <Card style={{ gap: 6, borderColor: C.edgeLavender }}>
        <T size={14}>Purrventory: made with love for one kitchen and its cats.</T>
        <T size={14}>Your list stays on your phone. If you share it, a scrambled copy goes to your own free database.</T>
        <T size={13} color={C.inkSoft}>
          Cat art, a few food icons and the sounds are original to this app.
        </T>
        <T size={13} color={C.inkSoft}>
          Most food and app icons by{' '}
          <T size={13} color={C.link} weight="medium" onPress={() => Linking.openURL('https://openmoji.org')}>
            OpenMoji
          </T>
          , the open-source emoji and icon project. License:{' '}
          <T size={13} color={C.link} weight="medium" onPress={() => Linking.openURL('https://creativecommons.org/licenses/by-sa/4.0/')}>
            CC BY-SA 4.0
          </T>
          . Outline colours adapted.
        </T>
      </Card>
    </Screen>
  );
}
