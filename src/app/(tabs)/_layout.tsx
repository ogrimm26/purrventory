import { useEffect } from 'react';
import { View } from 'react-native';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { useMe, useMembers } from '@/ui/useMe';
import { C, F, roomStyle, type Room } from '@/ui/theme';
import { useTheme } from '@/ui/settings';
import { TabBar } from '@/ui/QuickBar';
import { openTab } from '@/ui/tabs';
import { D, EASE, useReducedMotion } from '@/ui/motion';
import { useColumn } from '@/ui/wide';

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

/** Each tab is a room of its own colour (theme.ts). */
const wall = (room: Room) => ({ headerStyle: { backgroundColor: roomStyle(room).top } });

export default function TabsLayout() {
  useTheme();
  const reduced = useReducedMotion();
  const { side } = useColumn();
  const path = usePathname();
  useEffect(() => openTab(path), [path]); // also when a link or Back opens it
  const { data: me, loading } = useMe();
  const { data: members, loading: counting } = useMembers();
  // cats but no me: this phone's person was removed, or it has just joined a household
  if (!loading && !counting && !me) return <Redirect href={members.length ? '/who' : '/onboarding'} />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            ...(reduced ? FADE : SHIFT),
            headerStyle: { backgroundColor: C.bg },
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: F.bold, color: C.ink, fontSize: 26, marginLeft: side }, // over the page's column on a wide screen
            tabBarStyle: { display: 'none' }, // ours is below: one bar for the tabs and the pages on top of them
            sceneStyle: { backgroundColor: C.bg },
          }}
        >
          <Tabs.Screen name="index" options={{ ...wall('home'), title: 'Purrventory' }} />
          <Tabs.Screen name="search" options={{ ...wall('shopping'), title: 'Shopping' }} />
          <Tabs.Screen name="new" options={{ title: 'Add' }} />
          <Tabs.Screen name="places" options={{ ...wall('places'), title: 'Food hiding spots' }} />
          <Tabs.Screen name="cats" options={{ ...wall('cats'), title: 'Cats & settings' }} />
        </Tabs>
      </View>
      <TabBar />
    </View>
  );
}
