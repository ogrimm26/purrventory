import { memo, useEffect, useId, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BoxCat, CatHead, Mascot } from './SpriteCat';
import { useSwipeGuard } from './SwipeAway';
import { formatSize } from '@/domain/amounts';
import {
  Animated,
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
import { amountLabel, categoryById, isLow, STORAGE_INFO, type Storage } from '@/domain/categories';
import { describeDaysLeft, isGuessed } from '@/domain/expiry';
import type { Location, StockView } from '@/db/repo';
import { C, EDGE, F, R, freshStyle, sticker } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { iconSvg, MUTED, type IconName } from './icons';
import { matchFoodIcon } from '@/domain/foodMatch';
import { FOOD_ICON_BODIES, FOOD_ICON_SIZE } from './foodIcons.generated';
import { D, EASE, SPRING, useReducedMotion } from './motion';
import { companionInteraction } from './companionState';
import { keepStock } from './stockCache';

const NATIVE = Platform.OS !== 'web';

// ------------------------------------------------------------------ art

/** A cat's face (head and scarf) in its coat, by mood. */
export const CatFace = memo(function CatFace({ coat, mood = 'neutral', size = 48 }: { coat: string; mood?: Mood; size?: number; bg?: string }) {
  return <CatHead coat={coat} mood={mood} size={size} />;
});

/** `line`: the outline colour, for an icon on a colour that is light in both themes (an orange button). */
export const Icon = memo(function Icon({ name, size = 28, muted, line }: { name: IconName; size?: number; muted?: boolean; line?: string }) {
  const scheme = useTheme();
  const xml = useMemo(() => iconSvg(name, line ?? C.catLine, muted, scheme === 'dark' && !line), [name, muted, line, scheme]);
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
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FOOD_ICON_SIZE} ${FOOD_ICON_SIZE}"><g opacity="${muted ? MUTED : 1}">${body}</g></svg>`;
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
  marginBottom: EDGE, // room for the hard edge below
});
/** The card's look with a hard sticker edge underneath, in the colour of its outline. */
const stickerCard = (style?: StyleProp<ViewStyle>): ViewStyle => {
  const flat = StyleSheet.flatten([cardStyle(), style]) as ViewStyle;
  return { ...flat, boxShadow: sticker(String(flat.borderColor)) };
};

/** An area's icon on a disc in its own tint, like the food icons on the rows. */
export function PlaceDisc({ name, storage, size = 46 }: { name: string; storage: Storage; size?: number }) {
  useTheme();
  const store = /store/i.test(name);
  const tint = store ? C.butter : { fridge: C.mint, freezer: C.lavender, shelf: C.butter, counter: C.peach }[storage];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={store ? 'storeroom' : storage} size={size * 0.7} />
    </View>
  );
}

/** "The Cold Cave": every area has one, the shelves and drawers inside it don't. */
export const placeNickname = (loc: Pick<Location, 'name' | 'storage' | 'parent_id'>): string | null =>
  loc.parent_id ? null : /store/i.test(loc.name) ? 'The Big Hoard' : STORAGE_INFO[loc.storage].nickname;

// ------------------------------------------------------------------ pressables

type FxName = 'tap' | 'select' | 'tick' | 'open' | 'none';

let tapsBlockedUntil = 0;
/** Ignore taps for a moment (after a save that navigates, a sheet that closes, or a destructive action). */
export function shieldTaps(ms = 450) {
  tapsBlockedUntil = Date.now() + ms;
}

/**
 * Every pressable thing: sinks on touch, springs back up with a little overshoot,
 * and fires a haptic + sound (switchable in settings). Big things sink a little
 * (cards 0.98), small ones more (chips 0.94). With an `edge`, the face drops onto
 * its hard sticker edge instead.
 */
