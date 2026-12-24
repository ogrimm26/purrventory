import { Suspense, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppStack } from '@/ui/AppStack';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useFonts, Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import { migrate } from '@/db/schema';
import { C, PALETTES } from '@/ui/theme';
import { SettingsProvider, useTheme } from '@/ui/settings';
import { OverlayHost } from '@/ui/overlay';
import { Button, Icon, T } from '@/ui/components';
import { useDayRollover } from '@/db/bus';
import { useReminderSync } from '@/ui/reminders';
import { begin } from '@/sync/engine';
import { useInviteLink } from '@/sync/invite';
import { listActive } from '@/db/repo';
import { keepData } from '@/ui/keepData';
import { OneWindow, useLetGo } from '@/ui/oneWindow';
import { useOffline } from '@/ui/offline';
import '@/ui/Install'; // here from the start: Chrome's offer to install comes before the card is on screen

/** Stands still on purpose: on the web an Animated loop re-renders every frame, which kept the app from ever taking over. */
function Loading() {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: C.bg,
      }}
    >
      {/* a paw, not a cat: until the database opens we don't know whose cat to show */}
      <Icon name="paw" size={72} muted />
    </View>
  );
}

function Shell() {
  const scheme = useTheme();
  const db = useSQLiteContext();
  useEffect(() => begin(db), [db]); // keeps the list in step with the other phone, if they share one
  useInviteLink();
  useLetGo(db);
  useEffect(() => {
    listActive(db).then((food) => food.length && keepData(), () => {});
  }, [db]);
  useOffline();
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // the browser's own bars and the page behind the app, in the app's colours
    document.documentElement.className = scheme === 'dark' ? 'night' : '';
    document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((m) => (m.content = PALETTES[scheme].bg));
  }, [scheme]);
  useReminderSync();
  useDayRollover();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AppStack />
      <OverlayHost />
    </View>
  );
}

// In the browser: our warm border and soft ring are the focus ring, so drop the browser's own black-and-white one.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const st = document.createElement('style');
  st.textContent = 'input:focus, textarea:focus, input:focus-visible, textarea:focus-visible { outline: none !important; }';
  document.head.appendChild(st);
}

/** When we last tried again by ourselves: once is enough. */
const RETRIED = 'purr-retried';
const justRetried = () => {
  try {
    return Date.now() - Number(sessionStorage.getItem(RETRIED)) < 15_000;
  } catch {
    return true;
  }
};

/**
 * Anything uncaught ends here instead of a blank page. The likeliest: the browser lets one window at a time open the
 * database (OneWindow sorts that out, unless the other window has an older version), or won't keep a list at all.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  const busy = /access ?handle|NoModificationAllowed/i.test(`${error.name} ${error.message}`);
  const [refused, setRefused] = useState<boolean | null>(Platform.OS === 'web' ? null : false); // null: not known yet
  const [again] = useState(() => Platform.OS === 'web' && busy && !justRetried());
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // a full reload: expo-sqlite remembers a failed opening until the page is loaded again
    if (again) {
      const t = setTimeout(() => {
        sessionStorage.setItem(RETRIED, String(Date.now()));
        window.location.reload();
      }, 1000); // the other window may only just have closed
      return () => clearTimeout(t);
    }
    let alive = true;
    const known = (no: boolean) => alive && setRefused(no);
    if (navigator.storage?.getDirectory) navigator.storage.getDirectory().then(() => known(false), () => known(true));
    else Promise.resolve().then(() => known(true));
    return () => {
      alive = false;
    };
  }, [again]);
  if (again || refused === null) return <Loading />;
  const [title, words] = busy
    ? ['Purrventory is open in another window', 'Close the other window, then try again. Your food list is safe.']
    : refused
      ? ['Nowhere to keep your list', 'This browser won’t let me keep your list. Private windows can do that. Try a normal window.']
      : ['Something tripped over the cat', 'Your food list is still on this phone.'];
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: C.bg }}>
      <Icon name="paw" size={72} />
      <T weight="bold" size={20} style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T style={{ textAlign: 'center' }}>{words}</T>
      <Button label="Try again" onPress={() => (Platform.OS === 'web' ? window.location.reload() : retry())} />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_400Regular,
    Fredoka_500Medium,
    Fredoka_600SemiBold,
  });
  if (!fontsLoaded && !fontError) return <Loading />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <OneWindow loading={<Loading />}>
        <Suspense fallback={<Loading />}>
          <SQLiteProvider databaseName="purrventory.db" onInit={migrate} useSuspense>
            <SettingsProvider>
              <Shell />
            </SettingsProvider>
          </SQLiteProvider>
        </Suspense>
      </OneWindow>
    </GestureHandlerRootView>
  );
}
