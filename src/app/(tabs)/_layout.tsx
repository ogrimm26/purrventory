import { Text } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useMe } from '@/ui/useMe';
import { C, F } from '@/ui/theme';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: focused ? 24 : 21, opacity: focused ? 1 : 0.6 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  const { data: me, loading } = useMe();
  if (!loading && !me) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: F.bold, color: C.ink, fontSize: 20 },
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: C.line, borderTopWidth: 2, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: F.medium, fontSize: 12 },
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.inkSoft,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Purrventory', tabBarLabel: 'Home', tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="search" options={{ title: 'Do we have…?', tabBarLabel: 'Search', tabBarIcon: icon('🔍') }} />
      <Tabs.Screen name="places" options={{ title: 'Hiding spots', tabBarLabel: 'Places', tabBarIcon: icon('📦') }} />
      <Tabs.Screen name="cats" options={{ title: 'The household', tabBarLabel: 'Cats', tabBarIcon: icon('🐾') }} />
    </Tabs>
  );
}
