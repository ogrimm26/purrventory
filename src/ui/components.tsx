import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { boxH, boxW, CatHead, Mascot, Sprite } from './SpriteCat';
import { useSwipeGuard } from './SwipeAway';
import { LottieCat } from './LottieCat';
import type { Scene } from './lottieScenes';
import { formatSize } from '@/domain/amounts';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  type AccessibilityState,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import type { Mood } from '@/cats/catSvg';
import { amountLabel, categoryById } from '@/domain/categories';
import { describeDaysLeft } from '@/domain/expiry';
import type { StockView } from '@/db/repo';
import { C, F, R, freshStyle } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { iconSvg, type IconName } from './icons';
import { matchFoodIcon } from '@/domain/foodMatch';
import { FOOD_ICON_BODIES, FOOD_ICON_SIZE } from './foodIcons.generated';
import { useReducedMotion } from './motion';
import { companionInteraction } from './companionState';

const NATIVE = Platform.OS !== 'web';

// ------------------------------------------------------------------ art

/** A cat's face (head and scarf) in its coat, by mood. */
export const CatFace = memo(function CatFace({ coat, mood = 'neutral', size = 48 }: { coat: string; mood?: Mood; size?: number; bg?: string }) {
  return <CatHead coat={coat} mood={mood} size={size} />;
});

export const Icon = memo(function Icon({ name, size = 28, muted }: { name: IconName; size?: number; muted?: boolean }) {
  const scheme = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const xml = useMemo(() => iconSvg(name, C.catLine, muted), [name, muted, scheme]);
  return <SvgXml xml={xml} width={size} height={size} />;
});

/**
 * The icon for a specific item: an OpenMoji food icon matched from its name
 * (outlines recoloured to our ink), else our hand-drawn category icon.
 */
export const ItemIcon = memo(function ItemIcon({ name, category, size = 36, muted }: { name: string; category: string; size?: number; muted?: boolean }) {
  const scheme = useTheme();
  const match = matchFoodIcon(name);
  const xml = useMemo(() => {
    if (!match) return null;
    const body = FOOD_ICON_BODIES[match].replace(/#000000|#000(?![0-9a-f])/gi, C.catLine);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FOOD_ICON_SIZE} ${FOOD_ICON_SIZE}"><g opacity="${muted ? 0.45 : 1}">${body}</g></svg>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, muted, scheme]);
  if (!xml) return <Icon name={categoryById(category).id as IconName} size={size} muted={muted} />;
  return <SvgXml xml={xml} width={size} height={size} />;
});

// ------------------------------------------------------------------ text & layout

export function T({ children, style, size = 16, weight = 'regular', color, numberOfLines, onPress }: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<TextStyle>;
  size?: number;
  weight?: keyof typeof F;
  color?: string;
  numberOfLines?: number;
}) {
  useTheme();
  return (
    <Text numberOfLines={numberOfLines} onPress={onPress} style={[{ fontFamily: F[weight], fontSize: size, color: color ?? C.ink }, style]}>
      {children}
    </Text>
  );
}

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: ViewStyle }) {
  useTheme();
  const who = useId() + ':scroll';
  const later = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // held from the finger going down until the page stops: through the fling, released once
  const hold = () => {
    clearTimeout(later.current);
    companionInteraction(true, who);
  };
  const release = () => {
    clearTimeout(later.current);
    companionInteraction(false, who);
  };
  useEffect(() => release, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pad: ViewStyle = { padding: 16, gap: 12 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.bg }, pad, style]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[pad, { paddingBottom: 130 }, style]}
      keyboardShouldPersistTaps="handled"
      onScrollBeginDrag={hold}
      onMomentumScrollBegin={hold}
      onScrollEndDrag={() => {
        // a fling's momentum starts just after the drag ends; without one, the page has stopped
        clearTimeout(later.current);
        later.current = setTimeout(release, 150);
      }}
      onMomentumScrollEnd={release}
    >
      {children}
    </ScrollView>
  );
}

const cardStyle = (): ViewStyle => ({
  backgroundColor: C.card,
  borderRadius: R.md,
  padding: 14,
  borderWidth: 2,
  borderColor: C.line,
});

// ------------------------------------------------------------------ pressables

type FxName = 'tap' | 'select' | 'tick' | 'open' | 'none';

/**
 * Every pressable thing: springs down on touch, back up with a little overshoot,
 * and fires a haptic + sound (switchable in settings).
 */
