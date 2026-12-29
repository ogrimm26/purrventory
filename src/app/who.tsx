import { Redirect, Stack, useNavigation } from 'expo-router';
import { CatsTop } from '@/ui/CatsTop';
import { Enter } from '@/ui/Enter';
import { Page } from '@/ui/PageTop';
import { PAGE } from '@/ui/tints';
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
    <Page tint={PAGE.who}>
      <Stack.Screen options={{ headerShown: asked }} />
      <CatsTop tint={PAGE.who} clear={!asked} title="Whose phone is this?" />
      <Enter index={1} style={{ gap: 12 }}>
        <WhoIsThis />
      </Enter>
    </Page>
  );
}
