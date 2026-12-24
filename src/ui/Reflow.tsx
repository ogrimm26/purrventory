import type { ReactNode } from 'react';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { D } from './motion';

export { LayoutAnimationConfig } from 'react-native-reanimated';

const SLIDE = LinearTransition.duration(D.enter);
// what leaves is gone before the rest closes up over it, and what comes waits for its place to open
const COME = FadeIn.duration(140).delay(100);
const GO = FadeOut.duration(70);

/**
 * One cell of a list that closes up smoothly: when others come, go or change places it glides to its new spot.
 * With `fades` it also fades in and out itself; only for a list whose screen stays mounted (on the web, cells of a
 * closed screen would otherwise linger to finish fading). Reanimated skips all of it with reduced motion.
 * Give it no transform or opacity of its own: put those inside.
 */
export function Cell({ children, fades, gap = 8 }: { children: ReactNode; fades?: boolean; gap?: number }) {
  return (
    <Animated.View layout={SLIDE} entering={fades ? COME : undefined} exiting={fades ? GO : undefined} style={{ paddingBottom: gap, maxWidth: '100%' }}>
      {children}
    </Animated.View>
  );
}
