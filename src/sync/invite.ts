import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { getSetting } from '@/db/repo';
import { decodePairing, encodePairing, type Pairing } from './pair';

/** The published web app: an invite made in the phone app opens there too. */
const SITE = 'https://ogrimm26.github.io/purrventory/';
const WEB = Platform.OS === 'web' && typeof window !== 'undefined';

/** On an iPhone or iPad. An iPad calls itself a Mac, but no Mac has a touch screen. */
export const isApple = () => WEB && (/iPhone|iPod|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
/** Opened from the home screen (or as the phone app), not in a browser tab. */
export const isStandalone = () =>
  !WEB || window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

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

/** The cat a home-screen icon was made for: whoever used Purrventory in Safari on this same iPhone. */
export const heldCat = () => (isStandalone() ? (/&me=([\w-]{36})$/.exec(held ?? '')?.[1] ?? null) : null);

/**
 * Has this phone already done what the invite asks? The icon of an iPhone opens with the same invite every time
 * (useIconInvite), also long after the phone stopped sharing or moved to another list: then it is only its address.
 */
export async function isOldNews(db: SQLiteDatabase, text: string): Promise<boolean> {
  const p = decodePairing(text);
  if (!p) return false;
  const known = (await Promise.all(['pairing', 'pairing_kept'].map((k) => getSetting(db, k)))).filter((s) => s !== null).map((s) => JSON.parse(s) as Pairing);
  return isApple() && isStandalone() ? known.length > 0 : known[0]?.secret === p.secret && !!(await getSetting(db, 'pairing'));
}

/**
 * Opened from an invite: go and show it, whether or not this phone has been set up. Call once, inside the router.
 * `replace`, not `push`: the router remembers the address it started from, invite and all, until that page is replaced.
 */
export function useInviteLink() {
  const router = useRouter();
  const db = useSQLiteContext();
  useEffect(() => {
    if (!WEB) return;
    const show = async () => {
      if (!fresh || !held) return;
      fresh = false;
      const old = await isOldNews(db, held).catch(() => false);
      if (old) dropInvite();
      router.replace(old ? '/' : '/join');
    };
    show();
    const changed = () => void (take() && show()); // a second link opened in the same tab
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, [router, db]);
}

/**
 * An iPhone's home-screen app starts with storage of its own, empty, whatever Safari holds, and links always open in
 * Safari. The only thing that gets across is the icon's address. So while a page that asks for the icon is open in
 * Safari, the address carries the invite (and `me`, once this person has a cat), and the manifest steps aside: with one,
 * the icon would open at its start_url instead. The address goes back as soon as the page is left.
 */
export function useIconInvite(page: '/join' | '/icon', p: Pairing | null, me: string | null = null) {
  const hash = p && isApple() && !isStandalone() ? `#join=${encodePairing(p)}${me ? `&me=${me}` : ''}` : null;
  useEffect(() => {
    if (!hash) return;
    const root = process.env.EXPO_BASE_URL ?? '';
    const link = document.querySelector('link[rel=manifest]');
    link?.remove();
    const put = () => {
      // only this page's own entry: on the way out the address is already the next page's
      if (window.location.pathname === root + page) window.history.replaceState(window.history.state, '', `${root}/${hash}`);
    };
    put();
    const t = setInterval(put, 400); // the router writes its own address a moment after the page has come in
    return () => {
      clearInterval(t);
      if (link) document.head.appendChild(link);
      if (window.location.hash === hash) window.history.replaceState(window.history.state, '', root + page);
    };
  }, [hash, page]);
}
