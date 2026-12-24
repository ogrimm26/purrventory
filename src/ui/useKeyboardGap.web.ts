import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';

/** Browsers lay the keyboard over the page and only shrink the part you see: how much of the bottom of the page that hides. */
export function useKeyboardGap() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [gap, setGap] = useState(0);
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const look = () => {
      const page = document.getElementById('root')?.getBoundingClientRect().bottom ?? window.innerHeight;
      const hidden = Math.round(page - seen.offsetTop - seen.height);
      setGap(seen.scale > 1.01 || hidden < 80 ? 0 : hidden); // zoomed in, or only the browser's own bar
    };
    seen.addEventListener('resize', look);
    seen.addEventListener('scroll', look);
    return () => {
      seen.removeEventListener('resize', look);
      seen.removeEventListener('scroll', look);
    };
  }, []);
  return { ref, gap };
}
