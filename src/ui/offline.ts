import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { listMembers } from '@/db/repo';
import { DEMO } from '@/db/demo';
import { SPRITE_SRC } from '@/cats/sprites';
import { RIG_LID, RIG_SRC } from '@/cats/rigs';
import { coatId } from './SpriteCat';
import { toast } from './overlay';

/** '/purrventory' on the live site; previews and local copies are served from a root and get no offline copy. */
const BASE = process.env.EXPO_BASE_URL ?? '';

/** Fetching is enough: the service worker (scripts/sw.js) keeps what passes through it. One at a time, in nobody's way. */
async function fetchQuietly(urls: Iterable<string>) {
  for (const u of urls) {
    if (await caches.match(u, { ignoreSearch: true })) continue;
    await (await fetch(u, { priority: 'low' } as RequestInit)).arrayBuffer();
  }
}

/** On the web a bundled picture is its address, or { uri }. */
const address = (src: unknown) => (typeof src === 'string' ? src : ((src as { uri?: string } | null)?.uri ?? ''));
/** Every picture of the household's own cats. */
const pictures = (coats: Iterable<ReturnType<typeof coatId>>) =>
  new Set([...coats].flatMap((c) => [SPRITE_SRC, RIG_SRC, RIG_LID].flatMap((all) => Object.values(all[c] ?? {}).map(address))).filter(Boolean));

/** On the live site: open without signal, and quicker. Starts once the first screen is up, so it never slows it. */
export function useOffline() {
  const db = useSQLiteContext();
  useEffect(() => {
    if (Platform.OS !== 'web' || !BASE || DEMO || process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    let alive = true;
    let site: ServiceWorkerRegistration | undefined;
    let looked = Date.now();
    const updating = !!sw.controller; // the very first copy is no news
    // the new version is in place, but this page carries on as it is: no reload in the middle of something
    const news = () => updating && toast('A new version is ready next time you open me.', { icon: 'sparkle' });
    const look = () => {
      if (document.visibilityState !== 'visible' || Date.now() - looked < 3_600_000) return;
      looked = Date.now();
      site?.update().catch(() => {});
    };
    const t = setTimeout(async () => {
      try {
        site = await sw.register(`${BASE}/sw.js`, { scope: `${BASE}/`, updateViaCache: 'none' });
        await sw.ready;
        if (!alive || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
        const coats = new Set((await listMembers(db)).map((m) => coatId(m.coat)));
        await fetchQuietly([`${BASE}/canvaskit.wasm`, ...pictures(coats)]);
      } catch {
        // no signal, or not allowed here: next time. Everything else works as before.
      }
    }, 3000);
    sw.addEventListener('controllerchange', news);
    document.addEventListener('visibilitychange', look);
    return () => {
      alive = false;
      clearTimeout(t);
      sw.removeEventListener('controllerchange', news);
      document.removeEventListener('visibilitychange', look);
    };
  }, [db]);
}
