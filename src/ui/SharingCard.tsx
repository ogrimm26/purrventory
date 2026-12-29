import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { restartSharing, stopSharing, SyncError, syncNow, useSync, type SyncState } from '@/sync/engine';
import { SHARE_ART } from './cardArt';
import { Button, Card, Icon, T } from './components';
import { fx } from './feedback';
import { notSaved, toast } from './overlay';
import { useTheme } from './settings';
import { C } from './theme';

const WAKE = 'https://supabase.com/dashboard/projects';

/** "5 min ago". A clock that was put back never makes it negative. */
const ago = (ms: number) => {
  const min = Math.max(0, Math.round(ms / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
};

/** A time that moves on by itself while the card is on screen. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

type On = Extract<SyncState, { on: true }>;
const FRESH = 3 * 60_000; // it matches every 20 seconds: longer than this and the time is worth saying

/** No answer although there is signal: a sleeping project often has no address at all, which looks the same as no signal. */
const quiet = (s: On) => s.state === 'offline' && s.misses >= 3 && Platform.OS === 'web' && navigator.onLine;

function words(s: On, now: number): { title: string; more?: string } {
  const matched = s.last == null ? undefined : `Last matched ${ago(now - s.last)}`;
  const waits = s.waiting ? `${s.waiting} change${s.waiting === 1 ? '' : 's'} waiting` : null;
  switch (s.state) {
    case 'busy':
      return { title: 'Checking the shared list…' };
    case 'ok':
      return { title: s.last != null && now - s.last > FRESH ? matched! : 'Shared · up to date' };
    case 'offline':
      if (quiet(s)) return { title: waits ? `No answer: ${waits}` : 'No answer from the shared list', more: 'If your signal is fine, the free database may be asleep. Wake it on the Supabase website.' };
      return { title: waits ? `No signal: ${waits}` : 'No signal right now', more: matched ? `${matched}. It catches up by itself.` : 'It catches up by itself.' };
    case 'asleep':
      return { title: 'The free database is asleep', more: 'Wake it on the Supabase website. Both phones keep working meanwhile.' };
    case 'broken':
      return s.kind === 'household'
        ? { title: 'The shared copy isn’t there any more', more: 'It was cleared, or the project now holds another list. Everything is still on this phone.' }
        : { title: 'Sharing needs a look', more: s.problem };
  }
}

/** Sharing the list with the other phone: how it is going, and the ways in and out. */
export function SharingCard() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const s = useSync();
  const now = useNow();
  const [sure, setSure] = useState(false); // stopping takes a second tap
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 6000);
    return () => clearTimeout(t);
  }, [sure]);

  if (!s.on)
    return (
      <Card style={{ gap: 10, backgroundColor: C.sky, borderColor: C.edgeSky }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="bold" size={18}>
              Share the list
            </T>
            <T>One list on both phones. Works with no signal too.</T>
          </View>
          <SvgXml xml={SHARE_ART} width={96} height={72} />
        </View>
        <Button label="Set up sharing" onPress={() => router.push('/share')} />
        <Button small label="I have an invite" variant="ghost" onPress={() => router.push('/join')} />
      </Card>
    );

  const { title, more } = words(s, now);
  const maybeAsleep = s.state === 'asleep' || quiet(s);
  const wiped = s.state === 'broken' && s.kind === 'household';
  const run = async (work: () => Promise<void>, done: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      fx.saved();
      toast(done);
    } catch (e) {
      if (e instanceof SyncError) {
        fx.error();
        toast(e.message, { mood: 'sad' });
      } else notSaved(e);
    }
    setBusy(false);
    setSure(false);
  };
  return (
    <Card style={{ gap: 10, backgroundColor: C.sky, borderColor: C.edgeSky }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name={s.state === 'ok' ? 'done' : 'info'} size={28} />
        <T weight="bold" size={18} style={{ flex: 1 }}>
          {title}
        </T>
      </View>
      {more ? <T size={14}>{more}</T> : null}
      {wiped ? <Button label="Send my list again" sfx="none" disabled={busy} onPress={() => run(() => restartSharing(db), 'Your list is on its way.')} /> : null}
      {maybeAsleep ? <Button small label="Open the Supabase website" variant="soft" onPress={() => Linking.openURL(WAKE).catch(() => {})} /> : null}
      {s.state !== 'ok' && s.state !== 'busy' && !wiped ? <Button small label="Try again" variant={maybeAsleep ? 'ghost' : 'soft'} onPress={syncNow} /> : null}
      <Button small={s.state !== 'ok' && s.state !== 'busy'} label="Invite the other phone" variant={s.state === 'ok' || s.state === 'busy' ? 'soft' : 'ghost'} onPress={() => router.push('/share')} />
      <Button
        small
        label={sure ? 'Tap again to stop' : 'Stop sharing'}
        variant="ghost"
        sfx="none"
        disabled={busy}
        onPress={() => {
          if (!sure) return (fx.select(), setSure(true));
          run(() => stopSharing(db), 'This phone keeps its own list now.');
        }}
      />
      {sure ? (
        <T size={13} color={C.inkSoft} style={{ textAlign: 'center' }}>
          Both phones keep their lists.
        </T>
      ) : null}
    </Card>
  );
}
