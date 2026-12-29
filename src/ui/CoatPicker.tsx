import { View } from 'react-native';
import { COATS } from '@/cats/catSvg';
import { CatFace, Squish, T } from './components';
import { Sprite } from './SpriteCat';
import { behind } from './Portrait';
import { useTheme } from './settings';
import { fx } from './feedback';
import { C } from './theme';

export function CoatPicker({ value, onChange }: { value: string; onChange: (coat: string) => void }) {
  useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Cat" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(COATS).map(([id, c]) => {
        const sel = id === value;
        return (
          <Squish
            key={id}
            accessibilityLabel={c.label}
            accessibilityRole="radio"
            accessibilityState={{ selected: sel }}
            sfx="none"
            scaleTo={0.94}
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
              paddingVertical: 6,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: sel ? C.chosen : behind(id)[1],
              backgroundColor: behind(id)[0], // each in its own colour, as in its portrait
              boxShadow: `0px 3px 0px ${sel ? C.chosen : behind(id)[1]}, inset 0px 2px 0px ${C.gloss}`,
              marginBottom: 3,
            }}
          >
            {sel ? (
              <View style={{ height: 56, justifyContent: 'flex-end' }}>
                <Sprite name="idle" coat={id} height={56} />
              </View>
            ) : (
              <CatFace coat={id} mood="happy" size={56} />
            )}
            <T size={12} weight={sel ? 'bold' : 'regular'} numberOfLines={1}>
              {c.label}
            </T>
          </Squish>
        );
      })}
    </View>
  );
}
