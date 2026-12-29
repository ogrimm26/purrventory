import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, Tabs, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMe, useMembers } from '@/ui/useMe';
import { C, F, roomStyle, TAB_BAR, type Room } from '@/ui/theme';
import { useTheme } from '@/ui/settings';
import { fx } from '@/ui/feedback';
import { CatFab, TabBarIcon } from '@/ui/animatedIcons';
import { lastTab } from '@/ui/QuickBar';
import { D, EASE, useReducedMotion } from '@/ui/motion';

type TabsOptions = Extract<React.ComponentProps<typeof Tabs>['screenOptions'], object>;

/** The tab you're in slides aside and fades, then the next one comes in from its own side: never both at once. */
const SHIFT: TabsOptions = {
  animation: 'shift',
  transitionSpec: { animation: 'timing', config: { duration: D.back, easing: EASE.in } },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({ inputRange: [-1, -0.5, 0, 0.5, 1], outputRange: [0, 0, 1, 0, 0] }),
      transform: [{ translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-20, 0, 20] }) }],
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
  useEffect(() => {
    lastTab.path = last;
  }, [last]);
  return last === PATHS[name];
}
/** Each tab is a room of its own colour (theme.ts). */
const wall = (room: Room) => ({ headerStyle: { backgroundColor: roomStyle(room).top } });
const icon = (name: Name) =>
  function Icon() {
    return <TabBarIcon name={name} active={useTabOpen(name)} />;
  };

export default function TabsLayout() {
  useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { data: me, loading } = useMe();
  const { data: members, loading: counting } = useMembers();
  // cats but no me: this phone's person was removed, or it has just joined a household
  if (!loading && !counting && !me) return <Redirect href={members.length ? '/who' : '/onboarding'} />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => fx.select() }}
      screenOptions={{
        ...(reduced ? FADE : SHIFT),
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink, fontSize: 26 },
        tabBarStyle: { backgroundColor: C.tabBar, borderTopColor: C.line, borderTopWidth: 2, height: TAB_BAR + insets.bottom, paddingTop: 6 },
        tabBarIconStyle: { width: 56, height: 32 },
        tabBarLabelStyle: { fontFamily: F.medium, fontSize: 12, marginHorizontal: -11 }, // over the tab's own padding: "Shopping" needs it on a small phone with big text
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.inkSoft,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ ...wall('home'), title: 'Purrventory', tabBarLabel: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="search" options={{ ...wall('shopping'), title: 'Shopping', tabBarLabel: 'Shopping', tabBarIcon: icon('search') }} />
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
      <Tabs.Screen name="places" options={{ ...wall('places'), title: 'Food hiding spots', tabBarLabel: 'Places', tabBarIcon: icon('places') }} />
      <Tabs.Screen name="cats" options={{ ...wall('cats'), title: 'Cats & settings', tabBarLabel: 'Cats', tabBarIcon: icon('cats') }} />
    </Tabs>
  );
}