export function Squish({ children, onPress, onLongPress, disabled, dims = true, style, sfx = 'tap', scaleTo = 0.96, edge, popOn, accessibilityLabel, accessibilityRole = 'button', accessibilityState }: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  /** false: `disabled` doesn't fade it (it has its own disabled look) */
  dims?: boolean;
  style?: StyleProp<ViewStyle>;
  sfx?: FxName;
  scaleTo?: number;
  /** colour of a hard edge under the face; pressing pushes the face down onto it */
  edge?: string;
  /** swells once when this turns true (a chip being chosen) */
  popOn?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'checkbox' | 'radio' | 'switch' | 'tab' | 'adjustable';
  accessibilityState?: AccessibilityState;
}) {
  const reducedMotion = useReducedMotion();
  const [press] = useState(() => new Animated.Value(0)); // 1: held down
  const [swell] = useState(() => new Animated.Value(1));
  const wasOn = useRef(popOn);
  useEffect(() => {
    if (popOn && !wasOn.current && !reducedMotion)
      Animated.sequence([
        Animated.timing(swell, { toValue: 1.06, duration: D.pressIn, easing: EASE.in, useNativeDriver: NATIVE }),
        Animated.spring(swell, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }),
      ]).start();
    wasOn.current = popOn;
  }, [popOn, reducedMotion, swell]);
  // Layout props that position the pressable among its siblings must live on the
  // outer Pressable, or `flex: 1` / margins silently stop working.
  const flat = StyleSheet.flatten(style) ?? {};
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, maxWidth, position, top, left, right, bottom, ...inner } = flat;
  const outer: ViewStyle = { flex, flexGrow, flexShrink, flexBasis, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, maxWidth, position, top, left, right, bottom };
  const grows = flex != null || flexGrow != null;
  const down = () => {
    if (!reducedMotion) Animated.timing(press, { toValue: 1, duration: D.pressIn, easing: EASE.in, useNativeDriver: NATIVE }).start();
  };
  const up = () => {
    if (reducedMotion) press.setValue(0);
    else Animated.spring(press, { toValue: 0, ...SPRING.pop, useNativeDriver: NATIVE }).start();
  };
  return (
    <Pressable
      style={[outer, edge ? { paddingBottom: EDGE } : null, { opacity: disabled && dims ? 0.6 : 1 }]}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      // react-native-web reads only the aria props
      aria-checked={accessibilityRole === 'radio' ? accessibilityState?.selected : accessibilityRole === 'switch' || accessibilityRole === 'checkbox' ? accessibilityState?.checked === true : undefined}
      disabled={disabled}
      onPressIn={down}
      onPressOut={up}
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
      {edge ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: EDGE, bottom: 0, borderRadius: flat.borderRadius, backgroundColor: edge }} /> : null}
      <Animated.View
        style={[
          inner,
          grows && { flexGrow: 1 },
          {
            transform: [
              edge
                ? { translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, EDGE] }) }
                : { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) },
              { scale: swell },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function Card({ children, style, sfx, onPress, onLongPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; sfx?: FxName; onPress?: () => void; onLongPress?: () => void }) {
  useTheme();
  if (onPress || onLongPress)
    return (
      <Squish onPress={onPress} onLongPress={onLongPress} sfx={sfx} scaleTo={0.98} style={stickerCard(style)}>
        {children}
      </Squish>
    );
  return <View style={stickerCard(style)}>{children}</View>;
}

