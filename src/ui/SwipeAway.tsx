import { createContext, useContext, useEffect, useId, useState, type ComponentRef, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { ItemIcon, T } from './components';
import { fx } from './feedback';
import { D, SPRING, useReducedMotion } from './motion';
import { burst, spotOf } from './spark';
import { artSvg, BIN_BOX, type Food } from './sparkArt';
import { evenly, type Clock } from './sparkPlan';
import { C, currentScheme, EDGE, R } from './theme';
import { companionInteraction } from './companionState';

/** Drag bookkeeping, kept outside render: when the last drag ended, and whether one is under way. */
function makeGuard(setShield: (on: boolean) => void) {
  let last = 0;
  let active = false;
  return {
    on: () => {
      active = true;
      last = Date.now();
      setShield(true);
    },
    off: () => {
      if (!active) return; // a tap that never became a drag must still open the row
      active = false;
      last = Date.now();
      setTimeout(() => setShield(false), 60);
    },
    check: () => active || Date.now() - last < 350,
  };
}

/** Where the bin stands, for the puff of dust when its lid claps: asked then, not while drawing. */
function makeBin() {
  let view: ComponentRef<typeof View> | null = null;
  return {
    set: (v: ComponentRef<typeof View> | null) => {
      view = v;
    },
    puff: () =>
      spotOf(view, (at) => {
        burst({ x: at.x - 20, y: at.y + 8 }, 'dust', { n: 2, arc: [-215, -165] });
        burst({ x: at.x + 14, y: at.y + 8 }, 'dust', { n: 1, arc: [-40, -10] });
      }),
  };
}

/** Rows inside a SwipeAway ask this before acting on a press: true just after a drag (the release isn't a tap). */
const Guard = createContext<() => boolean>(() => false);
export const useSwipeGuard = () => useContext(Guard);

/** The bin under a row: how wide, and how far from the row's right end. */
const BIN = 37;
const BIN_RIGHT = 20;
/** After letting go, ms: the food is in and the lid claps; the row closes up. */
const CLAP = 260;
const CLOSE = 440;

/**
 * Swipe a row to the left to throw it out. The bin shows underneath as the row
 * slides and lifts its lid; past a third of the width (or with a quick flick)
 * the colour deepens, and letting go throws it out: `onSwipe` runs at once, so
 * it is saved even if you leave straight away, the `food` tumbles into the bin,
 * and `onGone` when the lid has clapped, for the list to close up.
 * Otherwise it springs back. Vertical scrolling still works: the swipe only
 * starts on a clearly sideways drag.
 */
export function SwipeAway({ children, onSwipe, onGone, food, label = 'Throw out', enabled = true }: { children: ReactNode; onSwipe: () => void; onGone: () => void; food?: Food; label?: string; enabled?: boolean }) {
  const who = useId() + ':swipe'; // its own hold on the cats' quiet moment, let go if the row leaves mid-swipe
  useEffect(() => () => companionInteraction(false, who), [who]);
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const armed = useSharedValue(0);
  const ready = useSharedValue(0); // follows `armed`, with a spring
  const wiggle = useSharedValue(1); // 0 to 1: once through
  const fall = useSharedValue(0); // 0 to 1 from letting go to CLOSE: the food, the lid and the end on one clock, or it would clap on nothing
  const [size, setSize] = useState({ w: width - 32, h: 74 });
  // while dragging, a shield over the row takes the release, so letting go isn't also a tap on the row
  const [shield, setShield] = useState(false);
  const [g] = useState(() => makeGuard(setShield));
  const shieldOn = g.on;
  const shieldOff = g.off;
  const guard = g.check;
  const [bin] = useState(makeBin);
  const puff = bin.puff;

  const [thrown, setThrown] = useState(false);
  const throwOut = () => {
    setThrown(true); // on its way: no second drag
    fx.discarded();
    onSwipe();
    // timers, not the animation's own end: the list has to close up even if this row has left by then
    setTimeout(onGone, reducedMotion ? 0 : CLOSE);
    if (reducedMotion) return;
    setTimeout(puff, CLAP + 30);
  };
  const tick = () => fx.touch(); // letting go is what is heard

  const pan = Gesture.Pan()
    .enabled(enabled && !thrown)
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onStart(() => {
      scheduleOnRN(shieldOn);
      scheduleOnRN(companionInteraction, true, who);
    })
    .onFinalize(() => {
      scheduleOnRN(shieldOff);
      scheduleOnRN(companionInteraction, false, who);
    })
    .onUpdate((e) => {
      // left only; a little give to the right
      x.value = e.translationX < 0 ? e.translationX : e.translationX * 0.15;
      const now = x.value < -width * 0.33 + (armed.value ? 12 : 0) ? 1 : 0; // a trembling finger on the line isn't a buzz each way
      if (now !== armed.value) {
        armed.value = now;
        ready.value = reducedMotion ? now : withSpring(now, SPRING.pop);
        if (now && !reducedMotion) {
          wiggle.value = 0;
          wiggle.value = withTiming(1, { duration: 380 });
        }
        scheduleOnRN(tick);
      }
    })
    .onEnd((e) => {
      const fling = e.velocityX < -900;
      if (armed.value || fling) {
        scheduleOnRN(throwOut);
        x.value = withTiming(-width * 1.1, { duration: reducedMotion ? 0 : D.pressOut });
        if (reducedMotion) return;
        ready.value = withSpring(1, SPRING.pop); // a flick gets here without having been past the line
        fall.value = withTiming(1, { duration: CLOSE });
      } else {
        x.value = withSpring(0, SPRING.snap);
        armed.value = 0;
        ready.value = withTiming(0, { duration: D.micro });
      }
    });

  const row = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }], // slides straight (a tilt hides which item it is)
  }));
  const near = (v: number) => {
    'worklet';
    return interpolate(-v, [0, width * 0.33], [0, 1], Extrapolation.CLAMP);
  };
  const tub = useAnimatedStyle(() => {
    const ms = CLOSE * evenly(fall.value);
    const squash = interpolate(ms, [CLAP - 10, CLAP + 30, CLAP + 80, CLAP + 120], [0, 1, -0.4, 0], Extrapolation.CLAMP);
    const size = 0.66 + 0.24 * near(x.value) + 0.16 * ready.value;
    const w = evenly(wiggle.value);
    return {
      opacity: interpolate(-x.value, [16, 50], [0, 1], Extrapolation.CLAMP),
      // stands on its foot: squashed by the lid, it stays on the ground
      transform: [{ translateY: 23 }, { rotate: `${-15 * Math.sin(w * Math.PI * 5) * (1 - w)}deg` }, { scaleX: size * (1 + 0.18 * squash) }, { scaleY: size * (1 - 0.24 * squash) }, { translateY: -20 }],
    };
  });
  const says = useAnimatedStyle(() => ({ opacity: interpolate(-x.value, [70, 125], [0, 1], Extrapolation.CLAMP) }));
  const deep = useAnimatedStyle(() => ({ opacity: Math.min(1, ready.value * 2), transform: [{ scale: Math.max(0, ready.value) }] }));
  const toBin = size.w / 2 - BIN_RIGHT - BIN / 2;
  const under = useAnimatedStyle(() => {
    const gone = interpolate(CLOSE * evenly(fall.value), [CLOSE - 110, CLOSE - 10], [0, 1], Extrapolation.CLAMP); // all of it slips into the bin
    return {
      opacity: interpolate(-x.value, [0, 40], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateX: toBin * gone * gone }, { scale: 1 - gone * gone }],
    };
  });

  return (
    <View onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height - EDGE })}>
      <View style={{ overflow: 'hidden' }}>
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              bottom: EDGE, // level with the card's face
              borderRadius: R.md,
              backgroundColor: C.rose,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 8,
              paddingRight: BIN_RIGHT,
              overflow: 'hidden',
            },
            under,
          ]}
        >
          {/* far enough: a deeper colour spreads from the bin */}
          <Animated.View style={[{ position: 'absolute', right: BIN_RIGHT + BIN / 2 - width, top: '50%', marginTop: -width, width: width * 2, height: width * 2, borderRadius: width, backgroundColor: currentScheme() === 'dark' ? '#7D3347' : '#FF9DB0' }, deep]} />
          <Animated.View style={[{ maxWidth: 88 }, says]}>
            <T weight="bold" size={12} color={C.ink} numberOfLines={3} style={{ textAlign: 'right' }}>
              {label}
            </T>
          </Animated.View>
          <Animated.View style={tub}>
            <View ref={(v) => bin.set(v)}>
              <BinCat x={x} ready={ready} fall={fall} reach={width * 0.33} />
            </View>
          </Animated.View>
        </Animated.View>
        <GestureDetector gesture={pan} touchAction="pan-y">
          <Animated.View style={row}>
            <Guard.Provider value={guard}>{children}</Guard.Provider>
            {shield ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
          </Animated.View>
        </GestureDetector>
      </View>
      {/* there from the start of the drag, so that letting go finds it ready */}
      {(shield || thrown) && food && !reducedMotion ? <Tumble food={food} fall={fall} {...size} /> : null}
    </View>
  );
}

