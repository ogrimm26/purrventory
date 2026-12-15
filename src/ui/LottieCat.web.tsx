import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import lottie from 'lottie-web/build/player/lottie_light';
import { SCENES, type Scene } from './lottieScenes';

/**
 * Web version: plays the same file with lottie-web's light SVG player, bundled
 * into the app (the native package's web player fetches its engine from a CDN).
 * The files have their After Effects expressions baked into keyframes, so the
 * light player (no expressions) shows them exactly as the phones do.
 */
export function LottieCat({ scene, width }: { scene: Scene; width: number }) {
  const s = SCENES[scene];
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!box.current) return;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const anim = lottie.loadAnimation({ container: box.current, renderer: 'svg', loop: true, autoplay: !still, animationData: s.source });
    if (still) anim.goToAndStop(Math.round(anim.totalFrames * 0.3), true);
    return () => anim.destroy();
  }, [s.source]);
  const full = width / (s.crop[2] - s.crop[0]);
  return (
    <View style={{ width, height: full * (s.crop[3] - s.crop[1]), overflow: 'hidden' }} accessibilityLabel={s.label} accessible>
      <div ref={box} style={{ position: 'absolute', width: full, height: full, left: -full * s.crop[0], top: -full * s.crop[1] }} />
    </View>
  );
}