export function Button({ label, onPress, color, textColor, small, disabled, style, icon, variant = 'primary', sfx = 'tap', size = small ? 14 : 17, accessibilityLabel }: {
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
  /** of the label */
  size?: number;
  /** said instead of a label that is only a sign ("½") */
  accessibilityLabel?: string;
}) {
  useTheme();
  const primary = variant === 'primary';
  const bg = disabled ? C.track : color ?? (primary ? C.peachDeep : variant === 'soft' ? C.lavender : C.card);
  const fg = disabled ? C.inkSoft : textColor ?? (primary ? C.onAccent : C.ink);
  return (
    <Squish
      disabled={disabled}
      dims={false}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      sfx={sfx}
      // a disabled one is flat, but keeps the edge's room so nothing shifts when it wakes up
      edge={primary ? (disabled ? 'transparent' : C.buttonEdge) : undefined}
      style={[
        {
          borderRadius: R.pill,
          paddingHorizontal: small ? 14 : 20,
          paddingVertical: small ? 6 : 13,
          minHeight: 44,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 6,
          borderWidth: 2,
          borderColor: disabled ? C.track : primary ? C.buttonEdge : C.line,
          backgroundColor: bg,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 20 : 26} muted={disabled} line={primary && !color && !disabled ? C.onAccent : undefined} /> : null}
      <T weight="bold" size={size} color={fg} style={{ flexShrink: 1, textAlign: 'center' }}>
        {label}
      </T>
    </Squish>
  );
}

/** What's left after using some, as a percentage: one tap each. */
export const LEFT = [
  { sign: '¾', label: '¾ left', pct: 75, says: 'Three quarters left' },
  { sign: '½', label: '½ left', pct: 50, says: 'Half left' },
  { sign: '¼', label: '¼ left', pct: 25, says: 'A quarter left' },
  { sign: 'Nearly out', label: 'Nearly out', pct: 10, says: 'Nearly out' },
];
/** "How much is left?" answered with one tap. */
export function LeftButtons({ onPick }: { onPick: (pct: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {LEFT.map((l) => (
        <Button key={l.pct} small label={l.sign} size={l.sign.length > 1 ? 14 : 22} accessibilityLabel={l.says} sfx="none" color={C.mint} textColor={C.ink} onPress={() => onPick(l.pct)} style={{ flexGrow: 1, minWidth: 56 }} />
      ))}
    </View>
  );
}

export function Chip({ label, selected, onPress, color, icon, food, sfx = 'select' }: { label: string; sfx?: FxName; selected?: boolean; onPress?: () => void; color?: string; icon?: IconName; food?: { name: string; category: string } }) {
  useTheme();
  return (
    <Squish
      onPress={onPress}
      sfx={sfx}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      popOn={!!selected}
      scaleTo={0.94}
      style={{
        borderRadius: R.pill,
        paddingLeft: icon || food ? 6 : 12,
        paddingRight: 12,
        paddingVertical: icon || food ? 4 : 7,
        maxWidth: '100%', // a long name goes on a second line, never wider than the page
        minHeight: 44, // a comfortable thumb target (round 5 review: chips were 34–38 pt)
        borderWidth: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: selected ? color ?? C.peach : C.card,
        borderColor: selected ? C.ink : C.line,
      }}
    >
      {food ? <ItemIcon name={food.name} category={food.category} size={26} /> : icon ? <Icon name={icon} size={24} /> : null}
      <T size={14} weight={selected ? 'bold' : 'regular'} numberOfLines={2} style={{ flexShrink: 1 }}>
        {label}
      </T>
    </Squish>
  );
}

/**
 * `start`: when it turns true, the row scrolls back to its first chip (it has just been chosen for you).
 * `bleed`: a scrolling row straight on a page runs on to the screen's edges, so chips aren't cut off in mid-air.
 */
export function ChipRow({ children, scroll, start, bleed }: { children: ReactNode; scroll?: boolean; start?: boolean; bleed?: boolean }) {
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (start) row.current?.scrollTo({ x: 0, animated: true });
  }, [start]);
  if (scroll)
    return (
      <ScrollView
        ref={row}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginVertical: -4, marginHorizontal: bleed ? -16 : -4 }} // room for a chosen chip to swell without being clipped
        contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingLeft: bleed ? 16 : 4, paddingRight: 16 }}
      >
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
      {/* the soft ring round the box while typing: still, and on a plain view so it draws the same on every platform */}
      <View style={{ borderRadius: R.sm, boxShadow: focus ? `0 0 0 3px ${C.peach}` : undefined }}>
        <TextInput
          placeholderTextColor={C.placeholder}
          accessibilityLabel={label || undefined}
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
      </View>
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        {coat ? <CatFace coat={coat} mood={mood} size={30} /> : icon ? <Icon name={icon} size={26} /> : null}
        <T weight="bold" size={20} style={{ flexShrink: 1 }}>
          {children}
        </T>
      </View>
      {right}
    </View>
  );
}

/** `hero`: bigger, on a plain face with an outline, for the item page's scene. */
export function FreshBadge({ item, hero }: { item: StockView; hero?: boolean }) {
  useTheme();
  const st = freshStyle(item.freshness);
  return (
    <View
      style={[
        { borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: st.bg, maxWidth: '55%' }, // the name beside it needs room too
        hero && { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.card, borderWidth: 2, borderColor: st.fg },
      ]}
    >
      <T size={hero ? 16 : 12} weight="bold" color={st.fg} style={{ textAlign: 'center' }}>
        {describeDaysLeft(item.days_left, isGuessed(item))}
      </T>
    </View>
  );
}