/** The bin with a cat's ears: it lifts its lid as you come nearer, and shuts its eyes on what it gets. */
function BinCat({ x, ready, fall, reach }: { x: Clock; ready: Clock; fall: Clock; reach: number }) {
  const h = (BIN * BIN_BOX.h) / BIN_BOX.w;
  const down = () => {
    'worklet';
    return interpolate(CLOSE * evenly(fall.value), [CLAP - 60, CLAP], [0, 1], Extrapolation.CLAMP); // 1: the lid is on
  };
  const lid = useAnimatedStyle(() => ({
    // about its hinge at the back
    transform: [
      { translateX: -0.37 * BIN },
      { translateY: -0.12 * h },
      { rotate: `${-(16 * interpolate(-x.value, [0, reach], [0, 1], Extrapolation.CLAMP) + 44 * ready.value) * (1 - down())}deg` },
      { translateX: 0.37 * BIN },
      { translateY: 0.12 * h },
    ],
  }));
  const glad = useAnimatedStyle(() => ({ opacity: down() === 1 ? 1 : 0 }));
  const all = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;
  const layer = (bin: 'back' | 'front' | 'lid', shut?: boolean) => <SvgXml xml={artSvg({ bin, shut }, C.catLine)} width={BIN} height={h} />;
  return (
    <View style={{ width: BIN, height: h }}>
      <View style={all}>{layer('back')}</View>
      <View style={all}>{layer('front')}</View>
      <Animated.View style={[all, glad]}>{layer('front', true)}</Animated.View>
      <Animated.View style={[all, lid]}>{layer('lid')}</Animated.View>
    </View>
  );
}

/** The food hops off its card and tumbles into the bin. */
function Tumble({ food, fall, w, h }: { food: Food; fall: Clock; w: number; h: number }) {
  const style = useAnimatedStyle(() => {
    const p = (CLOSE * evenly(fall.value)) / (CLAP - 15);
    const to = w - BIN_RIGHT - BIN / 2;
    return {
      opacity: p > 0 && p < 1 ? 1 : 0,
      transform: [
        { translateX: interpolate(p, [0, 1], [to * 0.16, to]) - 19 },
        // up and over, and down past the rim
        { translateY: h / 2 - 19 - Math.sin(Math.PI * Math.min(1, p * 0.94)) * (h * 0.5 + 20) },
        { rotate: `${330 * p}deg` },
        { scale: interpolate(p, [0, 0.2, 0.7, 1], [0.8, 1.15, 1, 0.42]) },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <ItemIcon name={food.name} category={food.category} size={38} />
    </Animated.View>
  );
}
