import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

/** Where a slow move starts and ends. */
export interface Sway {
  x?: [number, number];
  y?: [number, number];
  /** degrees */
  turn?: [number, number];
  scale?: [number, number];
  opacity?: [number, number];
}

interface Props {
  move: Sway;
  ms: number;
  /** how far into the move it starts, so neighbours aren't in step */
  delay?: number;
  loop?: boolean;
  on: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

const at = (s: Sway, i: 0 | 1): Keyframe => ({
  transform: `translate(${s.x?.[i] ?? 0}px, ${s.y?.[i] ?? 0}px) rotate(${s.turn?.[i] ?? 0}deg) scale(${s.scale?.[i] ?? 1})`,
  ...(s.opacity ? { opacity: s.opacity[i] } : null),
});

/**
 * Slow, endless, cheap life for a piece of scenery: there and back, or over and over with `loop`. In a browser the
 * compositor moves it by itself (React Native's Animated would redraw it every frame for as long as the page is open);
 * on a phone the native driver does. `on` false: it stops where it is. Give the children no motion of their own.
 */
export function Alive(props: Props) {
  return Platform.OS === 'web' ? <OnWeb {...props} /> : <OnPhone {...props} />;
}

function OnWeb({ move, ms, delay, loop, on, style, children }: Props) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const anim = useRef<Animation | null>(null);
  const [first] = useState({ move, ms, delay, loop }); // scenery keeps its habits
  useEffect(() => {
    // a view is the browser's own element here
    const el = box.current as unknown as HTMLElement | null;
    if (!on || !el?.animate) return;
    anim.current ??= el.animate([at(first.move, 0), at(first.move, 1)], {
      duration: first.ms,
      delay: -(first.delay ?? 0), // already under way
      iterations: Infinity,
      direction: first.loop ? 'normal' : 'alternate',
      easing: first.loop ? 'linear' : 'ease-in-out',
    });
    const a = anim.current;
    a.play();
    return () => a.pause();
  }, [on, first]);
  useEffect(
    () => () => {
      anim.current?.cancel();
      anim.current = null;
    },
    [],
  );
  return (
    <View ref={box} pointerEvents="none" style={style}>
      {children}
    </View>
  );
}

function OnPhone({ move, ms, loop, on, style, children }: Props) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return;
    const go = (to: number, duration: number) => Animated.timing(v, { toValue: to, duration, easing: loop ? Easing.linear : Easing.inOut(Easing.quad), useNativeDriver: true });
    const a = Animated.loop(loop ? go(1, ms) : Animated.sequence([go(1, ms), go(0, ms)]));
    a.start();
    return () => a.stop();
  }, [on, loop, ms, v]);
  const between = (range: [number, number]) => v.interpolate({ inputRange: [0, 1], outputRange: range });
  const turn = move.turn && v.interpolate({ inputRange: [0, 1], outputRange: move.turn.map((d) => `${d}deg`) });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          opacity: move.opacity ? between(move.opacity) : 1,
          transform: [{ translateX: move.x ? between(move.x) : 0 }, { translateY: move.y ? between(move.y) : 0 }, { rotate: turn ?? '0deg' }, { scale: move.scale ? between(move.scale) : 1 }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
