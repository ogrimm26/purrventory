import { useSyncExternalStore } from 'react';

/** The four tabs, and which one is open. A page on top of them keeps the tab it was opened from: that's where Back goes. */
export const TABS = [
  { name: 'home', label: 'Home', href: '/' },
  { name: 'search', label: 'Shopping', href: '/search' },
  { name: 'places', label: 'Places', href: '/places' },
  { name: 'cats', label: 'Cats', href: '/cats' },
] as const;

let open: string = TABS[0].href;
const listeners = new Set<() => void>();
export const isTab = (path: string) => TABS.some((t) => t.href === path);
export const openTab = (path: string) => {
  if (path === open || !isTab(path)) return;
  open = path;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = () => open;
export const useOpenTab = () => useSyncExternalStore(subscribe, read, read);
