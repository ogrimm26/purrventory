import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Bars, BARS, FILL, lightOf, RING, type LightProps } from './lightParts';
import { useReducedMotion } from './motion';
import { evenly } from './sparkPlan';

/** A flash of light on a card or a button. Each new `id` plays it once. In a browser, see light.web.tsx. */
export function Light({ id, kind, color, radius, delay = 0 }: LightProps) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const clock = useSharedValue(1); // 0 to 1: the wait, then once through
  const look = lightOf(kind);
  const ms = reduced ? 520 : look.ms;
  const tint = reduced ? 0.6 : look.tint;
  const { shine } = look;
  useEffect(() => {
    if (!id) return;
    clock.set(0);
    clock.set(withTiming(1, { duration: delay + ms }));
  }, [id, delay, ms, clock]);
  const through = () => {
    'worklet';
    return (evenly(clock.value) * (delay + ms) - delay) / ms; // below 0 while it waits
  };
  const wash = useAnimatedStyle(() => {
    const t = through();
    return { opacity: t < 0 ? 0 : tint * (reduced ? Math.sin(Math.PI * Math.min(1, t)) : interpolate(t, [0, 0.2, 1], [1, 1, 0])) };
  });
  const bars = useAnimatedStyle(() => {
    const t = through();
    return { opacity: t > 0 && t < 1 ? shine : 0, transform: [{ translateX: interpolate(t, [0.08, 0.88], [-0.75 * width, 1.05 * width]) }] };
  });
  const ring = useAnimatedStyle(() => {
    const t = through();
    return { opacity: t < 0 ? 0 : interpolate(t, [0, 0.45, 1], [1, 1, 0]), transform: [{ scaleX: interpolate(t, [0, 0.45, 1], [0.94, 1, 1.02]) }, { scaleY: interpolate(t, [0, 0.45, 1], [0.8, 1, 1.08]) }] };
  });
  if (kind === 'ring') return reduced ? null : <Animated.View pointerEvents="none" style={[RING, { borderRadius: radius + 4, borderColor: color }, ring]} />;
  return (
    <View pointerEvents="none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[FILL, { borderRadius: radius, overflow: 'hidden' }]}>
      <Animated.View style={[FILL, { backgroundColor: color }, wash]} />
      {shine && !reduced ? (
        <Animated.View style={[BARS, bars]}>
          <Bars />
        </Animated.View>
      ) : null}
    </View>
  );
}
