import { useState } from 'react';
import { View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, upsertMember, type Member } from '@/db/repo';
import { COATS } from '@/cats/catSvg';
import { Button, Card, Field, Screen, SectionTitle, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { CoatPicker } from '@/ui/CoatPicker';
import { useMe, useMembers } from '@/ui/useMe';
import { C } from '@/ui/theme';

export default function Cats() {
  const db = useSQLiteContext();
  const { data: me } = useMe();
  const { data: members } = useMembers();
  const [editing, setEditing] = useState<Partial<Member> & { name: string; coat: string } | null>(null);

  return (
    <Screen>
      {members.map((m) => (
        <Card key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => setEditing({ ...m })}>
          <AnimatedCat coat={m.coat} mood={m.id === me?.id ? 'happy' : 'neutral'} size={68} />
          <View style={{ flex: 1 }}>
            <T weight="bold" size={18}>
              {m.name}
            </T>
            <T size={13} color={C.inkSoft}>
              {COATS[m.coat]?.label ?? m.coat}
              {m.id === me?.id ? ' · this phone 📱' : ''}
            </T>
          </View>
          {m.id !== me?.id ? <Button small label="This is me" color="#fff" textColor={C.ink} onPress={() => setSetting(db, 'me', m.id)} /> : null}
        </Card>
      ))}

      {editing ? (
        <Card style={{ gap: 4 }}>
          <Field label="Name" value={editing.name} onChangeText={(name) => setEditing({ ...editing, name })} />
          <CoatPicker value={editing.coat} onChange={(coat) => setEditing({ ...editing, coat })} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Button
              label="Save"
              disabled={!editing.name.trim()}
              onPress={async () => {
                await upsertMember(db, editing);
                setEditing(null);
              }}
            />
            <Button label="Cancel" color="#fff" textColor={C.ink} onPress={() => setEditing(null)} />
          </View>
        </Card>
      ) : (
        <Button label="+ Add a cat" color={C.lavender} textColor={C.ink} onPress={() => setEditing({ name: '', coat: 'grey' })} />
      )}

      <SectionTitle>Coming soon</SectionTitle>
      <Card style={{ gap: 6 }}>
        <T>🔄 Sharing the list between phones (no cloud)</T>
        <T>🔔 Expiry reminders</T>
        <T>💾 Backup &amp; restore</T>
        <T>📷 Barcode scanning</T>
        <T size={13} color={C.inkSoft}>
          For now each phone keeps its own list.
        </T>
      </Card>
    </Screen>
  );
}
