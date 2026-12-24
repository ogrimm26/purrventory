import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, type View } from 'react-native';

/** How much of the bottom of `ref`'s view the keyboard covers (0 where the system has already made room for it). */
export function useKeyboardGap() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [gap, setGap] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios'; // it says so beforehand, so the bar moves with the keyboard
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      ref.current?.measureInWindow((_x, y, _w, h) => setGap(Math.max(0, y + h - e.endCoordinates.screenY))),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setGap(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return { ref, gap };
}
