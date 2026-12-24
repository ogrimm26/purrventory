import { Suspense } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppStack } from '@/ui/AppStack';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { useFonts, Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import { migrate } from '@/db/schema';
import { C } from '@/ui/theme';
import { SettingsProvider, useTheme } from '@/ui/settings';
import { OverlayHost } from '@/ui/overlay';
import { Icon } from '@/ui/components';
import { useReminderSync } from '@/ui/reminders';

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
  useReminderSync();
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

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fredoka_400Regular,
    Fredoka_500Medium,
    Fredoka_600SemiBold,
  });
  if (!fontsLoaded) return <Loading />;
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
