import { Stack } from 'expo-router';
import { C, F } from './theme';
import { useTheme } from './settings';
import { BackButton } from './QuickBar';

/**
 * The app's screens. On phones, the platform's own stack with its own push and
 * modal; the browser has none, so AppStack.web.tsx animates the same screens.
 */
export function AppStack() {
  useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.ink,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink },
        headerShadowVisible: false,
        headerLeft: () => <BackButton />,
        contentStyle: { backgroundColor: C.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="add" options={{ title: 'Add to the stash', presentation: 'modal' }} />
      <Stack.Screen name="item/[id]" options={{ title: '' }} />
      <Stack.Screen name="place/[id]" options={{ title: '' }} />
      <Stack.Screen name="putaway" options={{ title: 'Put away' }} />
      <Stack.Screen name="share" options={{ title: 'Share the list' }} />
      <Stack.Screen name="join" options={{ title: '' }} />
      <Stack.Screen name="icon" options={{ title: '' }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="who" options={{ title: '', headerShown: false }} />
    </Stack>
  );
}
