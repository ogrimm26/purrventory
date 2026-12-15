import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { SCENES, type Scene } from './lottieScenes';

/** A ready-made Lottie cat scene, cropped to its drawing and looping (still when reduce-motion is on). */
export function LottieCat({ scene, width }: { scene: Scene; width: number }) {
  const s = SCENES[scene];
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill);
  }, []);
  const full = width / (s.crop[2] - s.crop[0]);
  return (
    <View style={{ width, height: full * (s.crop[3] - s.crop[1]), overflow: 'hidden' }} accessibilityLabel={s.label} accessible>
      <LottieView
        source={s.source}
        autoPlay={!still}
        loop
        progress={still ? 0.3 : undefined}
        style={{ position: 'absolute', width: full, height: full, left: -full * s.crop[0], top: -full * s.crop[1] }}
      />
    </View>
  );
}
