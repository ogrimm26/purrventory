import type { ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatFab, TabIcon } from './animatedIcons';
import { T } from './components';
import { fx } from './feedback';
import { useTheme } from './settings';
import { TabPill } from './TabPill';
import { openTab, TABS, useOpenTab } from './tabs';
import { C, TAB_BAR } from './theme';
import { usePageSlide } from './usePageSlide';
import { COLUMN, useColumn } from './wide';

/**
 * A screen outside the tabs (an item, a place) with the tab bar kept at the bottom, so you can jump anywhere
 * without going back to Home first. It belongs to the screen, so it comes and goes with it and nothing resizes.
 */
export function WithTabBar({ children }: { children: ReactNode }) {
  const still = usePageSlide();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{children}</View>
      {/* in the same place while the page slides */}
      <Animated.View style={{ transform: still ? [{ translateX: still }] : undefined }}>
        <TabBar />
      </Animated.View>
    </View>
  );
}

/** Held sideways, a phone has no height to spare: the names go beside the icons. */
const SLIM = 48;

/** The tab bar, the same one under the tabs and under the pages on top of them. The cat button in the middle opens the Add screen. */
export function TabBar() {
  const dark = useTheme() === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useColumn();
  const chosen = useOpenTab();
  const slim = height < 480 && width > height;
  const inner = Math.min(width - insets.left - insets.right, COLUMN);
  const slot = inner / (TABS.length + 1);
  const at = TABS.findIndex((t) => t.href === chosen);
  return (
    <View
      style={{ alignItems: 'center', backgroundColor: C.tabBar, borderTopColor: C.line, borderTopWidth: 2, height: (slim ? SLIM : TAB_BAR) + insets.bottom, paddingTop: slim ? 0 : 6, paddingBottom: insets.bottom }}
    >
      <View accessibilityRole="tablist" style={{ flex: 1, flexDirection: 'row', width: inner }}>
        <TabPill at={at < 2 ? at : at + 1} slot={slot} top={slim ? 6 : 5} width={slim ? Math.min(slot - 6, 112) : 56} height={slim ? 34 : 32} color={dark ? C.peach : C.butter /* the house icon is peach itself */} />
        {TABS.map((t, i) => [
          i === 2 ? (
            <View key="add" style={{ flex: 1, alignItems: 'center' }}>
              <CatFab size={slim ? 44 : 54} onPress={() => router.push('/add')} />
            </View>
          ) : null,
          <Pressable
            key={t.name}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: i === at }}
            onPress={() => {
              fx.select();
              openTab(t.href); // at once, not when the page has gone
              if (router.canDismiss()) router.dismissAll();
              router.navigate(t.href);
            }}
            style={{ flex: 1, alignItems: 'center', justifyContent: slim ? 'center' : 'flex-start', flexDirection: slim ? 'row' : 'column', gap: slim ? 5 : 0, paddingVertical: slim ? 0 : 5 }}
          >
            <View style={{ width: slim ? 28 : 56, height: 32, alignItems: 'center', justifyContent: 'center' }}>
              <TabIcon name={t.name} focused={i === at} size={28} />
            </View>
            {/* a little over its neighbours' room: "Shopping" needs it on a small phone with big text */}
            <T size={12} weight="medium" numberOfLines={1} color={i === at ? C.ink : C.inkSoft} style={{ marginHorizontal: slim ? 0 : -6 }}>
              {t.label}
            </T>
          </Pressable>,
        ])}
      </View>
    </View>
  );
}

/** Back arrow that always works: goes back, or home when there's nothing to go back to (a link opened directly). `pair`: over a page in two columns. */
export function BackButton({ pair }: { pair?: boolean }) {
  useTheme();
  const router = useRouter();
  const { side } = useColumn(pair);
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
      style={({ pressed }) => ({ marginLeft: side, minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: pressed ? -3 : 0 }] })}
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
