import { useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatFab, TabBarIcon } from './animatedIcons';
import { T } from './components';
import { fx } from './feedback';
import { useTheme } from './settings';
import { C, TAB_BAR } from './theme';
import { usePageSlide } from './usePageSlide';

const TABS = [
  { name: 'home', label: 'Home', href: '/' },
  { name: 'search', label: 'Shopping', href: '/search' },
  { name: 'places', label: 'Places', href: '/places' },
  { name: 'cats', label: 'Cats', href: '/cats' },
] as const;

/** The tab last open: pages on top of the tabs show it as chosen, because that's where Back goes. */
export const lastTab: { path: string } = { path: '/' };

/**
 * A screen outside the tabs (an item, a place) with the tab bar kept at the bottom, so you can jump anywhere
 * without going back to Home first. It belongs to the screen, so it comes and goes with it and nothing resizes.
 */
export function WithTabBar({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{children}</View>
      <QuickBar />
    </View>
  );
}

/** Same look as the real tab bar, and in the same place while the page slides. */
function QuickBar() {
  useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const still = usePageSlide();
  const [chosen, setChosen] = useState(lastTab.path);
  return (
    <Animated.View
      accessibilityRole="tablist"
      style={{ transform: still ? [{ translateX: still }] : undefined, flexDirection: 'row', backgroundColor: C.tabBar, borderTopColor: C.line, borderTopWidth: 2, height: TAB_BAR + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom }}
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
            setChosen(t.href); // at once, not when the page has gone
            if (router.canDismiss()) router.dismissAll();
            router.navigate(t.href);
          }}
          style={{ flex: 1, alignItems: 'center', paddingVertical: 5 }}
        >
          <TabBarIcon name={t.name} active={chosen === t.href} />
          {/* a little over its neighbours' room: "Shopping" needs it on a small phone with big text */}
          <T size={12} weight="medium" numberOfLines={1} color={chosen === t.href ? C.ink : C.inkSoft} style={{ marginHorizontal: -6 }}>
            {t.label}
          </T>
        </Pressable>,
      ])}
    </Animated.View>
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
      hitSlop={8}
      onPress={() => {
        fx.tap();
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
      style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      {/* drawn, not a "←": the font has none, so each phone put in its own */}
      <SvgXml
        width={26}
        height={26}
        xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M20 12H4.5M11 5l-7 7 7 7" fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
      />
    </Pressable>
  );
}
