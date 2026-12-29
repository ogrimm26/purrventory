import type { ReactNode } from 'react';
import { View } from 'react-native';
import { T } from './components';
import { useTheme } from './settings';
import { tintOf, type Tint } from './tints';

/** One step of a few: its number on a disc of its own colour, and what to do beside it. */
export function Step({ n, tint, children }: { n: number; tint: Tint; children: ReactNode }) {
  useTheme();
  const [face, edge] = tintOf(tint);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: edge, backgroundColor: face, alignItems: 'center', justifyContent: 'center' }}>
        <T weight="bold" size={18}>
          {n}
        </T>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
