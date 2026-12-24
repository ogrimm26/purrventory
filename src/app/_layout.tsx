import { Suspense, useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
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
import { useReducedMotion } from '@/ui/motion';

function Loading() {
  const reduced = useReducedMotion();
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const step = (toValue: number) => Animated.timing(breath, { toValue, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [breath, reduced]);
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
      <Animated.View style={{ transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }}>
        <Icon name="paw" size={72} muted />
      </Animated.View>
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
