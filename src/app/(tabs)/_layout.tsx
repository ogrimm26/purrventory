import { useEffect, useState } from 'react';
import { Animated, Platform } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useMe } from '@/ui/useMe';
import { C, F } from '@/ui/theme';
import { useTheme } from '@/ui/settings';
import { fx } from '@/ui/feedback';
import { Icon } from '@/ui/components';
import type { IconName } from '@/ui/icons';

const NATIVE = Platform.OS !== 'web';

function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  const [v] = useState(() => new Animated.Value(focused ? 1 : 0));
  useEffect(() => {
    if (focused) {
      v.setValue(0);
      Animated.spring(v, { toValue: 1, friction: 3, tension: 200, useNativeDriver: NATIVE }).start();
    } else {
      Animated.timing(v, { toValue: 0, duration: 120, useNativeDriver: NATIVE }).start();
    }
  }, [focused, v]);
  return (
    <Animated.View
      style={{
        transform: [
          { scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.25, 1.12] }) },
          { translateY: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -5, -2] }) },
          { rotate: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-8deg', '0deg'] }) },
        ],
      }}
    >
      <Icon name={name} size={30} muted={!focused} />
    </Animated.View>
  );
}

const icon = (name: IconName) =>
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
