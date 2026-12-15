import { memo, useMemo, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { catSvg, type Mood } from '@/cats/catSvg';
import { categoryById } from '@/domain/categories';
import { describeDaysLeft } from '@/domain/expiry';
import type { StockView } from '@/db/repo';
import { C, F, FRESH_STYLE, R } from './theme';
import { AnimatedCat } from './AnimatedCat';

/** Static cat. Below 44 px it shows a head close-up so the face stays readable. */
export const CatFace = memo(function CatFace({ coat, mood = 'neutral', size = 48, bg }: { coat: string; mood?: Mood; size?: number; bg?: string }) {
  const crop = size < 44 ? 'head' : 'full';
  const xml = useMemo(
    () => catSvg(coat, { mood, bg, crop, pose: crop === 'head' ? 'neutral' : mood, uid: `${coat}-${mood}-${bg ?? 'n'}-${crop}` }),
    [coat, mood, bg, crop],
  );
  return <SvgXml xml={xml} width={size} height={size} />;
});

export function T({ children, style, size = 16, weight = 'regular', color = C.ink, numberOfLines, onPress }: {
  children: ReactNode;
  onPress?: () => void;
  style?: TextStyle;
  size?: number;
  weight?: keyof typeof F;
  color?: string;
  numberOfLines?: number;
}) {
  return (
    <Text numberOfLines={numberOfLines} onPress={onPress} style={[{ fontFamily: F[weight], fontSize: size, color }, style]}>
      {children}
    </Text>
  );
}

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: ViewStyle }) {
  if (!scroll) return <View style={[s.screen, s.pad, style]}>{children}</View>;
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.pad, { paddingBottom: 120 }, style]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { transform: [{ scale: 0.98 }] }]}>
        {children}
      </Pressable>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ label, onPress, color = C.peachDeep, textColor = '#fff', small, disabled, style }: {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  small?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: color, opacity: disabled ? 0.45 : 1, paddingVertical: small ? 8 : 14 },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}
    >
      <T weight="bold" size={small ? 14 : 17} color={textColor}>
        {label}
      </T>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color = C.peach }: { label: string; selected?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, { backgroundColor: selected ? color : '#fff', borderColor: selected ? C.ink : C.line }]}
    >
      <T size={14} weight={selected ? 'bold' : 'regular'}>
        {label}
      </T>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={s.chipRow}>{children}</View>;
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <T weight="medium" size={14} color={C.inkSoft} style={{ marginBottom: 6 }}>
        {label}
      </T>
      <TextInput placeholderTextColor="#B8A9A6" {...props} style={[s.input, props.style]} />
      {hint ? (
        <T size={12} color={C.inkSoft} style={{ marginTop: 4 }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.sectionTitle}>
      <T weight="bold" size={19}>
        {children}
      </T>
      {right}
    </View>
  );
}

export function FreshBadge({ item }: { item: StockView }) {
  const st = FRESH_STYLE[item.freshness];
  return (
    <View style={[s.badge, { backgroundColor: st.bg }]}>
      <T size={12} weight="bold" color={st.fg}>
        {describeDaysLeft(item.days_left)}
      </T>
    </View>
  );
}

export function StockRowCard({ item }: { item: StockView }) {
  const router = useRouter();
  const cat = categoryById(item.category);
  return (
    <Card onPress={() => router.push(`/item/${item.id}`)} style={s.row}>
      <View style={s.emoji}>
        <T size={24}>{cat.emoji}</T>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" size={16} numberOfLines={1}>
          {item.name}
          {item.kind === 'prepped' ? '  🍳' : ''}
        </T>
        <T size={13} color={C.inkSoft} numberOfLines={1}>
          📍 {item.location_path ?? 'Somewhere…'}
          {item.opened_on ? '  · opened' : ''}
          {item.level !== 'full' ? `  · ${item.level === 'out' ? 'almost gone' : item.level}` : ''}
        </T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <FreshBadge item={item} />
        {item.last_used_coat ? <CatFace coat={item.last_used_coat} size={22} /> : null}
      </View>
    </Card>
  );
}

export function Empty({ title, subtitle, coat = 'ginger' }: { title: string; subtitle?: string; coat?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
      <AnimatedCat coat={coat} mood="sleepy" size={96} />
      <T weight="bold" size={17}>
        {title}
      </T>
      {subtitle ? (
        <T size={14} color={C.inkSoft} style={{ textAlign: 'center', maxWidth: 280 }}>
          {subtitle}
        </T>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16, gap: 12 },
  card: {
    backgroundColor: C.card,
    borderRadius: R.md,
    padding: 14,
    borderWidth: 2,
    borderColor: C.line,
  },
  btn: { borderRadius: R.pill, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.ink },
  chip: { borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    backgroundColor: '#fff',
    borderRadius: R.sm,
    borderWidth: 2,
    borderColor: C.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: F.regular,
    fontSize: 16,
    color: C.ink,
  },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  badge: { borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  emoji: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
});