let tapsBlockedUntil = 0;
/** Ignore taps for a moment (after a save that navigates, a sheet that closes, or a destructive action). */
export function shieldTaps(ms = 450) {
  tapsBlockedUntil = Date.now() + ms;
}

export function Squish({ children, onPress, onLongPress, disabled, style, sfx = 'tap', scaleTo = 0.94, accessibilityLabel, accessibilityRole = 'button', accessibilityState }: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  sfx?: FxName;
  scaleTo?: number;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'checkbox' | 'radio' | 'switch' | 'tab' | 'adjustable';
  accessibilityState?: AccessibilityState;
}) {
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  // Layout props that position the pressable among its siblings must live on the
  // outer Pressable, or `flex: 1` / margins silently stop working.
  const flat = StyleSheet.flatten(style) ?? {};
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, position, top, left, right, bottom, ...inner } = flat;
  const outer: ViewStyle = { flex, flexGrow, flexShrink, flexBasis, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, position, top, left, right, bottom };
  const grows = flex != null || flexGrow != null;
  // a soft press: sink a little, ease back (no wobble)
  const to = (v: number, release = false) => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }
    Animated.timing(scale, { toValue: v === 1 ? 1 : Math.max(v, 0.96), duration: release ? 200 : 90, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  };
  return (
    <Pressable
      style={outer}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      disabled={disabled}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1, true)}
      onPress={() => {
        if (Date.now() < tapsBlockedUntil) return;
        if (sfx !== 'none') fx[sfx]();
        onPress?.();
      }}
      onLongPress={
        onLongPress
          ? () => {
              fx.open();
              onLongPress();
            }
          : undefined
      }
      delayLongPress={380}
    >
      <Animated.View style={[inner, grows && { flexGrow: 1 }, { transform: [{ scale }], opacity: disabled ? 0.6 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Card({ children, style, onPress, onLongPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; onLongPress?: () => void }) {
  useTheme();
  if (onPress || onLongPress)
    return (
      <Squish onPress={onPress} onLongPress={onLongPress} scaleTo={0.97} style={[cardStyle(), style]}>
        {children}
      </Squish>
    );
  return <View style={[cardStyle(), style]}>{children}</View>;
}

export function Button({ label, onPress, color, textColor, small, disabled, style, icon, variant = 'primary', sfx = 'tap' }: {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
  variant?: 'primary' | 'ghost' | 'soft';
  sfx?: FxName;
}) {
  useTheme();
  const bg = color ?? (variant === 'primary' ? C.peachDeep : variant === 'soft' ? C.lavender : C.card);
  const fg = textColor ?? (variant === 'primary' ? C.onAccent : C.ink);
  return (
    <Squish
      disabled={disabled}
      onPress={onPress}
      sfx={sfx}
      style={[
        {
          borderRadius: R.pill,
          paddingHorizontal: small ? 14 : 20,
          paddingVertical: small ? 7 : 13,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 6,
          borderWidth: 2,
          borderColor: variant === 'primary' ? C.ink : C.line,
          backgroundColor: bg,
          // a chunky sticker shadow
          shadowColor: C.shadow,
          shadowOpacity: variant === 'primary' ? 0.18 : 0,
          shadowOffset: { width: 0, height: 3 },
          shadowRadius: 0,
          elevation: variant === 'primary' ? 2 : 0,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 18 : 22} /> : null}
      <T weight="bold" size={small ? 14 : 17} color={fg}>
        {label}
      </T>
    </Squish>
  );
}

export function Chip({ label, selected, onPress, color, icon }: { label: string; selected?: boolean; onPress?: () => void; color?: string; icon?: IconName }) {
  useTheme();
  return (
    <Squish
      onPress={onPress}
      sfx="select"
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      scaleTo={0.9}
      style={{
        borderRadius: R.pill,
        paddingLeft: icon ? 6 : 12,
        paddingRight: 12,
        paddingVertical: icon ? 4 : 7,
        minHeight: 44, // a comfortable thumb target (round 5 review: chips were 34–38 pt)
        borderWidth: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: selected ? color ?? C.peach : C.card,
        borderColor: selected ? C.ink : C.line,
      }}
    >
      {icon ? <Icon name={icon} size={24} /> : null}
      <T size={14} weight={selected ? 'bold' : 'regular'}>
        {label}
      </T>
    </Squish>
  );
}

export function ChipRow({ children, scroll }: { children: ReactNode; scroll?: boolean }) {
  if (scroll)
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16 }}>
        {children}
      </ScrollView>
    );
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  useTheme();
  const [focus, setFocus] = useState(false);
  const quiet = useRef(false);
  const who = useId() + ':field';
  useEffect(
    () => () => {
      if (quiet.current) companionInteraction(false, who);
    },
    [who],
  );
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? (
        <T weight="medium" size={14} color={C.inkSoft} style={{ marginBottom: 6 }}>
          {label}
        </T>
      ) : null}
      <TextInput
        placeholderTextColor={C.placeholder}
        {...props}
        onFocus={(e) => {
          setFocus(true);
          if (!quiet.current) {
            quiet.current = true;
            companionInteraction(true, who);
          }
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          if (quiet.current) {
            quiet.current = false;
            companionInteraction(false, who);
          }
          props.onBlur?.(e);
        }}
        style={[
          {
            backgroundColor: C.card,
            borderRadius: R.sm,
            borderWidth: 2,
            borderColor: focus ? C.focus : C.line,
            outlineWidth: 0, // the warm border is the focus ring (no browser ring on top)
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontFamily: F.regular,
            fontSize: 16,
            color: C.ink,
          },
          props.style,
        ]}
      />
      {hint ? (
        <T size={12} color={C.inkSoft} style={{ marginTop: 4 }}>
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, right, icon, coat, mood }: { children: ReactNode; right?: ReactNode; icon?: IconName; coat?: string; mood?: Mood }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {coat ? <CatFace coat={coat} mood={mood} size={30} /> : icon ? <Icon name={icon} size={26} /> : null}
        <T weight="bold" size={19}>
          {children}
        </T>
      </View>
      {right}
    </View>
  );
}

