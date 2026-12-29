import { createContext, memo, useContext, useEffect, useId, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { BoxCat, CatHead, Mascot } from './SpriteCat';
import { useSwipeGuard } from './SwipeAway';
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
  type GestureResponderEvent,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import type { Mood } from '@/cats/catSvg';
import { amountLabel, categoryById, isLow, STORAGE_INFO, type Storage } from '@/domain/categories';
import { describeDaysLeft, isGuessed } from '@/domain/expiry';
import type { Location, StockView } from '@/db/repo';
import { C, EDGE, F, R, freshStyle, placeTint, roomStyle, sticker, type Room } from './theme';
import { useTheme } from './settings';
import { fx } from './feedback';
import { iconSvg, inked, MUTED, openMojiBody, type IconName } from './icons';
import { faded, plateSvg } from './foodPlate';
import { placeKind, placeSvg } from './placeArt';
import { Edging, EDGING, useRoomBar, Wallpaper } from './Room';
import { matchFoodIcon } from '@/domain/foodMatch';
import { FOOD_ICON_BODIES, FOOD_ICON_SIZE } from './foodIcons.generated';
import { D, EASE, motionReduced, SPRING, useReducedMotion } from './motion';
import { companionInteraction } from './companionState';
import { keepStock } from './stockCache';
import { Light } from './light';
import { burst, notePressed, noteTouch, onLight, spotOf } from './spark';
import { COLUMN } from './wide';

const NATIVE = Platform.OS !== 'web';

// ------------------------------------------------------------------ art

/** A cat's face (head and scarf) in its coat, by mood. */
export const CatFace = memo(function CatFace({ coat, mood = 'neutral', size = 48 }: { coat: string; mood?: Mood; size?: number; bg?: string }) {
  return <CatHead coat={coat} mood={mood} size={size} />;
});

/** `line`: the outline colour, for an icon on a colour that is light in both themes (an orange button). */
export const Icon = memo(function Icon({ name, size = 28, muted, line }: { name: IconName; size?: number; muted?: boolean; line?: string }) {
  useTheme();
  const ink = line ?? C.catLine;
  const xml = useMemo(() => iconSvg(name, ink, muted), [name, muted, ink]);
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
    const body = inked(FOOD_ICON_BODIES[match], C.catLine);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FOOD_ICON_SIZE} ${FOOD_ICON_SIZE}"><g opacity="${muted ? MUTED : 1}">${body}</g></svg>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, muted, scheme]);
  if (!xml) return <Icon name={categoryById(category).id as IconName} size={size} muted={muted} />;
  return <SvgXml xml={xml} width={size} height={size} />;
});

/** The ink on a lit plate, day and night. */
const PLATE_INK = '#3B2A2C';

