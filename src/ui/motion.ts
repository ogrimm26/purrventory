import { AccessibilityInfo } from 'react-native';
import { useEffect, useState } from 'react';

/**
 * Follows the device's "reduce motion" setting everywhere we add delight.
 * Motion is a garnish in Purrventory, never a requirement for understanding
 * what changed on screen.
 */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (alive) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
