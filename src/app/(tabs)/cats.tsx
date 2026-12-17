import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, upsertMember, type Member } from '@/db/repo';
import { COATS } from '@/cats/catSvg';
import { Appear, Button, Card, Field, Screen, SectionTitle, T } from '@/ui/components';
import { Mascot } from '@/ui/SpriteCat';
import { CoatPicker } from '@/ui/CoatPicker';
import { PawSlider, Segmented, Toggle } from '@/ui/controls';
import { fx, sound } from '@/ui/feedback';
import { toast } from '@/ui/overlay';
import { useSettings, type ThemePref } from '@/ui/settings';
import { askReminderPermission, remindersSupported, sendTestReminder } from '@/ui/reminders';
import { hourLabel } from '@/domain/reminders';
import { useMe, useMembers } from '@/ui/useMe';
import { C } from '@/ui/theme';

const SOON_STOPS = [1, 2, 3, 4, 5, 6, 7] as const;
const HOUR_STOPS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] as const;

export default function Cats() {
  const db = useSQLiteContext();
  const { settings, update } = useSettings();
  const { data: me } = useMe();
  const { data: members } = useMembers();
  const [editing, setEditing] = useState<(Partial<Member> & { name: string; coat: string }) | null>(null);

  return (
    <Screen>
      {members.map((m, k) => (
        <Appear key={m.id} index={k}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => setEditing({ ...m })}>
            <Mascot coat={m.coat} mood={m.id === me?.id ? 'happy' : 'neutral'} height={64} />
            <View style={{ flex: 1 }}>
              <T weight="bold" size={18}>
                {m.name}
              </T>
              <T size={13} color={C.inkSoft}>
                {COATS[m.coat]?.label ?? m.coat}
                {m.id === me?.id ? ' · this phone' : ''}
              </T>
            </View>
            {m.id !== me?.id ? (
              <Button
                small
                label="This is me"
                variant="ghost"
                sfx="none"
                onPress={() => {
                  setSetting(db, 'me', m.id);
                  fx.saved();
                  toast(`Hi ${m.name}!`);
                }}
              />
            ) : null}
          </Card>
        </Appear>
      ))}

      {editing ? (
        <Appear>
          <Card style={{ gap: 6 }}>
            <Field label="Name" value={editing.name} onChangeText={(name) => setEditing({ ...editing, name })} />
            <CoatPicker value={editing.coat} onChange={(coat) => setEditing({ ...editing, coat })} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Button
                label="Save"
                disabled={!editing.name.trim()}
                sfx="none"
                onPress={async () => {
                  await upsertMember(db, editing);
                  fx.saved();
                  toast(`${editing.name.trim()} is looking good!`);
                  setEditing(null);
                }}
              />
              <Button label="Cancel" variant="ghost" onPress={() => setEditing(null)} />
            </View>
          </Card>
        </Appear>
      ) : (
        <Button label="Add a cat" icon="paw" variant="soft" onPress={() => setEditing({ name: '', coat: 'grey' })} />
      )}

      <SectionTitle icon="gear">Settings</SectionTitle>
      <Card style={{ gap: 14 }}>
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
            if (v) setTimeout(() => sound('mrrp'), 50);
          }}
        />
        <Toggle label="Haptics (little buzzes)" icon="paw" value={settings.haptics} onChange={(v) => update('haptics', v)} />
        <Toggle label="Cats around the app (napping, peeking, batting)" icon="cats" value={settings.companions} onChange={(v) => update('companions', v)} />
        <View style={{ gap: 4 }}>
          <T weight="medium" size={14} color={C.inkSoft}>
            Warn me before things go off
          </T>
          <PawSlider
            stops={SOON_STOPS}
            value={settings.soonDays}
            onChange={(v) => update('soonDays', v)}
            label={(v) => `${v} day${v === 1 ? '' : 's'} ahead`}
            ends={['Last minute', 'A week ahead']}
          />
        </View>
      </Card>

      <SectionTitle icon="bell">Reminders</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Toggle
          label="Remind us at the time below when food needs eating"
          icon="bell"
          value={settings.remind}
          onChange={async (v) => {
            if (!v) return update('remind', false);
            if (!remindersSupported) {
              fx.error();
              return toast('Reminders work in the phone app, not the browser.', { mood: 'smug' });
            }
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

      <SectionTitle icon="paw">About</SectionTitle>
      <Card style={{ gap: 6 }}>
        <T size={14}>Purrventory: made with love for one kitchen and two cats.</T>
        <T size={13} color={C.inkSoft}>
          Cat art, category icons and sounds are original to this app.
        </T>
        <T size={13} color={C.inkSoft}>
          Food and app icons by{' '}
          <T size={13} color={C.peachDeep} weight="medium" onPress={() => Linking.openURL('https://openmoji.org')}>
            OpenMoji
          </T>
          , the open-source emoji and icon project. License:{' '}
          <T size={13} color={C.peachDeep} weight="medium" onPress={() => Linking.openURL('https://creativecommons.org/licenses/by-sa/4.0/')}>
            CC BY-SA 4.0
          </T>
          . Outline colours adapted.
        </T>
      </Card>

      <SectionTitle icon="sparkle">Coming soon</SectionTitle>
      <Card style={{ gap: 6 }}>
        <T>Sharing the list between phones (no cloud)</T>
        <T>Barcode scanning</T>
        <T>Backup & restore</T>
      </Card>
    </Screen>
  );
}