/** Slides and fades in once, when it mounts, a little after the one before it (`index`). `on={false}`: just there. */
export function Appear({ children, index = 0, on = true, style }: { children: ReactNode; index?: number; on?: boolean; style?: StyleProp<ViewStyle> }) {
  const reducedMotion = useReducedMotion();
  // as they were when it mounted: a row that moves up the list later must not come in again
  const [first] = useState(() => ({ v: new Animated.Value(on && !reducedMotion ? 0 : 1), on: on && !reducedMotion, index }));
  useEffect(() => {
    if (first.on) Animated.timing(first.v, { toValue: 1, duration: D.enter, delay: Math.min(first.index, 4) * D.stagger, easing: EASE.in, useNativeDriver: NATIVE }).start();
  }, [first]);
  return <Animated.View style={[style, { opacity: first.v, transform: [{ translateY: first.v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

/** A wash of butter over a card that has just arrived. Each new `id` plays it once. */
function Flash({ id }: { id: number }) {
  const reducedMotion = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!id || reducedMotion) return;
    v.setValue(1);
    const a = Animated.timing(v, { toValue: 0, duration: 600, easing: EASE.out, useNativeDriver: NATIVE });
    a.start();
    return () => {
      a.stop();
      v.setValue(0);
    };
  }, [id, reducedMotion, v]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: R.md - 2, backgroundColor: C.butter, opacity: v }} />;
}

/** Memoised: a page redraws often (a pet line, a filter) and most of its rows are the same. */
export const StockRowCard = memo(function StockRowCard({ item, index = 0, enter = true, flash = 0, onLongPress }: {
  item: StockView;
  index?: number;
  /** false: already part of the screen, don't slide in */
  enter?: boolean;
  /** a new number washes the row in butter once */
  flash?: number;
  onLongPress?: (item: StockView) => void;
}) {
  useTheme();
  const router = useRouter();
  const low = isLow(item.level) ? (item.level === 'out' ? 'nearly out' : 'low') : null;
  const level =
    item.count != null
      ? `${item.count} left${low ? `, ${low}` : ''}`
      : (low ?? (item.level === 'na' || (item.level === 'full' && (item.pct ?? 100) >= 100) ? null : amountLabel(item.level, item.pct).toLowerCase()));
  const size = formatSize(item.size_qty, item.size_unit);
  const swiped = useSwipeGuard();
  return (
    <Appear index={index} on={enter}>
      <Card
        onPress={() => {
          if (swiped()) return;
          keepStock(item);
          shieldTaps(350); // a double tap's second tap must not press something on the item's page
          router.push(`/item/${item.id}`);
        }}
        onLongPress={onLongPress ? () => !swiped() && onLongPress(item) : undefined}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}
      >
        <Flash id={flash} />
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: freshStyle(item.freshness).bg, alignItems: 'center', justifyContent: 'center' }}>
          <ItemIcon name={item.name} category={item.category} size={38} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T weight="bold" size={17} numberOfLines={2} style={{ flex: 1 }}>
              {item.name}
            </T>
            <FreshBadge item={item} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <View style={{ alignSelf: 'flex-start', marginTop: 1 }}>
              <Icon name="pin" size={13} />
            </View>
            {/* runs on to more lines on a small phone: how much is left comes last and must still be read. The \u00A0s keep a
                dot at the end of its line, and "3 left" together. */}
            <T size={13} color={C.inkSoft} numberOfLines={3} style={{ flexShrink: 1 }}>
              {item.location_path ?? 'No place yet'}
              {item.kind === 'prepped' ? '\u00A0· made' : item.opened_on ? '\u00A0· opened' : ''}
              {size ? `\u00A0· ${size}` : ''}
              {level ? (
                <T size={13} color={C.inkSoft} weight={low ? 'medium' : 'regular'}>
                  {`\u00A0· ${level.replace(' left', '\u00A0left')}`}
                </T>
              ) : null}
            </T>
            <View style={{ flex: 1 }} />
            {item.last_used_coat ? <CatFace coat={item.last_used_coat} size={22} /> : null}
          </View>
        </View>
      </Card>
    </Appear>
  );
});

export function Empty({
  title,
  subtitle,
  coat = 'ginger',
  children,
  box,
}: {
  title: string;
  subtitle?: string;
  coat?: string;
  children?: ReactNode;
  /** the household's cat asleep in an empty box (drawn in the cats' own style) */
  box?: boolean;
}) {
  return (
    <Appear style={{ alignItems: 'center', paddingVertical: box ? 40 : 24, gap: 6 }}>
      {box ? (
        <View style={{ marginBottom: 10 }}>
          <BoxCat coat={coat} width={240} />
        </View>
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
    </Appear>
  );
}
