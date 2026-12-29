import { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { Mood } from '@/cats/catSvg';
import { Mascot } from './SpriteCat';
import { useTheme } from './settings';
import { C, placeTint } from './theme';

/** The colour behind each coat: one it stands out from. */
const BEHIND: Record<string, Parameters<typeof placeTint>[0]> = {
  ginger: 'fridge',
  grey: 'shelf',
  tuxedo: 'store',
  calico: 'counter',
  siamese: 'freezer',
  midnight: 'shelf',
  cream: 'fridge',
  lilac: 'counter',
  peach: 'freezer',
};
export const behind = (coat: string) => placeTint(BEHIND[coat] ?? 'fridge');

/** Sun rays and a floor, in a rounded square: like the picture on a sticker. */
const backdrop = (ray: string) => {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const p = (t: number) => `${(48 + 80 * Math.cos(t)).toFixed(1)} ${(52 + 80 * Math.sin(t)).toFixed(1)}`;
    return `M48 52L${p(a)}L${p(a + Math.PI / 12)}z`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><path d="${rays}" fill="${ray}" opacity="0.3"/><path d="M0 78q48-10 96 0v18H0z" fill="${ray}" opacity="0.65"/><ellipse cx="48" cy="86" rx="27" ry="4.500" fill="#3B2A2C" opacity="0.16"/></svg>`;
};

/** A cat in a frame of its own colour. The cat stands in front of the frame, so its ears and tail are never cut. */
export function Portrait({ coat, mood, size = 88, noPet }: { coat: string; mood: Mood; size?: number; noPet?: boolean }) {
  useTheme();
  const [tint, edge] = behind(coat);
  const xml = useMemo(() => backdrop(edge), [edge]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: size * 0.075 }}>
      <View
        pointerEvents="none"
        aria-hidden
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: size * 0.25, borderWidth: 2, borderColor: edge, backgroundColor: C.card, padding: 3, boxShadow: `0px 3px 0px ${edge}` }}
      >
        <View style={{ flex: 1, borderRadius: size * 0.25 - 5, overflow: 'hidden', backgroundColor: tint }}>
          <SvgXml xml={xml} width="100%" height="100%" />
        </View>
      </View>
      <Mascot coat={coat} mood={mood} height={size * 0.8} noPet={noPet} />
    </View>
  );
}