/** An item's food on its plate, with the days it has left as a ring round it (foodPlate.ts). One picture, so a long list stays light. */
export const FoodPlate = memo(function FoodPlate({ item, size = 54 }: { item: Pick<StockView, 'name' | 'category' | 'freshness' | 'days_left'>; size?: number }) {
  const scheme = useTheme();
  const { name, category, freshness, days_left: days } = item;
  const xml = useMemo(() => {
    const match = matchFoodIcon(name);
    // every category has a drawing in the 72 box, cropped a little like the icons
    const raw = match ? FOOD_ICON_BODIES[match] : (openMojiBody(categoryById(category).id as IconName) ?? '');
    const body = inked(freshness === 'expired' ? faded(raw) : raw, PLATE_INK);
    const look = freshStyle(freshness);
    return plateSvg({ body, x: 4, y: 4, size: 64 }, { plate: look.plate, ring: look.ring, track: look.bg, days, off: freshness === 'expired' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, category, freshness, days, scheme]);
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

/** The room a page is in, for the parts that take its colour (the swash under a heading). */
const InRoom = createContext<Room | null>(null);

/** `room`: one of the four tabs. It gets the room's wallpaper, and its edging hanging over the top of the page. */
export function Screen({ children, scroll = true, style, room, onScroll, scroller }: { children: ReactNode; scroll?: boolean; style?: ViewStyle; room?: Room; onScroll?: (y: number) => void; scroller?: RefObject<ComponentRef<typeof ScrollView> | null> }) {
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
  const pad: ViewStyle = { padding: 16, gap: 12, width: '100%', maxWidth: COLUMN, alignSelf: 'center' }; // a column in the middle of a wide window
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.bg }, pad, style]}>{children}</View>;
  const page = (
    <ScrollView
      ref={scroller}
      style={{ flex: 1, backgroundColor: room ? undefined : C.bg }}
      contentContainerStyle={[pad, { paddingBottom: 130 }, room && { paddingTop: EDGING + 10 }, style]}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={onScroll ? 50 : undefined}
      onScroll={onScroll && ((e) => onScroll(e.nativeEvent.contentOffset.y))}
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
  if (!room) return page;
  return (
    <InRoom.Provider value={room}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <RoomBar room={room} />
        <Wallpaper room={room} />
        {page}
        <Edging room={room} />
      </View>
    </InRoom.Provider>
  );
}
function RoomBar({ room }: { room: Room }) {
  useRoomBar(room);
  return null;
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

/** An area's picture on a disc in its own tint, like the food on its plate. */
export function PlaceDisc({ name, storage, size = 46 }: { name: string; storage: Storage; size?: number }) {
  useTheme();
  const kind = placeKind({ name, storage });
  const [tint, edge] = placeTint(kind);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: edge, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <PlaceArt name={name} storage={storage} size={size * 0.78} />
    </View>
  );
}
/** The picture alone (placeArt.ts). */
export const PlaceArt = memo(function PlaceArt({ name, storage, size }: { name: string; storage: Storage; size: number }) {
  return <SvgXml xml={placeSvg(placeKind({ name, storage }))} width={size} height={size} />;
});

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
  const [no] = useState(() => new Animated.Value(0)); // a shake of the head: what it was pressed for didn't work
  const [glint, setGlint] = useState(0); // a shine across it: done
  const [ring, setRing] = useState({ on: !!popOn, id: 0 }); // a ring of its colour: chosen
  if (ring.on !== !!popOn) setRing({ on: !!popOn, id: ring.id + (popOn ? 1 : 0) });
  const wasOn = useRef(popOn);
  useEffect(() => {
    if (popOn && !wasOn.current && !reducedMotion)
      Animated.sequence([
        Animated.timing(swell, { toValue: 1.06, duration: D.pressIn, easing: EASE.in, useNativeDriver: NATIVE }),
        Animated.spring(swell, { toValue: 1, ...SPRING.pop, useNativeDriver: NATIVE }),
      ]).start();
    wasOn.current = popOn;
  }, [popOn, reducedMotion, swell]);
  const [answers] = useState(() => ({
    shine: () => setGlint((n) => n + 1),
    shake: () => {
      if (motionReduced()) return;
      no.setValue(0);
      Animated.timing(no, { toValue: 1, duration: 340, easing: Easing.linear, useNativeDriver: NATIVE }).start();
    },
  }));
  // Layout props that position the pressable among its siblings must live on the
  // outer Pressable, or `flex: 1` / margins silently stop working.
  const flat = StyleSheet.flatten(style) ?? {};
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, maxWidth, position, top, left, right, bottom, ...inner } = flat;
  const outer: ViewStyle = { flex, flexGrow, flexShrink, flexBasis, alignSelf, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, maxWidth, position, top, left, right, bottom };
  const grows = flex != null || flexGrow != null;
  const down = (e: GestureResponderEvent) => {
    if (NATIVE) noteTouch(e.nativeEvent.pageX, e.nativeEvent.pageY); // a browser tells spark.ts itself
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
        notePressed(answers);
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
      {ring.id ? <Light id={ring.id} kind="ring" radius={Number(flat.borderRadius ?? 0)} color={String(flat.backgroundColor ?? C.peach)} /> : null}
      <Animated.View
        style={[
          inner,
          grows && { flexGrow: 1 },
          {
            transform: [
              { translateX: no.interpolate({ inputRange: [0, 0.14, 0.36, 0.58, 0.8, 1], outputRange: [0, -7, 6, -4, 2, 0] }) },
              edge
                ? { translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, EDGE] }) }
                : { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, scaleTo] }) },
              { scale: swell },
            ],
          },
        ]}
      >
        {children}
        {glint ? <Light id={glint} kind="glint" radius={Number(flat.borderRadius ?? 0)} /> : null}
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

/** The hard edge that goes with a face in one of the tints. */
const edgeOf = (face: string) =>
  ({ [C.lavender]: C.edgeLavender, [C.mint]: C.edgeMint, [C.rose]: C.edgeRose, [C.butter]: C.edgeButter, [C.peach]: C.edgeToday, [C.sky]: C.edgeSky, [C.peachDeep]: C.buttonEdge })[face] ?? C.line;

