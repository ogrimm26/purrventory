import { Icon, ItemIcon, Squish, T } from './components';
import type { IconName } from './icons';
import { useTheme } from './settings';
import { C, R } from './theme';
import { tintOf, type Tint } from './tints';

/** A chip in the colour of what it stands for (tints.ts). Chosen, it has the ink outline and bold name of any chosen chip. */
export function TintChip({ label, tint, selected, onPress, icon, food, sfx = 'select' }: { label: string; tint: Tint; selected?: boolean; onPress?: () => void; icon?: IconName; food?: { name: string; category: string }; sfx?: 'select' | 'none' }) {
  useTheme();
  const [face, edge] = tintOf(tint);
  const line = selected ? C.chosen : edge;
  return (
    <Squish
      onPress={onPress}
      sfx={sfx}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      popOn={!!selected}
      edge={line}
      style={{
        borderRadius: R.pill,
        paddingLeft: icon || food ? 7 : 14,
        paddingRight: 14,
        paddingVertical: 4,
        maxWidth: '100%', // a long name goes on a second line, never wider than the page
        minHeight: 44,
        borderWidth: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: face,
        borderColor: line,
      }}
    >
      {food ? <ItemIcon name={food.name} category={food.category} size={28} /> : icon ? <Icon name={icon} size={26} /> : null}
      <T size={14} weight={selected ? 'bold' : 'medium'} numberOfLines={2} style={{ flexShrink: 1 }}>
        {label}
      </T>
    </Squish>
  );
}
