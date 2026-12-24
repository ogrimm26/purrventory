import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, useWindowDimensions, View } from 'react-native';
import { SPRITES, SPRITE_SRC } from '@/cats/sprites';
import { FRAME_LIFT } from '@/cats/spriteScale';
import { AIR_MS, gallopPlan, NUDGE, PRINT_MS, STRIDE, STRIDE_MS } from './catMoves';
import { Icon } from './components';
import { useReducedMotion } from './motion';
import { coatId, sized } from './SpriteCat';

const NATIVE = Platform.OS !== 'web';
const H = 64;
const MARGIN = 8; // room under the feet for the drawing's soft edge

/** A value per drawing, switching (not sliding) from one to the next as the stride goes round. */
function perFrame(value: (f: number) => number) {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  let t = 0;
  for (const [f, ms] of STRIDE) {
    inputRange.push(t, t + ms - 0.01);
    outputRange.push(value(f), value(f));
    t += ms;
  }
  return { inputRange, outputRange };
}
/** One smooth arc from the push to the landing, then along the ground until the next push. */
const ARC = (() => {
  const n = 10;
  const inputRange = Array.from({ length: n + 1 }, (_, i) => (i * AIR_MS) / n);
  return { inputRange: [...inputRange, STRIDE_MS], outputRange: [...inputRange.map((t) => -0.2 * H * (1 - (2 * (t / AIR_MS) - 1) ** 2)), 0] };
})();

/**
 * "All gone!": the household's cat gallops across the screen, left to right,
 * leaving paw prints that fade. `bottom` is how far its feet are from the
 * screen's bottom edge. Runs when `run` is above 0, once per mount or new `run`.
 */
export function Gallop({ coat, run, bottom, onDone }: { coat: string; run: number; bottom: number; onDone: () => void }) {
  const reduce = useReducedMotion();
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (run > 0 && reduce) done.current();
  }, [run, reduce]);
  if (run <= 0 || reduce) return null;
  return <Run key={run} coat={coat} bottom={bottom} onDone={() => done.current()} />;
}

/** Everything (place, height, drawing, prints) follows one clock, so nothing can drift apart or miss a frame. */
function Run({ coat, bottom, onDone }: { coat: string; bottom: number; onDone: () => void }) {
  const { width } = useWindowDimensions();
  const [plan] = useState(() => gallopPlan(width));
  const [t] = useState(() => new Animated.Value(0));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const late = setTimeout(() => setReady(true), 400); // in case the picture never says it has loaded
    return () => clearTimeout(late);
  }, []);
  const end = useRef(onDone);
  useEffect(() => {
    if (!ready) return;
    const go = Animated.timing(t, { toValue: plan.totalMs, duration: plan.totalMs, easing: Easing.linear, useNativeDriver: NATIVE });
    go.start(({ finished }) => finished && end.current());
    return () => go.stop();
  }, [ready, t, plan]);

  const s = SPRITES.leap;
  const box = sized('leap', H);
  const k = box / (s.h - 2 * s.pad);
  const w = s.w * k;
  const [moves] = useState(() => {
    const stride = Animated.modulo(t, STRIDE_MS);
    return {
      x: t.interpolate({ inputRange: [0, plan.runMs], outputRange: [plan.from - w / 2, plan.to - w / 2], extrapolate: 'clamp' }),
      arc: stride.interpolate(ARC),
      // the strip's drawings already float: put each on the ground, so the arc is the only height
      ground: stride.interpolate(perFrame((f) => (FRAME_LIFT.leap?.[f] ?? 0) * box + (NUDGE[f] ?? 0))),
      frame: stride.interpolate(perFrame((f) => -f * w)),
    };
  });
  return (
    <View pointerEvents="none" accessible={false} style={{ position: 'absolute', left: 0, right: 0, bottom: bottom - MARGIN, height: H * 1.8, overflow: 'hidden' }}>
      {plan.prints.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            bottom: MARGIN + (i % 2 ? 7 : 0),
            opacity: t.interpolate({ inputRange: [p.at, p.at + 50, p.at + 350, p.at + PRINT_MS], outputRange: [0, 0.8, 0.8, 0], extrapolate: 'clamp' }),
            transform: [{ rotate: '90deg' }],
          }}
        >
          <Icon name="paw" size={16} />
        </Animated.View>
      ))}
      <Animated.View
        style={{ position: 'absolute', left: 0, bottom: MARGIN - s.pad * k, width: w, height: s.h * k, overflow: 'hidden', transform: [{ translateX: moves.x }, { translateY: moves.arc }, { translateY: moves.ground }] }}
      >
        <Animated.Image
          fadeDuration={0}
          source={SPRITE_SRC[coatId(coat)].leap}
          onLoad={() => setReady(true)}
          resizeMode="stretch"
          style={{ position: 'absolute', left: 0, top: 0, width: w * s.frames, height: s.h * k, transform: [{ translateX: moves.frame }] }}
        />
      </Animated.View>
    </View>
  );
}
