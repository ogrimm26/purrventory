import { View, type ViewStyle } from 'react-native';
import { currentScheme } from './theme';

export interface LightProps {
  id: number;
  /** `welcome`: a row that has just arrived. `glint`: a button whose work is done. `ring`: something chosen. */
  kind: 'welcome' | 'glint' | 'ring';
  color?: string;
  radius: number;
  /** ms to wait first, for a page that is still sliding in */
  delay?: number;
}

/** How long, how bright the shine that sweeps over it, how strong the wash of colour. White light is kinder at night. */
export const lightOf = (kind: LightProps['kind']) => {
  const night = currentScheme() === 'dark';
  return kind === 'welcome' ? { ms: 720, shine: night ? 0.3 : 0.95, tint: night ? 0.75 : 1 } : kind === 'glint' ? { ms: 460, shine: 0.6, tint: 0 } : { ms: 340, shine: 0, tint: 0 };
};

export const FILL: ViewStyle = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 };
/** As wide as what it lights, so it crosses it whatever its size. */
export const BARS: ViewStyle = { position: 'absolute', left: 0, right: 0, top: -12, bottom: -12 };
export const RING: ViewStyle = { position: 'absolute', left: -4, right: -4, top: -4, bottom: -4, borderWidth: 4 };

/** The glint of a sticker held to the light: one broad band and a thin one after it. */
export function Bars() {
  const bar = (left: `${number}%`, width: `${number}%`, opacity: number): ViewStyle => ({ position: 'absolute', top: -30, bottom: -30, left, width, opacity, backgroundColor: '#fff', transform: [{ rotate: '20deg' }] });
  return (
    <>
      <View style={bar('18%', '5%', 0.7)} />
      <View style={bar('28%', '24%', 0.9)} />
    </>
  );
}
