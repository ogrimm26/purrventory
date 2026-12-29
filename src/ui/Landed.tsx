import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Platform, View } from 'react-native';
import { Light } from './light';
import { D, EASE, SPRING, useReducedMotion } from './motion';
import { burst, spotOf } from './spark';

const NATIVE = Platform.OS !== 'web';
/** The page may still be sliding in when it hears what is new, ms. */
const WAIT = 200;

/** Round the number that counts it: when food arrives (a new `id`), the tile hops, a ring runs off it and sparks fly, also when the row itself is further down the page. */
export function Landed({ id, color, radius, children }: { id: number; color: string; radius: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [v] = useState(() => new Animated.Value(0));
  const [ring, setRing] = useState(0);
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => {
      spotOf(box.current, (at, _w, h) => burst({ x: at.x, y: at.y - h * 0.2 }, 'landed'));
      if (reduced) return;
      setRing(id);
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: D.pressIn, easing: EASE.in, useNativeDriver: NATIVE }),
        Animated.spring(v, { toValue: 0, ...SPRING.pop, useNativeDriver: NATIVE }),
      ]).start();
    }, WAIT);
    return () => clearTimeout(t);
  }, [id, v, reduced]);
  return (
    <View ref={box} style={{ flex: 1 }}>
      {ring ? <Light id={ring} kind="ring" color={color} radius={radius} /> : null}
      <Animated.View style={{ flex: 1, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }}>{children}</Animated.View>
    </View>
  );
}
