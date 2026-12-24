import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon, T } from './components';
import { fx } from './feedback';
import { D, SPRING, useReducedMotion } from './motion';
import { C, EDGE, R } from './theme';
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

/** Rows inside a SwipeAway ask this before acting on a press: true just after a drag (the release isn't a tap). */
const Guard = createContext<() => boolean>(() => false);
export const useSwipeGuard = () => useContext(Guard);

/**
 * Swipe a row to the left to throw it out. The bin shows underneath as the row
 * slides; past a third of the width (or with a quick flick) letting go throws it
 * out: `onSwipe` runs at once, so it is saved even if you leave straight away,
 * and `onGone` when the row has slid off the screen, for the list to close up.
 * Otherwise it springs back. Vertical scrolling still works: the swipe only
 * starts on a clearly sideways drag.
 */
export function SwipeAway({ children, onSwipe, onGone, label = 'Throw out', enabled = true }: { children: ReactNode; onSwipe: () => void; onGone: () => void; label?: string; enabled?: boolean }) {
  const who = useId() + ':swipe'; // its own hold on the cats' quiet moment, let go if the row leaves mid-swipe
  useEffect(() => () => companionInteraction(false, who), [who]);
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const armed = useSharedValue(0);
  // while dragging, a shield over the row takes the release, so letting go isn't also a tap on the row
  const [shield, setShield] = useState(false);
  const [g] = useState(() => makeGuard(setShield));
  const shieldOn = g.on;
  const shieldOff = g.off;
  const guard = g.check;

  const [thrown, setThrown] = useState(false);
  const throwOut = () => {
    setThrown(true); // on its way: no second drag
    fx.discarded();
    onSwipe();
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
        scheduleOnRN(tick);
      }
    })
    .onEnd((e) => {
      const fling = e.velocityX < -900;
      if (armed.value || fling) {
        scheduleOnRN(throwOut);
        x.value = withTiming(-width * 1.1, { duration: reducedMotion ? 0 : D.pressOut }, () => scheduleOnRN(onGone));
      } else {
        x.value = withSpring(0, SPRING.snap);
        armed.value = 0;
      }
    });

  const row = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }], // slides straight (a tilt hides which item it is)
  }));
  const bin = useAnimatedStyle(() => {
    const p = interpolate(-x.value, [0, width * 0.33], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: 0.7 + 0.3 * p + (armed.value ? 0.12 : 0) }],
    };
  });
  const under = useAnimatedStyle(() => ({
    opacity: interpolate(-x.value, [0, 40], [0, 1], Extrapolation.CLAMP),
  }));

  return (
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
            alignItems: 'flex-end',
            justifyContent: 'center',
            paddingRight: 22,
          },
          under,
        ]}
      >
        <Animated.View style={[{ alignItems: 'center', gap: 2 }, bin]}>
          <Icon name="trash" size={26} />
          <T weight="bold" size={12} color={C.ink}>
            {label}
          </T>
        </Animated.View>
      </Animated.View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={row}>
          <Guard.Provider value={guard}>{children}</Guard.Provider>
          {shield ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} /> : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
