import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import type { EnterProps } from './Enter';
import { useReducedMotion } from './motion';

/** How far behind the page each part hangs, px: like carriages after an engine. */
const LAG = { side: 20, below: 16 };
const MS = 300;

/**
 * A part of a page that arrives with it, once. It is there from the first frame, never faded: it only trails the page
 * a little and catches up. The browser's compositor moves it by itself, so it stays smooth while the page is being made.
 */
export function Enter({ children, index = 0, from = 'side', style }: EnterProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const still = useReducedMotion();
  const first = useRef({ index, from, still });
  useLayoutEffect(() => {
    const f = first.current;
    // a view is the browser's own element here
    const el = box.current as unknown as HTMLElement | null;
    if (f.still || !f.index || !el?.animate) return;
    const d = LAG[f.from] * Math.min(f.index, 4);
    const a = el.animate([{ transform: f.from === 'side' ? `translateX(${d}px)` : `translateY(${d}px)` }, { transform: 'none' }], {
      duration: MS + 25 * Math.min(f.index, 4),
      easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)',
    });
    return () => a.cancel();
  }, []);
  return (
    <View ref={box} style={style}>
      {children}
    </View>
  );
}
