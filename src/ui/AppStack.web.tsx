import { useEffect } from 'react';
import { Stack, type StackCardStyleInterpolator, type StackNavigationOptions } from 'expo-router/js-stack';
import { C, F } from './theme';
import { useTheme } from './settings';
import { BackButton } from './QuickBar';
import { D, EASE, useReducedMotion } from './motion';

const timing = (duration: number, easing: (t: number) => number) => ({ animation: 'timing' as const, config: { duration, easing } });

/** A page comes in from the right as it appears; the one below gives way a little. */
const push: StackCardStyleInterpolator = ({ current, next }) => ({
  cardStyle: {
    opacity: current.progress,
    transform: [
      { translateX: current.progress.interpolate({ inputRange: [0, 1], outputRange: [56, 0] }) },
      { translateX: next ? next.progress.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) : 0 },
    ],
  },
});
/** The Add form slides up over a dimmed screen. */
const rise: StackCardStyleInterpolator = ({ current, layouts }) => ({
  cardStyle: { transform: [{ translateY: current.progress.interpolate({ inputRange: [0, 1], outputRange: [layouts.screen.height, 0] }) }] },
  overlayStyle: { opacity: current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.3] }) },
});
const fade: StackCardStyleInterpolator = ({ current }) => ({ cardStyle: { opacity: current.progress } });

const STILL: StackNavigationOptions = { cardStyleInterpolator: fade, cardOverlayEnabled: false, transitionSpec: { open: timing(120, EASE.in), close: timing(120, EASE.in) } };
const PUSH: StackNavigationOptions = {
  gestureDirection: 'horizontal',
  cardStyleInterpolator: push,
  cardOverlayEnabled: false,
  transitionSpec: { open: timing(D.screen, EASE.in), close: timing(D.back, EASE.in) },
};
const RISE: StackNavigationOptions = {
  gestureDirection: 'vertical',
  cardStyleInterpolator: rise,
  cardOverlayEnabled: true,
  transitionSpec: { open: timing(260, EASE.in), close: timing(D.back, EASE.out) },
};

/**
 * The same screens as AppStack.tsx for the browser, where the native stack only
 * switches screens on and off. No swipe back: it would fight the browser's own.
 */
export function AppStack() {
  useTheme();
  const reduced = useReducedMotion();
  // each page is a separate download: fetch them once Home is up, or the first one to open slides in empty
  useEffect(() => {
    const t = setTimeout(
      () =>
        Promise.all([import('@/app/add'), import('@/app/item/[id]'), import('@/app/place/[id]'), import('@/app/(tabs)/search'), import('@/app/(tabs)/places'), import('@/app/(tabs)/cats')]).catch(
          () => {}, // offline for a moment: they load when opened, as before
        ),
      1200,
    );
    return () => clearTimeout(t);
  }, []);
  return (
    <Stack
      screenOptions={{
        animation: 'default', // off on the web unless asked for
        gestureEnabled: false,
        headerMode: 'screen',
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.ink,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink },
        headerShadowVisible: false,
        // exactly the window's height, so a page scrolls inside itself instead of growing the document
        cardStyle: { backgroundColor: C.bg, flex: 1, minHeight: 0, overflow: 'hidden' },
        ...(reduced ? STILL : PUSH),
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="add" options={{ title: 'Add to the stash', presentation: 'modal', ...(reduced ? {} : RISE) }} />
      <Stack.Screen name="item/[id]" options={{ title: '', headerLeft: () => <BackButton /> }} />
      <Stack.Screen name="place/[id]" options={{ title: '', headerLeft: () => <BackButton /> }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
    </Stack>
  );
}
