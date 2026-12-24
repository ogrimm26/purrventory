import { getPairing } from '@/sync/engine';
import { isApple, isStandalone, useIconInvite } from '@/sync/invite';
import type { Pairing } from '@/sync/pair';
import { useDbQuery } from '@/db/bus';
import { Redirect } from 'expo-router';
import { Appear, Card, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/SpriteCat';
import { useTheme } from '@/ui/settings';
import { useMe } from '@/ui/useMe';
import { C } from '@/ui/theme';

/** On an iPhone, in Safari, sharing already: while this page is open, a new icon takes the shared list along (useIconInvite). */
export default function MakeIcon() {
  useTheme();
  const { data: me } = useMe();
  const { data: pairing, loading } = useDbQuery(getPairing, [], null as Pairing | null);
  useIconInvite('/icon', me ? pairing : null, me?.id);
  if (!isApple() || isStandalone() || (!loading && !pairing)) return <Redirect href="/cats" />;
  return (
    <Screen>
      <Appear style={{ alignItems: 'center', gap: 6 }}>
        <Mascot coat={me?.coat} mood="happy" height={92} noPet />
        <T weight="bold" size={22} style={{ textAlign: 'center' }}>
          Put me on your home screen
        </T>
      </Appear>
      <Card style={{ gap: 10 }}>
        <T weight="medium">1. Tap Share, then Add to Home Screen. Leave “Open as Web App” on.</T>
        <T weight="medium">2. Open me from the new icon. Your list is there.</T>
        <T size={14} color={C.inkSoft}>
          No Share button? Look behind the three dots. An older icon that opens empty can go.
        </T>
      </Card>
      <T size={13} color={C.inkSoft} style={{ textAlign: 'center' }}>
        This page’s address holds your invite, so don’t send it to anyone else.
      </T>
    </Screen>
  );
}
