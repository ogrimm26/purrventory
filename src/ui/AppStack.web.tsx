import { useEffect } from 'react';
import { Easing } from 'react-native';
import { Stack, type StackCardStyleInterpolator, type StackNavigationOptions } from 'expo-router/js-stack';
import { C, F } from './theme';
import { useTheme } from './settings';
import { BackButton } from './QuickBar';
import { EASE, useReducedMotion } from './motion';
import { PAGE, tintOf } from './tints';

const timing = (duration: number, easing: (t: number) => number) => ({ animation: 'timing' as const, config: { duration, easing } });

/** Its own layer, so the browser moves a finished picture instead of repainting the page every frame. */
const LAYER = { willChange: 'transform' } as object;
/** A solid page slides over the one below, which gives way a quarter as far and dims: never two pages mixed. */
const push: StackCardStyleInterpolator = ({ current, next, layouts }) => ({
  cardStyle: {
    ...LAYER,
    transform: [
      { translateX: current.progress.interpolate({ inputRange: [0, 1], outputRange: [layouts.screen.width, 0] }) },
      { translateX: next ? next.progress.interpolate({ inputRange: [0, 1], outputRange: [0, -0.25 * layouts.screen.width] }) : 0 },
    ],
  },
  overlayStyle: { opacity: current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.12] }) },
  shadowStyle: { opacity: current.progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0], extrapolate: 'clamp' }) },
});
/** The Add form slides up over a dimmed screen. */
const rise: StackCardStyleInterpolator = ({ current, layouts }) => ({
  cardStyle: { ...LAYER, transform: [{ translateY: current.progress.interpolate({ inputRange: [0, 1], outputRange: [layouts.screen.height, 0] }) }] },
  overlayStyle: { opacity: current.progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.3] }) },
});
const fade: StackCardStyleInterpolator = ({ current }) => ({ cardStyle: { opacity: current.progress } });

const STILL: StackNavigationOptions = { cardStyleInterpolator: fade, cardOverlayEnabled: false, transitionSpec: { open: timing(120, EASE.in), close: timing(120, EASE.in) } };
/** Quick off the mark but not a jump: the first frame has only just begun to move. */
const GLIDE = Easing.bezier(0.32, 0.72, 0, 1);
/** Down and away: it starts at once, so the tap is answered, and is still going when it leaves. */
const SINK = Easing.bezier(0.3, 0.3, 0.6, 1);
const PUSH: StackNavigationOptions = {
  gestureDirection: 'horizontal',
  cardStyleInterpolator: push,
  cardOverlayEnabled: true,
  cardShadowEnabled: true,
  transitionSpec: { open: timing(290, GLIDE), close: timing(230, GLIDE) }, // going back is quicker: you know the page you return to
};
const RISE: StackNavigationOptions = {
  gestureDirection: 'vertical',
  cardStyleInterpolator: rise,
  cardOverlayEnabled: true,
  transitionSpec: { open: timing(300, GLIDE), close: timing(220, SINK) },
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
        Promise.all([import('@/app/add'), import('@/app/item/[id]'), import('@/app/place/[id]'), import('@/app/putaway'), import('@/app/(tabs)/search'), import('@/app/(tabs)/places'), import('@/app/(tabs)/cats')])
          .then(() => Promise.all([import('@/app/share'), import('@/app/join'), import('@/app/who')])) // seldom opened: after the rest
          .catch(() => {}), // offline for a moment: they load when opened, as before
      1200,
    );
    return () => clearTimeout(t);
  }, []);
  const card = { backgroundColor: C.bg, flex: 1, minHeight: 0, overflow: 'hidden' } as const;
  /** The header is the top of the page's coloured band (PageTop.tsx), so it has its colour. */
  const top = (page: keyof typeof PAGE) => ({ headerStyle: { backgroundColor: tintOf(PAGE[page])[0] } });
  const withBar = { ...card, overflow: 'visible' } as const; // its tab bar stands still while the page slides (usePageSlide)
  return (
    <Stack
      screenOptions={{
        detachPreviousScreen: false, // or going straight to a tab from two pages deep shows an empty screen
        animation: 'default', // off on the web unless asked for
        gestureEnabled: false,
        headerMode: 'screen',
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.ink,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink },
        headerShadowVisible: false,
        headerLeft: () => <BackButton />,
        // exactly the window's height, so a page scrolls inside itself instead of growing the document
        cardStyle: card,
        ...(reduced ? STILL : PUSH),
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="add" options={{ ...top('add'), headerLeft: () => <BackButton pair />, title: 'Add to the stash', presentation: 'modal', cardStyle: { ...card, borderTopLeftRadius: 24, borderTopRightRadius: 24 }, ...(reduced ? {} : RISE) }} />
      <Stack.Screen name="item/[id]" options={{ title: '', cardStyle: withBar }} />
      <Stack.Screen name="place/[id]" options={{ title: '', cardStyle: withBar }} />
      <Stack.Screen name="putaway" options={{ ...top('putaway'), title: 'Put away' }} />
      <Stack.Screen name="share" options={{ ...top('share'), title: 'Share the list' }} />
      <Stack.Screen name="join" options={{ ...top('join'), title: '' }} />
      <Stack.Screen name="icon" options={{ ...top('icon'), title: '' }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="who" options={{ ...top('who'), title: '', headerShown: false }} />
    </Stack>
  );
}
