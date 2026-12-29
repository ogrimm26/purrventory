import { Stack } from 'expo-router';
import { C, F } from './theme';
import { useTheme } from './settings';
import { BackButton } from './QuickBar';
import { PAGE, tintOf } from './tints';

/**
 * The app's screens. On phones, the platform's own stack with its own push and
 * modal; the browser has none, so AppStack.web.tsx animates the same screens.
 */
export function AppStack() {
  useTheme();
  /** The header is the top of the page's coloured band (PageTop.tsx), so it has its colour. */
  const top = (page: keyof typeof PAGE) => ({ headerStyle: { backgroundColor: tintOf(PAGE[page])[0] } });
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
      <Stack.Screen name="add" options={{ ...top('add'), headerLeft: () => <BackButton pair />, title: 'Add to the stash', presentation: 'modal' }} />
      <Stack.Screen name="item/[id]" options={{ title: '' }} />
      <Stack.Screen name="place/[id]" options={{ title: '' }} />
      <Stack.Screen name="putaway" options={{ ...top('putaway'), title: 'Put away' }} />
      <Stack.Screen name="share" options={{ ...top('share'), title: 'Share the list' }} />
      <Stack.Screen name="join" options={{ ...top('join'), title: '' }} />
      <Stack.Screen name="icon" options={{ ...top('icon'), title: '' }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="who" options={{ ...top('who'), title: '', headerShown: false }} />
    </Stack>
  );
}
