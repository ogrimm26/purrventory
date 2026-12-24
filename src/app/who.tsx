import { useRef } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { setSetting, type Member } from '@/db/repo';
import { Appear, Card, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/SpriteCat';
import { fx } from '@/ui/feedback';
import { notSaved, toast } from '@/ui/overlay';
import { useTheme } from '@/ui/settings';
import { useMembers } from '@/ui/useMe';
import { C } from '@/ui/theme';

/** There are cats, but this phone's own was removed or never chosen: which one is it? */
export default function Who() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: members, loading } = useMembers();
  const saving = useRef(false);
  if (!loading && !members.length) return <Redirect href="/onboarding" />;

  const choose = async (m: Member) => {
    if (saving.current) return;
    saving.current = true;
    try {
      await setSetting(db, 'me', m.id);
    } catch (e) {
      saving.current = false;
      return notSaved(e);
    }
    fx.hello();
    toast(`Hi ${m.name}!`);
    router.replace('/');
  };

  return (
    <Screen style={{ paddingTop: 56 }}>
      <Appear style={{ alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <T weight="bold" size={26}>
          Who are you?
        </T>
        <T color={C.inkSoft} style={{ textAlign: 'center' }}>
          Tap your cat, so this phone knows whose paws are on it.
        </T>
      </Appear>
      {members.map((m, k) => (
        <Appear key={m.id} index={k + 1}>
          <Card sfx="none" onPress={() => choose(m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Mascot coat={m.coat} mood="happy" height={64} noPet />
            <View style={{ flex: 1 }}>
              <T weight="bold" size={18} numberOfLines={2}>
                {m.name}
              </T>
            </View>
            <T size={22} color={C.inkSoft}>
              ›
            </T>
          </Card>
        </Appear>
      ))}
      <View style={{ paddingTop: 4 }}>
        <T size={14} color={C.inkSoft} style={{ textAlign: 'center' }}>
          Not here? Tap any cat, then add yourself on the Cats tab.
        </T>
      </View>
    </Screen>
  );
}
