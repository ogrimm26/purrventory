import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { write } from '@/db/write';
import { Button, Icon, T } from './components';
import { C } from './theme';

/**
 * The browser lets one window at a time open the database, and on Android the app on the home screen and a tab left open
 * in Chrome share it. So the newest window gets it: it asks, and the one that has it saves what it was doing, lets go and
 * says where Purrventory is now. Letting go takes a reload: expo-sqlite keeps the files until its page is gone.
 *
 * Whoever holds the lock may open the database. Phones, and browsers without locks, just open it.
 */
type State = 'asking' | 'mine' | 'away' | 'stuck';
const NAME = 'purrventory';
/** Kept through that reload, for this window only: the other one has it now, don't ask for it straight back. */
const AWAY = 'purr-away';
const PATIENCE = 1000;

let state: State = 'asking';
const listeners = new Set<() => void>();
const show = (s: State) => {
  state = s;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

const flag = (on?: boolean) => {
  try {
    if (on === undefined) return sessionStorage.getItem(AWAY) === '1';
    if (on) sessionStorage.setItem(AWAY, '1');
    else sessionStorage.removeItem(AWAY);
  } catch {
    // storage refused: the app will say so itself when it opens the database
  }
  return false;
};

let channel: BroadcastChannel | null = null;
let db: SQLiteDatabase | null = null;
let waiting = false;

/** The database this window has open, to be closed properly before another window gets it. */
export const useLetGo = (open: SQLiteDatabase) =>
  useEffect(() => {
    db = open;
  }, [open]);

async function letGo() {
  const closed = (async () => {
    if (!db) return;
    await write(db, async () => {}); // everything asked for so far is saved
    await db.closeAsync();
  })().catch(() => {});
  await Promise.race([closed, new Promise((r) => setTimeout(r, 2000))]);
  flag(true);
  window.location.reload();
}

/** Ours until this page is gone. */
const hold = async (late: boolean) => {
  waiting = false;
  flag(false);
  if (late) await new Promise((r) => setTimeout(r, 200)); // the other page's files are let go a moment after its lock
  show('mine');
  await new Promise(() => {});
};

function ask() {
  show('asking');
  let tries = 0;
  const again = () => {
    if (state !== 'asking') return;
    if (tries++ === 3) return show('stuck'); // asleep in the background, or an older version
    channel?.postMessage('mine');
    setTimeout(again, PATIENCE);
  };
  if (waiting) return again();
  waiting = true;
  const from = Date.now();
  navigator.locks.request(NAME, () => hold(Date.now() - from > 50)).catch(() => show('mine')); // not allowed here (a frame): open it as before
  setTimeout(again, 30); // nobody has it, mostly: then there is nobody to ask
}

/** After letting go: only if the other window has been closed since. */
function ifFree() {
  navigator.locks.request(NAME, { ifAvailable: true }, (lock) => (lock ? hold(false) : void (state === 'asking' && show('away')))).catch(() => show('mine'));
}

if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.locks || typeof BroadcastChannel === 'undefined') state = 'mine';
else {
  channel = new BroadcastChannel(NAME);
  channel.onmessage = () => {
    if (state === 'mine') letGo();
  };
  document.addEventListener('visibilitychange', () => {
    if (state === 'away' && document.visibilityState === 'visible') ifFree();
  });
  if (flag()) ifFree();
  else ask();
}

export function OneWindow({ loading, children }: { loading: ReactNode; children: ReactNode }) {
  const s = useSyncExternalStore(subscribe, () => state, () => 'mine' as State);
  if (s === 'mine') return children;
  if (s === 'asking') return loading;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: C.bg }}>
      <Icon name="paw" size={72} />
      <T weight="bold" size={20} style={{ textAlign: 'center' }}>
        Purrventory is open in your other window
      </T>
      <T style={{ textAlign: 'center' }}>{s === 'stuck' ? 'It isn’t answering. Close it, then try here again.' : 'I can only be in one place at a time. Your food list is safe.'}</T>
      <Button label="Use it here" onPress={ask} />
    </View>
  );
}
