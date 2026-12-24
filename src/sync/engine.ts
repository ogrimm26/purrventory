import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting, setSetting } from '@/db/repo';
import { onDbChange } from '@/db/bus';
import { write } from '@/db/write';
import { keysFrom, open, seal, newSecret } from './crypto';
import { join, PAGE, round, start, waiting, type Wire } from './round';
import type { Pairing } from './pair';

/**
 * Keeps this phone's list and the shared one together while the app is open: a moment after every change here, when
 * the app comes back to the front, and every few seconds in between. Nothing on screen ever waits for it.
 */
export type SyncState =
  | { on: false }
  | {
      on: true;
      /** 'ok' up to date; 'busy' talking; 'offline' no signal; 'asleep' the free project was paused; 'broken' needs a look */
      state: 'ok' | 'busy' | 'offline' | 'asleep' | 'broken';
      /** last time both were the same, ms */
      last: number | null;
      waiting: number;
      /** tries in a row without an answer: after a few, the free project may be asleep rather than the signal gone */
      misses: number;
      problem?: string;
      /** what kind of 'broken' */
      kind?: SyncError['kind'];
    };

/** What went wrong, in words for the screen. */
export class SyncError extends Error {
  kind: 'offline' | 'asleep' | 'setup' | 'key' | 'household' | 'empty' | 'server';
  constructor(kind: SyncError['kind'], message: string) {
    super(message);
    this.kind = kind;
  }
}

const EVERY = 20_000;
const SLOWEST = 5 * 60_000;

