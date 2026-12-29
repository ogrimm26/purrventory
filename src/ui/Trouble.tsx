import { useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { Button, Icon, T } from './components';
import { useReducedMotion } from './motion';
import { Sprite } from './SpriteCat';
import { C, R, sticker } from './theme';
import { tintOf } from './tints';

/**
 * Until the app is there: paws where the page's first picture (public/index.html) had its own, as big, on a
 * warm disc that breathes. In a browser the compositor moves it by itself: React Native's Animated re-renders every
 * frame on the web, which once kept the app from ever taking over. A phone shows it still. A paw, not a cat: until the
 * database opens we don't know whose cat to show.
 */
export function Loading() {
  const disc = useRef<ComponentRef<typeof View>>(null);
  const still = useReducedMotion();
  useEffect(() => {
    // a view is the browser's own element there
    const el = disc.current as unknown as Partial<HTMLElement> | null;
    if (still || typeof document === 'undefined' || !el?.animate) return;
    const a = el.animate([{ transform: 'scale(0.9)' }, { transform: 'scale(1.06)' }], { duration: 900, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    return () => a.cancel();
  }, [still]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
      <View ref={disc} style={{ position: 'absolute', width: 132, height: 132, borderRadius: 66, backgroundColor: C.butter }} />
      <View style={{ zIndex: 1 }}>
        <Icon name="paw" size={72} />
      </View>
    </View>
  );
}

/** Something is in the way of the whole app: a cat in its box (the app's own, on its icon too), what is the matter, and one thing to do. */
export function Trouble({ title, words, action, onPress }: { title: string; words: string; action: string; onPress: () => void }) {
  const [face, edge] = tintOf('peach');
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: face }}>
      <View style={{ marginBottom: -14, zIndex: 1 }}>
        <Sprite name="hide_box" coat="ginger" height={120} />
      </View>
      <View style={{ width: '100%', maxWidth: 420, alignItems: 'center', gap: 12, padding: 20, paddingTop: 28, borderRadius: R.lg, borderWidth: 2, borderColor: edge, backgroundColor: C.card, boxShadow: sticker(edge) }}>
        <T weight="bold" size={21} style={{ textAlign: 'center' }}>
          {title}
        </T>
        <T style={{ textAlign: 'center' }}>{words}</T>
        <Button label={action} onPress={onPress} style={{ marginTop: 4, minWidth: 180 }} />
      </View>
    </View>
  );
}
