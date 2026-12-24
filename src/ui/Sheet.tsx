import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sheetOpen } from './companionState';
import { D, EASE, SPRING, useReducedMotion } from './motion';
import { useTheme } from './settings';
import { closeOnBack } from './sheetBack';
import { C, R } from './theme';

const NATIVE = Platform.OS !== 'web';
/** Extra panel below the screen's edge, so the spring's overshoot never lifts it off the bottom. */
const BELOW = 40;
/** Its own layer on the web, so the browser needn't repaint it as it moves. */
const LAYER = (Platform.OS === 'web' ? { willChange: 'transform' } : {}) as ViewStyle;
/** On the web, dragging the handle must not also scroll or refresh the page. */
const NO_PAGE_DRAG = (Platform.OS === 'web' ? { touchAction: 'none' } : {}) as ViewStyle;

/**
 * A panel that comes up from the bottom over a dimmed screen. The dim only fades;
 * the panel springs up by its own height. It closes by the dim, Back, Esc, or a
 * pull down on the handle, and leaves the screen before it unmounts, so the parent
 * just flips `open` (and keeps its contents until the next opening).
 */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useTheme();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions().height;
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const [dim] = useState(() => new Animated.Value(0));
  const [y] = useState(() => new Animated.Value(screen)); // out of sight until its height is known
  const height = useRef(0); // 0 until measured
  const opened = useRef(open);
  const drag = useRef<{ from: number; at: number; dy: number; v: number; base: number } | null>(null);

  const closing = useRef(onClose);
  useEffect(() => {
    closing.current = onClose;
  });
  useEffect(() => {
    if (open) return closeOnBack(() => closing.current());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    sheetOpen(true); // the companion cats step aside while the sheet is up
    return () => sheetOpen(false);
  }, [open]);

  const rise = useCallback(() => {
    if (reduced) y.setValue(0);
    else Animated.spring(y, { toValue: 0, ...SPRING.snap, useNativeDriver: NATIVE }).start();
  }, [reduced, y]);

  useEffect(() => {
    opened.current = open;
    if (!mounted) return;
    if (open) {
      Animated.timing(dim, { toValue: 1, duration: reduced ? 120 : D.exit, useNativeDriver: NATIVE }).start();
      if (height.current) rise(); // reopened on its way out
      return;
    }
    const gone = ({ finished }: { finished: boolean }) => {
      if (!finished) return; // reopened meanwhile
      height.current = 0;
      y.setValue(screen);
      setMounted(false);
    };
    if (!reduced) Animated.timing(y, { toValue: height.current || screen, duration: D.exit, easing: EASE.out, useNativeDriver: NATIVE }).start();
    Animated.timing(dim, { toValue: 0, duration: reduced ? 120 : D.exit, useNativeDriver: NATIVE }).start(gone);
  }, [open, mounted, reduced, dim, y, rise, screen]);

  if (!mounted) return null;

  const letGo = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const flick = Date.now() - d.at < 80 && d.v > 0.7; // held still before letting go: not a flick
    if (d.dy > 90 || flick) onClose();
    else rise();
  };
  const moved = (e: GestureResponderEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = Math.max(0, d.base + e.nativeEvent.pageY - d.from);
    const now = Date.now();
    d.v = (dy - d.dy) / Math.max(1, now - d.at);
    d.dy = dy;
    d.at = now;
    y.setValue(dy);
  };

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#000', opacity: dim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }) }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
      <Animated.View
        onLayout={(e) => {
          const was = height.current;
          const now = e.nativeEvent.layout.height;
          height.current = now;
          if (!opened.current) return;
          if (!was) {
            y.setValue(reduced ? 0 : now);
            rise();
          } else if (now !== was && !drag.current && !reduced) {
            // a taller or shorter step: from where the panel's edge is now, not in one jump
            y.stopAnimation((at) => {
              y.setValue(at + now - was);
              rise();
            });
          }
        }}
        style={{
          maxHeight: screen * 0.85 + BELOW,
          marginBottom: -BELOW,
          backgroundColor: C.bg,
          borderTopLeftRadius: R.lg,
          borderTopRightRadius: R.lg,
          borderWidth: 2,
          borderBottomWidth: 0,
          borderColor: C.ink,
          opacity: reduced ? dim : 1,
          transform: [{ translateY: y }],
          ...LAYER,
        }}
      >
        {/* more panel below it, for the moment a shorter step is still up where the taller one was */}
        <View pointerEvents="none" style={{ position: 'absolute', left: -2, right: -2, top: '100%', marginTop: -4, height: screen, backgroundColor: C.bg, borderLeftWidth: 2, borderRightWidth: 2, borderColor: C.ink }} />
        <View
          style={[{ paddingTop: 10, paddingBottom: 12, alignItems: 'center' }, NO_PAGE_DRAG]}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            const d = { from: e.nativeEvent.pageY, at: Date.now(), dy: 0, v: 0, base: 0 };
            drag.current = d;
            y.stopAnimation((at) => (d.base = at)); // caught while still springing: carry on from there
          }}
          onResponderMove={moved}
          onResponderRelease={letGo}
          onResponderTerminate={letGo}
        >
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.line }} />
        </View>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 + insets.bottom + BELOW, gap: 12 }}>
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

/** Contents that change in place (a second step): the new ones fade in while the panel stays where it is. */
export function Swap({ id, children }: { id: string | number; children: ReactNode }) {
  const [first, setFirst] = useState<string | number | null>(id); // null once it has changed
  if (first !== null && id !== first) setFirst(null);
  return (
    <Fade key={id} on={first === null}>
      {children}
    </Fade>
  );
}
function Fade({ on, children }: { on: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [v] = useState(() => new Animated.Value(on ? 0.3 : 1));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduced ? 120 : D.micro, useNativeDriver: NATIVE }).start();
  }, [v, reduced]);
  return <Animated.View style={{ gap: 12, opacity: v }}>{children}</Animated.View>;
}
