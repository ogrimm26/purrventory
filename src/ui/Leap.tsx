import { useEffect, useState, type ComponentRef, type RefObject } from 'react';
import { Animated, Easing, Platform, type View } from 'react-native';
import { ItemIcon } from './components';

const NATIVE = Platform.OS !== 'web';
/** From the tray to the plate, ms. */
export const LEAP_MS = 270;

/** A square on the screen: its middle, and how wide it is. */
export interface Spot {
  x: number;
  y: number;
  size: number;
}
type Box = RefObject<ComponentRef<typeof View> | null>;
/** Where these views are, measured from the top left corner of `page`. In a browser at once; a phone answers a moment later. */
export function spotsOf(page: Box, boxes: Box[], then: (s: Spot[]) => void) {
  const all = [page, ...boxes].map((b) => b.current);
  if (all.some((el) => !el)) return;
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const got = (i: number, x: number, y: number, w: number, h: number) => {
    rects[i] = { x, y, w, h };
    if (rects.filter(Boolean).length < all.length) return;
    const [at, ...rest] = rects;
    then(rest.map((r) => ({ x: r.x - at.x + r.w / 2, y: r.y - at.y + r.h / 2, size: r.w })));
  };
  all.forEach((el, i) => {
    if (Platform.OS === 'web') {
      const b = (el as unknown as HTMLElement).getBoundingClientRect();
      got(i, b.left, b.top, b.width, b.height);
    } else el!.measureInWindow((x, y, w, h) => got(i, x, y, w, h));
  });
}

export interface Jump {
  id: number;
  food: { name: string; category: string };
  from: Spot;
  to: Spot;
}

/** A food on its way from the tray to the plate: up in an arc and down, growing to its new size, and gone as the plate's own takes over in the same place. */
export function Leap({ jump, onLand }: { jump: Jump; onLand: () => void }) {
  const [t] = useState(() => new Animated.Value(0));
  const { from, to, food } = jump;
  useEffect(() => {
    const a = Animated.timing(t, { toValue: 1, duration: LEAP_MS, easing: Easing.linear, useNativeDriver: NATIVE });
    a.start(({ finished }) => finished && onLand());
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);
  const up = Math.min(90, 40 + Math.abs(to.y - from.y) * 0.12); // how high it goes above the straight line
  const steps = Array.from({ length: 11 }, (_, i) => i / 10);
  const ease = (x: number) => x * x * (3 - 2 * x);
  const along = (a: number, b: number, lift = 0) => t.interpolate({ inputRange: steps, outputRange: steps.map((x) => a + (b - a) * ease(x) - lift * 4 * x * (1 - x)) });
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        left: -to.size / 2,
        top: -to.size / 2,
        width: to.size,
        height: to.size,
        transform: [{ translateX: along(from.x, to.x) }, { translateY: along(from.y, to.y, up) }, { rotate: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', to.x < from.x ? '-14deg' : '14deg', '0deg'] }) }, { scale: along(from.size / to.size, 1) }],
      }}
    >
      <ItemIcon name={food.name} category={food.category} size={to.size} />
    </Animated.View>
  );
}
