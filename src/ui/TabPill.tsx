import { useEffect, useRef } from 'react';
import { Animated, Platform, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from './motion';

const NATIVE = Platform.OS !== 'web';

/**
 * The pill under the chosen tab glides to the next one like a drop of water: the end in front sets off first, the one
 * behind follows, so it stretches on the way and closes up as it lands. Its two ends (in tabs from the left) are shared
 * by every bar: the one on a page that slides away and the one beneath it move as one.
 */
const ends = { left: new Animated.Value(0), right: new Animated.Value(0), at: 0 };
const FRONT = { stiffness: 460, damping: 40, mass: 1 }; // no bounce: at the last tab it would run off the screen
const BEHIND = { stiffness: 250, damping: 30, mass: 1 }; // never overshoots, or it would cross the front

function glide(to: number, still: boolean) {
  const { left, right, at } = ends;
  if (to === at) return;
  ends.at = to;
  if (still) {
    left.setValue(to);
    right.setValue(to);
    return;
  }
  const go = (v: Animated.Value, how: typeof FRONT) => Animated.spring(v, { toValue: to, ...how, useNativeDriver: NATIVE }).start();
  go(left, to < at ? FRONT : BEHIND);
  go(right, to < at ? BEHIND : FRONT);
}

/** `slot`: how wide one tab is, and `at` the one it is on. `width`, `height`: of the pill at rest. */
export function TabPill({ at, slot, top, width, height, color }: { at: number; slot: number; top: number; width: number; height: number; color: string }) {
  const still = useReducedMotion();
  const here = useRef(false); // a bar opens with the pill in place
  useEffect(() => {
    glide(at, still || !here.current);
    here.current = true;
  }, [at, still]);
  const px = (v: Animated.Value, shift: number) => v.interpolate({ inputRange: [0, 1], outputRange: [shift, slot + shift] });
  const start = (slot - width) / 2;
  const body = width - height; // between the middles of its two round ends
  const end: ViewStyle = { position: 'absolute', left: 0, top, width: height, height, borderRadius: height / 2, backgroundColor: color };
  const long = Animated.subtract(ends.right, ends.left);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Animated.View style={[end, { transform: [{ translateX: px(ends.left, start) }] }]} />
      <Animated.View style={[end, { transform: [{ translateX: px(ends.right, start + body) }] }]} />
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top,
          width: body + 2, // a hair under each end, so no seam shows
          height,
          backgroundColor: color,
          transform: [
            { translateX: Animated.multiply(Animated.add(px(ends.left, start), px(ends.right, start)), 0.5) },
            { translateX: height / 2 - 1 },
            { scaleX: long.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + slot / body], extrapolateLeft: 'clamp' }) },
          ],
        }}
      />
    </View>
  );
}
