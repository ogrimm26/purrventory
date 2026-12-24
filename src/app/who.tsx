import { Redirect, Stack, useNavigation } from 'expo-router';
import { Appear, Screen, T } from '@/ui/components';
import { useTheme } from '@/ui/settings';
import { useMembers } from '@/ui/useMe';
import { WhoIsThis } from '@/ui/WhoIsThis';

/** This phone's cat was removed or never chosen, or somebody else uses the phone now: which one is it? */
export default function Who() {
  useTheme();
  const asked = useNavigation().canGoBack(); // opened from a screen, with a way back; not because there is no cat
  const { data: members, loading } = useMembers();
  if (!loading && !members.length) return <Redirect href="/onboarding" />;
  return (
    <Screen style={{ paddingTop: asked ? 4 : 56 }}>
      <Stack.Screen options={{ headerShown: asked }} />
      <Appear style={{ marginBottom: 8 }}>
        <T weight="bold" size={26} style={{ textAlign: 'center' }}>
          Whose phone is this?
        </T>
      </Appear>
      <WhoIsThis />
    </Screen>
  );
}