export function FreshBadge({ item }: { item: StockView }) {
  useTheme();
  const st = freshStyle(item.freshness);
  return (
    <View style={{ borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: st.bg }}>
      <T size={12} weight="bold" color={st.fg}>
        {describeDaysLeft(item.days_left)}
      </T>
    </View>
  );
}

/** Slides and fades in on first mount, staggered by index. */
export function Appear({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const reducedMotion = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, { toValue: 1, duration: 380, delay: Math.min(index, 8) * 40, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [v, index, reducedMotion]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

export function StockRowCard({ item, index = 0, onLongPress }: { item: StockView; index?: number; onLongPress?: (item: StockView) => void }) {
  useTheme();
  const router = useRouter();
  const level = item.level === 'na' || (item.level === 'full' && (item.pct ?? 100) >= 100) ? null : amountLabel(item.level, item.pct).toLowerCase();
  const size = formatSize(item.size_qty, item.size_unit);
  const swiped = useSwipeGuard();
  return (
    <Appear index={index}>
      <Card
        onPress={() => !swiped() && router.push(`/item/${item.id}`)}
        onLongPress={onLongPress ? () => !swiped() && onLongPress(item) : undefined}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}
      >
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
          <ItemIcon name={item.name} category={item.category} size={38} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="bold" size={16} numberOfLines={1}>
            {item.name}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <Icon name="pin" size={13} />
            <T size={13} color={C.inkSoft} numberOfLines={1} style={{ flexShrink: 1 }}>
              {item.location_path ?? 'Somewhere…'}
              {item.kind === 'prepped' ? ' · made' : item.opened_on ? ' · opened' : ''}
              {size ? ` · ${size}` : ''}
              {level ? ` · ${level}` : ''}
            </T>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <FreshBadge item={item} />
          {item.last_used_coat ? <CatFace coat={item.last_used_coat} size={22} /> : null}
        </View>
      </Card>
    </Appear>
  );
}

export function Empty({
  title,
  subtitle,
  coat = 'ginger',
  children,
  scene,
  box,
}: {
  title: string;
  subtitle?: string;
  coat?: string;
  children?: ReactNode;
  scene?: Scene;
  /** the household's cat asleep in an empty box (drawn in the cats' own style) */
  box?: boolean;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: box ? 40 : 24, gap: 6 }}>
      {box ? (
        <View style={{ marginBottom: 10 }}>
          <Sprite name="box" coat={coat} height={(240 * boxH('box')) / boxW('box')} playing={false} />
        </View>
      ) : scene ? (
        <LottieCat scene={scene} width={230} />
      ) : (
        <Mascot mood="sleepy" height={90} />
      )}
      <T weight="bold" size={17}>
        {title}
      </T>
      {subtitle ? (
        <T size={14} color={C.inkSoft} style={{ textAlign: 'center', maxWidth: 290 }}>
          {subtitle}
        </T>
      ) : null}
      {children}
    </View>
  );
}
