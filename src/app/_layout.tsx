import { Suspense } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BackButton, QuickBar } from '@/ui/QuickBar';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { useFonts, Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import { migrate } from '@/db/schema';
import { C, F } from '@/ui/theme';
import { SettingsProvider, useTheme } from '@/ui/settings';
import { OverlayHost } from '@/ui/overlay';
import { Icon } from '@/ui/components';
import { useReminderSync } from '@/ui/reminders';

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
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.ink,
          headerTitleStyle: { fontFamily: F.bold, color: C.ink },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add" options={{ title: 'Add to the stash', presentation: 'modal' }} />
        <Stack.Screen name="item/[id]" options={{ title: '', headerLeft: () => <BackButton /> }} />
        <Stack.Screen name="place/[id]" options={{ title: '', headerLeft: () => <BackButton /> }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack>
      <QuickBar />
      <OverlayHost />
    </View>
  );
}

// In the browser preview: our warm border is the focus ring, so drop the browser's own black-and-white ring.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const st = document.createElement('style');
  st.textContent = 'input:focus, textarea:focus, input:focus-visible, textarea:focus-visible { outline: none !important; box-shadow: none !important; }';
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
