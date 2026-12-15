import { useState } from 'react';
import { View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, upsertMember, type Member } from '@/db/repo';
import { COATS } from '@/cats/catSvg';
import { Appear, Button, Card, Field, Screen, SectionTitle, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { CoatPicker } from '@/ui/CoatPicker';
import { PawSlider, Segmented, Toggle } from '@/ui/controls';
import { fx, sound } from '@/ui/feedback';
import { toast } from '@/ui/overlay';
import { useSettings, type ThemePref } from '@/ui/settings';
import { useMe, useMembers } from '@/ui/useMe';
import { C } from '@/ui/theme';

const SOON_STOPS = [1, 2, 3, 4, 5, 6, 7] as const;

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
            <AnimatedCat coat={m.coat} mood={m.id === me?.id ? 'happy' : 'neutral'} size={72} />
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
              { value: 'light', label: 'Day', icon: 'sparkle' },
              { value: 'dark', label: 'Night', icon: 'clock' },
            ]}
          />
        </View>
        <Toggle
          label="Sounds"
          icon="sparkle"
          value={settings.sound}
          onChange={(v) => {
            update('sound', v);
            if (v) setTimeout(() => sound('mrrp'), 50);
          }}
        />
        <Toggle label="Haptics (little buzzes)" icon="paw" value={settings.haptics} onChange={(v) => update('haptics', v)} />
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

      <SectionTitle icon="clock">Coming soon</SectionTitle>
      <Card style={{ gap: 6 }}>
        <T>Sharing the list between phones (no cloud)</T>
        <T>Expiry reminders</T>
        <T>Barcode scanning</T>
        <T>Backup & restore</T>
      </Card>
    </Screen>
  );
}
