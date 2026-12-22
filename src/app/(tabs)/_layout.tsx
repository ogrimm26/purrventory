import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, Tabs, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMe } from '@/ui/useMe';
import { C, F, TAB_BAR } from '@/ui/theme';
import { useTheme } from '@/ui/settings';
import { fx } from '@/ui/feedback';
import { CatFab, TabBarIcon } from '@/ui/animatedIcons';
import { D, EASE, useReducedMotion } from '@/ui/motion';

type TabsOptions = Extract<React.ComponentProps<typeof Tabs>['screenOptions'], object>;

/** The tab you're in slides out a little and fades, the next one follows from the side it sits on. */
const SHIFT: TabsOptions = {
  animation: 'shift',
  transitionSpec: { animation: 'timing', config: { duration: D.back, easing: EASE.in } },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
      transform: [{ translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-28, 0, 28] }) }],
    },
  }),
};
const FADE: TabsOptions = { animation: 'fade', transitionSpec: { animation: 'timing', config: { duration: 120 } } };

type Name = 'home' | 'search' | 'places' | 'cats';
const PATHS: Record<Name, string> = { home: '/', search: '/search', places: '/places', cats: '/cats' };

/**
 * The bar draws each icon twice, chosen and not, and swaps them, so `focused` never changes for either copy: ask the
 * address which tab is open, or the icon can't react to being chosen. An item page keeps the tab it was opened from.
 */
function useTabOpen(name: Name) {
  const path = usePathname();
  const [last, setLast] = useState(path);
  if (path !== last && Object.values(PATHS).includes(path)) setLast(path);
  return last === PATHS[name];
}
const icon = (name: Name) =>
  function Icon({ focused }: { focused: boolean }) {
    const open = useTabOpen(name);
    return <TabBarIcon name={name} active={focused && open} />;
  };

export default function TabsLayout() {
  useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { data: me, loading } = useMe();
  if (!loading && !me) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => fx.select() }}
      screenOptions={{
        ...(reduced ? FADE : SHIFT),
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink, fontSize: 20 },
        tabBarStyle: { backgroundColor: C.tabBar, borderTopColor: C.line, borderTopWidth: 2, height: TAB_BAR + insets.bottom, paddingTop: 6 },
        tabBarIconStyle: { width: 56, height: 32 },
        tabBarLabelStyle: { fontFamily: F.medium, fontSize: 12 },
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.inkSoft,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Purrventory', tabBarLabel: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="search" options={{ title: 'Do we have…?', tabBarLabel: 'Search', tabBarIcon: icon('search') }} />
      <Tabs.Screen
        name="new"
        options={{
          title: 'Add',
          // not a real tab: the raised cat button in the middle of the bar opens the Add screen
          tabBarButton: () => (
            <View style={{ flex: 1, alignItems: 'center' }}>
              <CatFab onPress={() => router.push('/add')} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="places" options={{ title: 'Hiding spots', tabBarLabel: 'Places', tabBarIcon: icon('places') }} />
      <Tabs.Screen name="cats" options={{ title: 'Cats & settings', tabBarLabel: 'Cats', tabBarIcon: icon('cats') }} />
    </Tabs>
  );
}
