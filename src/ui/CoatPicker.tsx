import { View } from 'react-native';
import { COATS } from '@/cats/catSvg';
import { CatFace, Squish, T } from './components';
import { Sprite } from './SpriteCat';
import { useTheme } from './settings';
import { fx } from './feedback';
import { C } from './theme';
import { coatTint, tintOf } from './tints';

export function CoatPicker({ value, onChange }: { value: string; onChange: (coat: string) => void }) {
  useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Cat" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(COATS).map(([id, c]) => {
        const sel = id === value;
        const [face, edge] = tintOf(coatTint(id)); // each on a colour it stands out from
        return (
          <Squish
            key={id}
            accessibilityLabel={c.label}
            accessibilityRole="radio"
            accessibilityState={{ selected: sel }}
            sfx="none"
            edge={sel ? C.chosen : edge}
            popOn={sel}
            onPress={() => {
              if (sel) fx.select();
              else fx.mrrp(id);
              onChange(id);
            }}
            style={{
              alignItems: 'center',
              flexBasis: '30%', // three to a row, filling it
              flexGrow: 1,
              paddingTop: 7,
              paddingBottom: 5,
              borderRadius: 16,
              borderWidth: 2,
              borderColor: sel ? C.chosen : edge,
              backgroundColor: face,
            }}
          >
            {sel ? (
              <View style={{ height: 60, justifyContent: 'flex-end' }}>
                <Sprite name="idle" coat={id} height={62} />
              </View>
            ) : (
              <CatFace coat={id} mood="happy" size={60} />
            )}
            <T size={12} weight={sel ? 'bold' : 'medium'} numberOfLines={1}>
              {c.label}
            </T>
          </Squish>
        );
      })}
    </View>
  );
}
