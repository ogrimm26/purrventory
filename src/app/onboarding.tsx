import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, upsertMember } from '@/db/repo';
import { Button, Card, Chip, ChipRow, Field, Screen, T } from '@/ui/components';
import { AnimatedCat } from '@/ui/AnimatedCat';
import { CoatPicker } from '@/ui/CoatPicker';
import { fx } from '@/ui/feedback';
import { toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';

export default function Onboarding() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const [a, setA] = useState({ name: '', coat: 'midnight' });
  const [b, setB] = useState({ name: '', coat: 'calico' });
  const [meIsA, setMeIsA] = useState(true);
  const ready = a.name.trim().length > 0;

  return (
    <Screen style={{ paddingTop: 56 }}>
      <View style={{ alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <View style={{ flexDirection: 'row' }}>
          <AnimatedCat coat={a.coat} mood="happy" size={92} />
          <AnimatedCat coat={b.coat} mood="neutral" size={92} />
        </View>
        <T weight="bold" size={26}>
          Welcome to Purrventory
        </T>
        <T color={C.inkSoft} style={{ textAlign: 'center' }}>
          Two cats, one kitchen. Pick a name and a cat for each of you.
        </T>
      </View>

      <Card style={{ gap: 4 }}>
        <Field label="Cat #1 name" placeholder="e.g. Arjun" value={a.name} onChangeText={(name) => setA({ ...a, name })} />
        <CoatPicker value={a.coat} onChange={(coat) => setA({ ...a, coat })} />
      </Card>
      <Card style={{ gap: 4 }}>
        <Field label="Cat #2 name (optional, add later too)" placeholder="e.g. Meera" value={b.name} onChangeText={(name) => setB({ ...b, name })} />
        <CoatPicker value={b.coat} onChange={(coat) => setB({ ...b, coat })} />
      </Card>

      <T weight="medium">Whose phone is this?</T>
      <ChipRow>
        <Chip label={a.name.trim() || 'Cat #1'} selected={meIsA} onPress={() => setMeIsA(true)} />
        <Chip label={b.name.trim() || 'Cat #2'} selected={!meIsA} onPress={() => setMeIsA(false)} />
      </ChipRow>

      <Button
        label="Let's go"
        icon="paw"
        sfx="none"
        disabled={!ready || (!meIsA && !b.name.trim())}
        style={{ marginTop: 8 }}
        onPress={async () => {
          const idA = await upsertMember(db, a);
          const idB = b.name.trim() ? await upsertMember(db, b) : null;
          await setSetting(db, 'me', meIsA ? idA : idB);
          fx.finished();
          toast(`Welcome home, ${(meIsA ? a : b).name.trim()}!`);
          router.replace('/');
        }}
      />
    </Screen>
  );
}
