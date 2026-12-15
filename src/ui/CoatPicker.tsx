import { Pressable, View } from 'react-native';
import { COATS } from '@/cats/catSvg';
import { CatFace, T } from './components';
import { C } from './theme';

export function CoatPicker({ value, onChange }: { value: string; onChange: (coat: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Object.entries(COATS).map(([id, c]) => {
        const sel = id === value;
        return (
          <Pressable
            key={id}
            accessibilityLabel={c.label}
            onPress={() => onChange(id)}
            style={{
              alignItems: 'center',
              width: 76,
              paddingVertical: 6,
              borderRadius: 14,
              borderWidth: 2,
              borderColor: sel ? C.ink : C.line,
              backgroundColor: sel ? C.peach : '#fff',
            }}
          >
            <CatFace coat={id} mood={sel ? 'happy' : 'neutral'} size={52} />
            <T size={11} weight={sel ? 'bold' : 'regular'} numberOfLines={1}>
              {c.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
