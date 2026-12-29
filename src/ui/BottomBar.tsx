import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './settings';
import { C, R } from './theme';
import { COLUMN } from './wide';

/** How far the page runs on behind the bar's round corners. */
const LAP = R.lg;

/** What a page comes to, always in reach at its foot: the page scrolls away behind its round top. `gap`: the keyboard is up, and has the bottom of the screen. */
export function BottomBar({ children, gap }: { children: ReactNode; gap?: boolean }) {
  useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        marginTop: -LAP,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 10 + (gap ? 0 : insets.bottom),
        backgroundColor: C.tabBar,
        borderTopLeftRadius: R.lg,
        borderTopRightRadius: R.lg,
        borderWidth: 2,
        borderBottomWidth: 0,
        borderColor: C.line,
      }}
    >
      <View style={{ gap: 6, width: '100%', maxWidth: COLUMN - 32, alignSelf: 'center' }}>{children}</View>
    </View>
  );
}
