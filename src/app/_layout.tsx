import { Suspense, useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppStack } from '@/ui/AppStack';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useFonts, Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import { migrate } from '@/db/schema';
import { C } from '@/ui/theme';
import { SettingsProvider, useTheme } from '@/ui/settings';
import { OverlayHost } from '@/ui/overlay';
import { Button, Icon, T } from '@/ui/components';
import { useDayRollover } from '@/db/bus';
import { useReminderSync } from '@/ui/reminders';
import { begin } from '@/sync/engine';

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

/** Anything uncaught ends here instead of a blank page. The likeliest: the browser lets one tab at a time open the database. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  const busy = /access handle|NoModificationAllowed/i.test(`${error.name} ${error.message}`);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: C.bg }}>
      <Icon name="paw" size={72} />
      <T weight="bold" size={20} style={{ textAlign: 'center' }}>
        {busy ? 'Purrventory is open in another tab' : 'Something tripped over the cat'}
      </T>
      <T style={{ textAlign: 'center' }}>{busy ? 'Close the other tab, then try again. Your food list is safe.' : 'Your food list is still on this phone.'}</T>
      {/* a full reload: expo-sqlite remembers a failed opening until the page is loaded again */}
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
      <Suspense fallback={<Loading />}>
        <SQLiteProvider databaseName="purrventory.db" onInit={migrate} useSuspense>
          <SettingsProvider>
            <Shell />
          </SettingsProvider>
        </SQLiteProvider>
      </Suspense>
    </GestureHandlerRootView>
  );
}