/** `off`: once it is aborted this wire sends and writes nothing more, not even the end of a round that had begun. */
async function wire(p: Pairing, off?: AbortSignal): Promise<Wire> {
  const keys = await keysFrom(p.secret);
  const legacy = p.key.startsWith('eyJ'); // the older kind of key is a token as well
  const live = () => {
    if (off?.aborted) throw new SyncError('offline', 'Sharing was stopped.');
  };
  return {
    token: keys.token,
    seal: (slot, text) => seal(keys, slot, text),
    open: (slot, body) => open(keys, slot, body),
    write: (db, fn) =>
      write(db, () => {
        live(); // checked when its turn comes, not when it was queued
        return fn();
      }),
    rpc: async (fn, args) => {
      live();
      const stop = new AbortController();
      const cut = () => stop.abort();
      off?.addEventListener('abort', cut);
      const t = setTimeout(() => stop.abort(), 20_000);
      let res: Response;
      try {
        res = await fetch(`${p.url}/rest/v1/rpc/${fn}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: p.key, ...(legacy ? { Authorization: `Bearer ${p.key}` } : {}) },
          body: JSON.stringify(args),
          signal: stop.signal,
        });
      } catch {
        // a paused project has no address either, so offline and asleep can look the same here
        throw new SyncError('offline', 'No answer from the shared list. It will catch up when there is signal.');
      } finally {
        clearTimeout(t);
        off?.removeEventListener('abort', cut);
      }
      if (res.ok) return res.json();
      const text = await res.text().catch(() => '');
      if (/wrong household/.test(text)) throw new SyncError('household', 'This list belongs to another invite. Ask for a new one.');
      if (/PGRST202|Could not find the function|42501|permission denied/.test(text)) throw new SyncError('setup', 'The project is there, but the setup script hasn’t been run in it yet.');
      if (res.status === 401 || res.status === 403) throw new SyncError('key', 'The project didn’t accept that key. Copy the publishable key again.');
      if (res.status === 540 || /paused/i.test(text)) throw new SyncError('asleep', 'The free project has gone to sleep. Wake it from the Supabase website.');
      throw new SyncError('server', `The shared list answered with an error (${res.status}).`);
    },
  };
}

// ---------- state for the screens ----------

let now: SyncState = { on: false };
const listeners = new Set<() => void>();
const show = (s: SyncState) => {
  now = s;
  listeners.forEach((l) => l());
};
export const syncState = () => now;
export const useSync = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => now, () => now);

// ---------- pairing ----------

const saved = async (db: SQLiteDatabase): Promise<Pairing | null> => {
  const s = await getSetting(db, 'pairing');
  return s ? (JSON.parse(s) as Pairing) : null;
};
export const getPairing = saved;

/** The same failure, in words that fit what was being tried. */
async function told<T>(work: Promise<T>, words: Partial<Record<SyncError['kind'], string>>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    if (e instanceof SyncError && words[e.kind]) throw new SyncError(e.kind, words[e.kind]!);
    throw e;
  }
}

const NO_ANSWER = 'No answer from the shared list. Check your signal and try again.';

/** Does the project let this secret in? */
const knows = (w: Wire) =>
  w.rpc('purr_pull', { p_token: w.token, p_dev: '', p_after: 0, p_limit: 1 }).then(
    () => true,
    (e) => {
      if (e instanceof SyncError && e.kind === 'household') return false;
      throw e;
    },
  );

/** First phone. Throws a SyncError with words for the screen. */
export async function startSharing(db: SQLiteDatabase, url: string, key: string): Promise<Pairing> {
  const words = {
    offline: 'No answer from that address. Check your signal and the project address.',
    household: 'That project already holds another list. Use its invite, or make a new project.',
  };
  // The project lets in only the secret it saw first. So the secret is kept before it is sent, and used again while the
  // project knows it: the answer got lost on the way, or this phone stopped sharing and starts again. A project that was
  // cleared gets a new one, so old invites stop working.
  const kept = await getSetting(db, 'pairing_kept');
  const before = kept ? (JSON.parse(kept) as Pairing) : null;
  const p = { url, key, secret: newSecret() };
  if (before?.url === url && (await told(knows(await wire({ ...p, secret: before.secret })), words))) p.secret = before.secret;
  await setSetting(db, 'pairing_kept', JSON.stringify(p));
  await told(start(db, await wire(p)), words);
  await setSetting(db, 'pairing', JSON.stringify(p));
  begin(db);
  return p;
}

/** Second phone, or this one again after a reinstall. */
export async function joinSharing(db: SQLiteDatabase, p: Pairing): Promise<void> {
  const w = await wire(p);
  // Joining matches up the two kitchens once, so it must wait until the other phone's places and cats are there.
  let cats = false;
  const rpc: Wire['rpc'] = async (fn, args) => {
    const r = await w.rpc<{ rows: { rid: string }[] }>(fn, args);
    cats ||= r.rows.some((x) => x.rid.startsWith('members:'));
    if (!cats && r.rows.length < PAGE) throw new SyncError('empty', 'The other phone hasn’t sent its list yet. Open Purrventory there for a moment, then try again.');
    return r as never;
  };
  await told(join(db, { ...w, rpc }), { offline: NO_ANSWER, household: 'This invite no longer works. Ask the other phone for a new one.' });
  await setSetting(db, 'pairing', JSON.stringify(p));
  begin(db);
}

/** The shared copy was wiped: fill it again from this phone, with the same invite, so the other phone needs nothing. */
export async function restartSharing(db: SQLiteDatabase): Promise<void> {
  const p = await saved(db);
  if (!p) return;
  await told(start(db, await wire(p)), { offline: NO_ANSWER, household: 'The project now holds another list. Stop sharing here, then use its new invite.' });
  begin(db);
}

/** This phone keeps its list and goes its own way; the other phone is not touched. */
export async function stopSharing(db: SQLiteDatabase) {
  const p = await getSetting(db, 'pairing');
  end();
  try {
    if (p) await setSetting(db, 'pairing_kept', p);
    await setSetting(db, 'pairing', null);
  } catch (e) {
    begin(db); // still sharing
    throw e;
  }
  show({ on: false });
}

// ---------- the loop ----------

let running: { stop: () => void; poke: (asked?: boolean) => void } | null = null;
const end = () => {
  running?.stop();
  running = null;
};

/** Try now, for a "Try again" button. */
export const syncNow = () => running?.poke(true);

/** Start keeping the list in step, if this phone shares it. Safe to call again. */
export function begin(db: SQLiteDatabase): () => void {
  end();
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let again = false;
  let fails = 0;
  let misses = 0;
  let w: Wire | null = null;
  const off = new AbortController();
  let last: number | null = null;

  const awake = () => (Platform.OS === 'web' ? document.visibilityState !== 'hidden' : AppState.currentState !== 'background');
  const next = (ms: number) => {
    clearTimeout(timer);
    if (alive) timer = setTimeout(go, ms);
  };
  const go = async () => {
    if (!alive || !w) return;
    if (busy) {
      again = true;
      return;
    }
    if (!awake()) return; // coming back to the front pokes it
    busy = true;
    try {
      await round(db, w);
      fails = misses = 0;
      last = Date.now();
      if (alive) show({ on: true, state: 'ok', last, waiting: 0, misses });
    } catch (e) {
      fails++;
      misses++;
      const kind = e instanceof SyncError ? e.kind : 'server';
      if (!(e instanceof SyncError) && alive) console.warn('[sync]', e);
      const n = await waiting(db).catch(() => 0);
      if (alive)
        show({
          on: true,
          state: kind === 'offline' ? 'offline' : kind === 'asleep' ? 'asleep' : 'broken',
          last,
          waiting: n,
          misses,
          kind,
          problem: e instanceof SyncError ? e.message : 'Something went wrong while sharing. It will try again.',
        });
    }
    busy = false;
    next(again ? 300 : fails ? Math.min(SLOWEST, EVERY * 2 ** (fails - 1)) : EVERY);
    again = false;
  };
  const poke = (asked = false) => {
    fails = 0;
    // only a try someone asked for is shown: the quiet ones would make the words on screen flicker
    if (asked && now.on) show({ ...now, state: 'busy' });
    next(0);
  };
  const back = () => poke();
  // our own changes: a moment later, so a burst of taps goes as one. The other phone's changes queue nothing.
  const offChange = onDbChange(() => {
    waiting(db)
      .then((n) => n > 0 && next(busy ? 1500 : 800))
      .catch(() => {});
  });
  const sub = AppState.addEventListener('change', (s) => s === 'active' && poke());
  if (Platform.OS === 'web') window.addEventListener('online', back);

  saved(db)
    .then(async (p) => {
      if (!p || !alive) return;
      const [n, made] = [await waiting(db), await wire(p, off.signal)];
      if (!alive) return;
      show({ on: true, state: 'busy', last: null, waiting: n, misses: 0 });
      w = made;
      next(0);
    })
    .catch((e) => console.warn('[sync]', e));

  const me = {
    poke,
    stop: () => {
      alive = false;
      off.abort();
      clearTimeout(timer);
      offChange();
      sub.remove();
      if (Platform.OS === 'web') window.removeEventListener('online', back);
    },
  };
  running = me;
  return () => {
    if (running === me) end();
    else me.stop();
  };
}
