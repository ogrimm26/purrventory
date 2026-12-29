import { useWindowDimensions } from 'react-native';

/** The widest a page's words and buttons get, pt. Wider, lines are hard to read and the thumb has far to go; the colour still fills the window. */
export const COLUMN = 640;
/** With two columns side by side. */
const PAIR = 1040;

/**
 * Where a page's content stands in the window. `two`: the page has parts that may stand side by side, on a screen with
 * room for them. `side`: how far the content is from the window's edge, before its own padding.
 */
export function useColumn(pair = false) {
  const { width, height, fontScale } = useWindowDimensions();
  const two = pair && width / (fontScale || 1) >= 900;
  const max = two ? PAIR : COLUMN;
  return { width, height, two, max, side: Math.max(0, (width - max) / 2), room: Math.min(width, two ? (PAIR - 20) / 2 : max) / (fontScale || 1) };
}
