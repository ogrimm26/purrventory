import { useContext } from 'react';
import { useWindowDimensions, type Animated } from 'react-native';
import { CardAnimationContext } from 'expo-router/js-stack';
import { useReducedMotion } from './motion';

/** The shift that keeps something standing still on the screen while its page slides in or out. */
export function usePageSlide(): Animated.AnimatedInterpolation<number> | null {
  const { width } = useWindowDimensions();
  const card = useContext(CardAnimationContext);
  const reduced = useReducedMotion();
  if (!card || reduced) return null;
  return card.current.progress.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] });
}
