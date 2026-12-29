import { useMemo, type ComponentRef, type RefObject } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { ItemIcon } from './components';
import { useTheme } from './settings';
import { C } from './theme';

/** How much of the ring is left. Short times get more of it (a day should show), and a month is as good as any longer. */
const share = (days: number) => (days < 0 ? 0 : days === 0 ? 0.07 : Math.min(1, Math.sqrt(days / 30)));
const ROUND = 2 * Math.PI * 53;

/** The plate from above: a ring for the days left (or a plain rim), its well, a shine. viewBox 0 0 120 126. */
function plateSvg(o: { face: string; well: string; rim: string; ring?: string; days?: number | null; shine: string; shadow: string }) {
  const { days } = o;
  const left = days == null ? 0 : share(days);
  const gone = days != null && days < 0; // a broken ring
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 126"><ellipse cx="60" cy="119" rx="40" ry="5" fill="${o.shadow}" opacity="0.14"/>` +
    `<circle cx="60" cy="60" r="57" fill="${o.face}"/><circle cx="60" cy="60" r="53" fill="none" stroke="${o.rim}" stroke-width="${days == null ? 3 : 7}"/>` +
    (left ? `<circle cx="60" cy="60" r="53" fill="none" stroke="${o.ring}" stroke-width="7" stroke-linecap="round" ${left < 1 ? `stroke-dasharray="${(left * ROUND).toFixed(1)} ${ROUND.toFixed(1)}"` : ''} transform="rotate(-90 60 60)"/>` : '') +
    (gone ? `<circle cx="60" cy="60" r="53" fill="none" stroke="${o.ring}" stroke-width="7" stroke-linecap="round" stroke-dasharray="14 13.750"/>` : '') +
    `<circle cx="60" cy="60" r="41" fill="${o.well}"/><path d="M27 47c5-13 14-21 27-23" fill="none" stroke="${o.shine}" stroke-width="5" stroke-linecap="round" opacity="0.8"/></svg>`
  );
}

/**
 * A food in the middle of a big plate. With `days`, the plate's rim is a ring that says how long is left: full for a
 * month, a sliver for today, broken when it has gone off. `ring` is its colour; `well` and `rim` are the plate's.
 */
export function Plate({ food, size, well, rim, ring, days, bare, at }: { food: { name: string; category: string }; size: number; well: string; rim: string; ring?: string; days?: number | null; /** without its food, while that is on its way */ bare?: boolean; /** where its food is, to be measured */ at?: RefObject<ComponentRef<typeof View> | null> }) {
  const scheme = useTheme();
  const xml = useMemo(
    () => plateSvg({ face: C.card, well, rim, ring, days, shine: scheme === 'dark' ? C.line : '#ffffff', shadow: C.shadow }),
    [well, rim, ring, days, scheme],
  );
  const icon = size * 0.62;
  return (
    <View style={{ width: size, height: size * 1.05 }}>
      <SvgXml xml={xml} width={size} height={size * 1.05} />
      <View ref={at} collapsable={false} style={{ position: 'absolute', left: (size - icon) / 2, top: (size - icon) / 2, width: icon, height: icon }}>{bare ? null : <ItemIcon name={food.name} category={food.category} size={icon} />}</View>
    </View>
  );
}
