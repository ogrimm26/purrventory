import { memo, useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { artSvg } from './sparkArt';
import { evenly, lengthOf, poseOf, type Actor, type Clock } from './sparkPlan';
import { setBurstHost, setWindow, type Spot } from './spark';
import { C } from './theme';

/** Bursts on the phones: every piece of one burst follows one clock on the UI thread. In a browser, see burst.web.tsx. */
interface Burst {
  id: number;
  at: Spot;
  cast: Actor[];
}
/** This many bursts at once: the oldest makes room. */
const MOST = 4;
let seq = 0;

export function BurstHost() {
  const { width, height } = useWindowDimensions();
  useEffect(() => setWindow(width, height), [width, height]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  useEffect(() => setBurstHost((at, cast) => setBursts((l) => [...l.slice(1 - MOST), { id: ++seq, at, cast }])), []);
  if (!bursts.length) return null;
  return (
    <View pointerEvents="none" accessible={false} aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {bursts.map((b) => (
        <One key={b.id} burst={b} onDone={() => setBursts((l) => l.filter((x) => x.id !== b.id))} />
      ))}
    </View>
  );
}

const One = memo(
  function One({ burst, onDone }: { burst: Burst; onDone: () => void }) {
    const clock = useSharedValue(0); // 0 to 1, over the whole moment
    const ms = lengthOf(burst.cast);
    useEffect(() => {
      clock.set(withTiming(1, { duration: ms }));
      const t = setTimeout(onDone, ms + 80);
      return () => clearTimeout(t);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return burst.cast.map((a, i) => <Piece key={i} actor={a} at={burst.at} clock={clock} all={ms} />);
  },
  () => true, // it plays once, as it began
);

function Piece({ actor: a, at, clock, all }: { actor: Actor; at: Spot; clock: Clock; all: number }) {
  const { move, ms, at: from } = a;
  const [px, py] = a.pivot ?? [0.5, 0.5];
  // the hinge as a shift there and back: the same on every version of Android
  const hx = (px - 0.5) * a.w;
  const hy = (py - 0.5) * a.h;
  const style = useAnimatedStyle(() => {
    const t = evenly(clock.value) * all - from;
    const p = poseOf(move, t, ms);
    return {
      opacity: t < 0 || t >= ms ? 0 : p.seen,
      transform: [{ translateX: p.x + hx }, { translateY: p.y + hy }, { rotate: `${p.turn}deg` }, { scaleX: p.sx }, { scaleY: p.sy }, { translateX: -hx }, { translateY: -hy }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: at.x - a.w / 2, top: at.y - a.h / 2, width: a.w, height: a.h }, style]}>
      {/* bites need masks, which this app has never drawn on a phone: there the food goes down whole */}
      <SvgXml xml={artSvg('food' in a.art ? { ...a.art, bites: 0 } : a.art, C.catLine)} width={a.w} height={a.h} />
    </Animated.View>
  );
}
