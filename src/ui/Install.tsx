import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useDbQuery } from '@/db/bus';
import { DEMO } from '@/db/demo';
import { listActive, type StockView } from '@/db/repo';
import { useSync } from '@/sync/engine';
import { isApple, isStandalone } from '@/sync/invite';
import { Button, Card, T } from './components';
import { useTheme } from './settings';
import { C } from './theme';

const WEB = Platform.OS === 'web' && typeof window !== 'undefined';

/** Chrome's own offer to install. It comes once, soon after the page loads, so it is caught here and kept for the button. */
type Offer = Event & { prompt: () => Promise<unknown> };
let offer: Offer | null = null;
const listeners = new Set<() => void>();
const keep = (o: Offer | null) => {
  offer = o;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
if (WEB && !DEMO) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // no banner of Chrome's: the card asks
    keep(e as Offer);
  });
  window.addEventListener('appinstalled', () => keep(null));
}

/** How to put Purrventory on this phone's home screen; nothing once it is there. */
export function InstallCard() {
  const canAsk = useSyncExternalStore(subscribe, () => !!offer, () => false);
  if (DEMO || isStandalone()) return null;
  if (isApple()) return <OnApple />;
  return canAsk ? <OnAndroid /> : null;
}

function OnApple() {
  useTheme();
  const router = useRouter();
  const { on: shares } = useSync();
  const { data: food } = useDbQuery(listActive, [], [] as StockView[]);
  if (shares)
    return (
      <Card style={{ gap: 10, backgroundColor: C.peach, borderColor: C.edgeToday }}>
        <T weight="bold" size={18}>
          Put me on your home screen
        </T>
        <T>The icon opens with this shared list already in it.</T>
        <Button label="Make the icon" icon="home" onPress={() => router.push('/icon')} />
      </Card>
    );
  return (
    <Card style={{ gap: 6, backgroundColor: C.peach, borderColor: C.edgeToday }}>
      <T weight="bold" size={18}>
        Put me on your home screen
      </T>
      <T>Tap Share, then Add to Home Screen. Then set up there: the home-screen app keeps its own list.</T>
      {food.length ? <T weight="medium">Save a copy below first, then bring it back in the new app.</T> : null}
      <T size={13} color={C.inkSoft}>
        No Share button? Look behind the three dots.
      </T>
    </Card>
  );
}

function OnAndroid() {
  useTheme();
  return (
    <Card style={{ gap: 10, backgroundColor: C.peach, borderColor: C.edgeToday }}>
      <T weight="bold" size={18}>
        Keep me close
      </T>
      <T>I open like any other app, even without signal, and your list comes along.</T>
      <Button
        label="Put it on my home screen"
        icon="home"
        onPress={() => {
          offer?.prompt().catch(() => {}); // Chrome asks in its own words
          keep(null); // an offer works once
        }}
      />
    </Card>
  );
}
