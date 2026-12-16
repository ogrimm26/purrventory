import { Pressable, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatFab, TabIcon } from './animatedIcons';
import { T } from './components';
import { fx } from './feedback';
import { useTheme } from './settings';
import { C } from './theme';

const TABS = [
  { name: 'home', label: 'Home', href: '/' },
  { name: 'search', label: 'Search', href: '/search' },
  { name: 'places', label: 'Places', href: '/places' },
  { name: 'cats', label: 'Cats', href: '/cats' },
] as const;

/** Screens outside the tabs (an item, a place) that keep the tab bar at the bottom. */
export const wantsQuickBar = (path: string) => path.startsWith('/item/') || path.startsWith('/place/');

/**
 * The tab bar, kept at the bottom of item and place screens too, so you can
 * jump anywhere without going back to Home first. Same look as the real one.
 */
export function QuickBar() {
  useTheme();
  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  if (!wantsQuickBar(path)) return null;
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', backgroundColor: C.tabBar, borderTopColor: C.line, borderTopWidth: 2, height: 68 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom }}
    >
      {TABS.map((t, i) => [
        i === 2 ? (
          <View key="add" style={{ flex: 1, alignItems: 'center' }}>
            <CatFab onPress={() => router.push('/add')} />
          </View>
        ) : null,
        <Pressable
          key={t.name}
          accessibilityRole="tab"
          accessibilityLabel={t.label}
          onPress={() => {
            fx.select();
            if (router.canDismiss()) router.dismissAll();
            router.navigate(t.href);
          }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
        >
          <TabIcon name={t.name} focused={false} />
          <T size={12} weight="medium" color={C.inkSoft}>
            {t.label}
          </T>
        </Pressable>,
      ])}
    </View>
  );
}

/** Back arrow that always works: goes back, or home when there's nothing to go back to (a link opened directly). */
export function BackButton() {
  useTheme();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={12}
      onPress={() => {
        fx.tap();
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
      style={{ paddingHorizontal: 6, paddingVertical: 4 }}
    >
      <T size={26} weight="bold" color={C.ink}>
        ←
      </T>
    </Pressable>
  );
}
