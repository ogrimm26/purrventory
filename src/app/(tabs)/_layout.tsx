import { Redirect, Tabs } from 'expo-router';
import { useMe } from '@/ui/useMe';
import { C, F } from '@/ui/theme';
import { useTheme } from '@/ui/settings';
import { fx } from '@/ui/feedback';
import { TabIcon } from '@/ui/animatedIcons';


const icon = (name: 'home' | 'search' | 'places' | 'cats') =>
  function TabBarIcon({ focused }: { focused: boolean }) {
    return <TabIcon name={name} focused={focused} />;
  };

export default function TabsLayout() {
  useTheme();
  const { data: me, loading } = useMe();
  if (!loading && !me) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => fx.select() }}
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink, fontSize: 20 },
        tabBarStyle: { backgroundColor: C.tabBar, borderTopColor: C.line, borderTopWidth: 2, height: 68, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: F.medium, fontSize: 12 },
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.inkSoft,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Purrventory', tabBarLabel: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="search" options={{ title: 'Do we have…?', tabBarLabel: 'Search', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="places" options={{ title: 'Hiding spots', tabBarLabel: 'Places', tabBarIcon: icon('places') }} />
      <Tabs.Screen name="cats" options={{ title: 'Cats & settings', tabBarLabel: 'Cats', tabBarIcon: icon('cats') }} />
    </Tabs>
  );
}
