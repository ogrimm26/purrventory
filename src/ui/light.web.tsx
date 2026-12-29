import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Bars, BARS, FILL, lightOf, RING, type LightProps } from './lightParts';
import { useReducedMotion } from './motion';

const EASE_OUT = 'cubic-bezier(0.2,0.8,0.2,1)';

/** A flash of light on a card or a button, played by the browser itself: nothing of ours draws while it runs. Each new `id` plays it once. */
export function Light({ id, kind, color, radius, delay = 0 }: LightProps) {
  const reduced = useReducedMotion();
  const wash = useRef<ComponentRef<typeof View>>(null);
  const bars = useRef<ComponentRef<typeof View>>(null);
  const ring = useRef<ComponentRef<typeof View>>(null);
  const { ms, shine, tint } = lightOf(kind);
  useLayoutEffect(() => {
    if (!id) return;
    const runs: Animation[] = [];
    const play = (el: ComponentRef<typeof View> | null, frames: Keyframe[], o: KeyframeAnimationOptions) => {
      const run = (el as unknown as HTMLElement | null)?.animate(frames, o);
      if (run) runs.push(run);
    };
    if (reduced) play(wash.current, [{ opacity: 0 }, { opacity: 0.6 }, { opacity: 0 }], { duration: 520, delay });
    else {
      if (tint) play(wash.current, [{ opacity: tint }, { opacity: tint, offset: 0.2 }, { opacity: 0 }], { duration: ms, delay, easing: 'ease-out' });
      if (shine) play(bars.current, [{ transform: 'translateX(-75%)', opacity: shine }, { transform: 'translateX(105%)', opacity: shine }], { duration: ms * 0.8, delay: delay + ms * 0.08, easing: 'cubic-bezier(0.35,0,0.35,1)' });
      if (kind === 'ring') play(ring.current, [{ opacity: 1, transform: 'scale(0.94,0.8)' }, { opacity: 1, transform: 'scale(1,1)', offset: 0.45 }, { opacity: 0, transform: 'scale(1.02,1.08)' }], { duration: ms, delay, easing: EASE_OUT });
    }
    return () => runs.forEach((r) => r.cancel());
  }, [id, kind, delay, ms, shine, tint, reduced]);
  const hidden: ViewStyle = { opacity: 0 };
  return kind === 'ring' ? (
    <View ref={ring} pointerEvents="none" aria-hidden style={[RING, hidden, { borderRadius: radius + 4, borderColor: color }]} />
  ) : (
    <View pointerEvents="none" aria-hidden style={[FILL, { borderRadius: radius, overflow: 'hidden' }]}>
      <View ref={wash} style={[FILL, hidden, { backgroundColor: color }]} />
      {shine ? (
        <View ref={bars} style={[BARS, hidden]}>
          <Bars />
        </View>
      ) : null}
    </View>
  );
}
