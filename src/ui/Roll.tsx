import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { D, EASE, useReducedMotion } from './motion';

const NATIVE = Platform.OS !== 'web';

/**
 * Words that change in place, like a counter's wheel: the old ones roll up out of the window and the new ones follow
 * them in from below, one after the other and never one through the other. `id`: which words these are.
 */
export function Roll({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const [now, setNow] = useState<{ id: string; words: ReactNode; old: ReactNode }>({ id, words: children, old: null });
  if (now.id !== id) setNow({ id, words: children, old: now.words });
  const [v] = useState(() => new Animated.Value(1)); // 1: the new ones are in place
  const [h, setH] = useState(0);
  const old = now.id === id ? now.old : now.words;
  // before it is seen, or the new words show in place for a frame
  useLayoutEffect(() => {
    if (still || old == null) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: D.screen, easing: EASE.in, useNativeDriver: NATIVE }).start(({ finished }) => finished && setNow((n) => (n.id === id ? { ...n, old: null } : n)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, still, v]);
  const high = h || 40;
  return (
    <View style={[{ overflow: 'hidden' }, style]} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [high, 0] }) }] }}>{children}</Animated.View>
      {old != null && !still ? (
        <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: 0, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -high] }) }] }}>
          {old}
        </Animated.View>
      ) : null}
    </View>
  );
}
