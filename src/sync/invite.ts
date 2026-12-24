import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { encodePairing, type Pairing } from './pair';

/** The published web app: an invite made in the phone app opens there too. */
const SITE = 'https://ogrimm26.github.io/purrventory/';
const WEB = Platform.OS === 'web' && typeof window !== 'undefined';

/** The invite as a link. What follows # stays in the browser: no server ever sees it. */
export const inviteLink = (p: Pairing) =>
  `${WEB ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/` : SITE}#join=${encodePairing(p)}`;

// ---------- an invite this page was opened with ----------

let held: string | null = null; // in memory only
let fresh = false; // not shown yet
const listeners = new Set<() => void>();
const hold = (text: string | null) => {
  held = text;
  listeners.forEach((l) => l());
};

/** Takes the invite out of the address bar, so it isn't left in the history or in a screenshot. */
function take(): boolean {
  if (!WEB || !window.location.hash.startsWith('#join=')) return false;
  fresh = true;
  hold(window.location.hash.slice(6));
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  return true;
}
take(); // before the router first draws

export const useHeldInvite = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => held, () => held);
export const dropInvite = () => hold(null);

/**
 * Opened from an invite: go and show it, whether or not this phone has been set up. Call once, inside the router.
 * `replace`, not `push`: the router remembers the address it started from, invite and all, until that page is replaced.
 */
export function useInviteLink() {
  const router = useRouter();
  useEffect(() => {
    if (!WEB) return;
    const show = () => {
      if (!fresh) return;
      fresh = false;
      router.replace('/join');
    };
    show();
    const changed = () => take() && show(); // a second link opened in the same tab
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, [router]);
}