/** The light catching the top corner of a button, as on a boiled sweet. */
function Glint() {
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 13, top: 5, flexDirection: 'row', gap: 3, transform: [{ rotate: '-10deg' }] }}>
      <View style={{ width: 13, height: 5, borderRadius: 3, backgroundColor: C.glint }} />
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.glint }} />
    </View>
  );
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
  const scheme = useTheme();
  const primary = variant === 'primary';
  const bg = disabled ? C.track : color ?? (primary ? C.peachDeep : variant === 'soft' ? C.lavender : C.card);
  const fg = disabled ? C.inkSoft : textColor ?? (primary ? C.onAccent : C.ink);
  // by day every primary button is inked like the cats; at night, and on the quieter ones, the edge is a deeper shade of the face
  const edge = disabled ? 'transparent' : primary && (scheme === 'light' || !color) ? C.buttonEdge : edgeOf(bg);
  return (
    <Squish
      disabled={disabled}
      dims={false}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      sfx={sfx}
      // a disabled one is flat, but keeps the edge's room so nothing shifts when it wakes up
      edge={edge}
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
          borderColor: disabled ? C.track : edge,
          backgroundColor: bg,
          boxShadow: disabled ? undefined : `inset 0px 2px 0px ${C.gloss}`,
        },
        style,
      ]}
    >
      {primary && !disabled && !small ? <Glint /> : null}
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
        borderColor: selected ? C.chosen : C.line,
        boxShadow: `0px 3px 0px ${selected ? C.chosen : C.line}${selected ? `, inset 0px 2px 0px ${C.gloss}` : ''}`,
        marginBottom: 3, // room for the edge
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

/** `mark`: the colour of the marker pen under the words (the room's own, or butter). */
export function SectionTitle({ children, right, icon, coat, mood, mark }: { children: ReactNode; right?: ReactNode; icon?: IconName; coat?: string; mood?: Mood; mark?: string }) {
  useTheme();
  const room = useContext(InRoom);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        {coat ? <CatFace coat={coat} mood={mood} size={34} /> : icon ? <Icon name={icon} size={28} /> : null}
        <View style={{ flexShrink: 1 }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: -4, right: -7, bottom: 2, height: 11, borderRadius: 6, backgroundColor: mark ?? (room ? roomStyle(room).mark : C.butter), transform: [{ rotate: '-0.6deg' }] }} />
          <T weight="bold" size={20}>
            {children}
          </T>
        </View>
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
        { borderRadius: R.pill, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: st.bg, maxWidth: '55%' }, // the name beside it needs room too
        hero && { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 4, backgroundColor: C.card, borderWidth: 2, borderColor: st.fg, boxShadow: `0px 2px 0px ${st.fg}` },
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

/** The page may still be sliding in when it hears what is new: the light waits for it, ms. */
const LANDS = 170;
/** A sheet over it may still be on its way down, ms. */
const LIT = 90;
let lately = 0;
/** A card that has just arrived, or that something was just noted about: a wash of butter, a shine across it, and sparks from its picture. Each new `id` plays it once. */
function Flash({ id, item }: { id: number; item: string }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [live, setLive] = useState({ n: id ? 1 : 0, id, wait: LANDS }); // the page forgets the id soon; the light goes out by itself
  if (id !== live.id) setLive({ n: live.n + (id ? 1 : 0), id, wait: LANDS });
  useEffect(() => onLight(item, () => setLive((l) => ({ ...l, n: l.n + 1, wait: LIT }))), [item]);
  const { n, wait } = live;
  useEffect(() => {
    if (!n) return;
    const t = setTimeout(() => {
      if (++lately > 3) return; // a whole shop at once: the first few speak for the rest
      setTimeout(() => (lately = 0), 300);
      spotOf(box.current, (at, w) => burst({ x: at.x - w / 2 + 37, y: at.y }, 'landed'));
    }, wait + 60);
    return () => clearTimeout(t);
  }, [n, wait]);
  if (!n) return null;
  return (
    <View ref={box} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Light id={n} kind="welcome" color={C.butter} radius={R.md - 2} delay={wait} />
    </View>
  );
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
  const look = freshStyle(item.freshness); // the whole row is tinted by how fresh it is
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
        style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, paddingLeft: 10, backgroundColor: look.card, borderColor: look.edge }}
      >
        <Flash id={flash} item={item.id} />
        <FoodPlate item={item} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T weight="bold" size={17} numberOfLines={2} style={{ flex: 1 }}>
              {item.name}
            </T>
            <FreshBadge item={item} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
            <View style={{ alignSelf: 'flex-start', marginTop: 1 }}>
              <Icon name="pin" size={14} />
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
