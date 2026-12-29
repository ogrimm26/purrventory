import { getPairing } from '@/sync/engine';
import { isApple, isStandalone, useIconInvite } from '@/sync/invite';
import type { Pairing } from '@/sync/pair';
import { useDbQuery } from '@/db/bus';
import { Redirect } from 'expo-router';
import { CatsTop } from '@/ui/CatsTop';
import { Card, T } from '@/ui/components';
import { Enter } from '@/ui/Enter';
import { Page } from '@/ui/PageTop';
import { Step } from '@/ui/Step';
import { PAGE } from '@/ui/tints';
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
    <Page tint={PAGE.icon}>
      <CatsTop tint={PAGE.icon} title="Put me on your home screen" />
      <Enter index={1} style={{ gap: 12 }}>
        <Card style={{ gap: 14 }}>
          <Step n={1} tint="lavender">
            <T weight="medium">Tap Share, then Add to Home Screen. Leave “Open as Web App” on.</T>
          </Step>
          <Step n={2} tint="mint">
            <T weight="medium">Open me from the new icon. Your list is there.</T>
          </Step>
          <T size={14} color={C.inkSoft}>
            No Share button? Look behind the three dots. An older icon that opens empty can go.
          </T>
        </Card>
        <T size={13} color={C.inkSoft} style={{ textAlign: 'center' }}>
          This page’s address holds your invite, so don’t send it to anyone else.
        </T>
      </Enter>
    </Page>
  );
}
