import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useDbQuery } from '@/db/bus';
import { DEMO } from '@/db/demo';
import { beCat, mustChoose } from '@/db/phones';
import { getMe, listActive, listMembers, type StockView } from '@/db/repo';
import { joinSharing, stopSharing, SyncError, useSync } from '@/sync/engine';
import { dropInvite, heldCat, inviteLink, isApple, isStandalone, useHeldInvite, useIconInvite } from '@/sync/invite';
import { decodePairing, type Pairing } from '@/sync/pair';
import { BringBack } from '@/ui/BackupCard';
import { CatsTop } from '@/ui/CatsTop';
import { Button, Card, Field, T } from '@/ui/components';
import { Enter } from '@/ui/Enter';
import { Page } from '@/ui/PageTop';
import { PAGE } from '@/ui/tints';
import { fx } from '@/ui/feedback';
import { notSaved, shortName, toast } from '@/ui/overlay';
import { copyText } from '@/ui/passOn';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';
import { useMe } from '@/ui/useMe';
import { WhoIsThis } from '@/ui/WhoIsThis';

/** The second phone: an invite opened or pasted, then whose phone it is, unless that is plain. With ?copy=1, a saved copy instead. */
export default function Join() {
  useTheme();
  const { copy } = useLocalSearchParams<{ copy?: string }>();
  const { on } = useSync();
  const { data: me, loading } = useMe();
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false); // sharing is on a moment before we know what comes next: this page stays until then
  useEffect(() => dropInvite, []); // left without joining: the invite isn't kept
  if (copy)
    return (
      <Asks title="Bring back your list" text="Use the copy you saved from the Cats tab, on this phone or another one.">
        <Card>
          <BringBack alone />
        </Card>
      </Asks>
    );
  if (joined || (on && !joining && !loading && !me)) return <WhichCat />; // also when this page was closed before they said
  return on && !joining ? <AlreadyShares /> : <Accept onJoining={setJoining} onJoined={() => setJoined(true)} />;
}

/** What the page asks, over the two cats it is about, and what to do about it. */
function Asks({ title, text, note, children }: { title: string; text?: string; note?: string; children: ReactNode }) {
  useTheme();
  return (
    <Page tint={PAGE.join}>
      <CatsTop tint={PAGE.join} title={title} text={text}>
        {note ? (
          <T weight="medium" style={{ textAlign: 'center' }}>
            {note}
          </T>
        ) : null}
      </CatsTop>
      <Enter index={1} style={{ gap: 12 }}>
        {children}
      </Enter>
    </Page>
  );
}

function AlreadyShares() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const busy = useRef(false);
  return (
    <Asks title="This phone already shares a list" text="To join another one, stop sharing here first. Both phones keep their lists.">
      <Button label="Keep things as they are" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Button
        label="Stop sharing, then join"
        variant="ghost"
        onPress={async () => {
          if (busy.current) return;
          busy.current = true;
          await stopSharing(db).catch(notSaved);
          busy.current = false;
        }}
      />
    </Asks>
  );
}

function Accept({ onJoining, onJoined }: { onJoining: (yes: boolean) => void; onJoined: () => void }) {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const held = useHeldInvite();
  const { data: food } = useDbQuery(listActive, [], [] as StockView[]);
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const elsewhere = isApple() && !isStandalone();
  const invite = decodePairing(pasted) ?? (held ? decodePairing(held) : null);
  useIconInvite('/join', invite);
  const [mine] = useState(heldCat);

  const join = async (p: Pairing) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setProblem(null);
    onJoining(true);
    try {
      await joinSharing(db, p);
      fx.hello();
      const cat = mine && (await listMembers(db)).find((m) => m.id === mine);
      if (cat) await beCat(db, cat, true); // the same person as in Safari on this iPhone, which now counts no longer
      if (await mustChoose(db)) return onJoined();
      toast(`You’re in, ${shortName((await getMe(db))!.name)}!`);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      if (e instanceof SyncError) {
        fx.error();
        setProblem(e.message);
      } else notSaved(e);
      setBusy(false);
      onJoining(false);
    }
    working.current = false;
  };
  // the icon was made by someone who had joined already: nothing left to ask
  const first = useRef(join);
  useEffect(() => {
    const p = mine && held ? decodePairing(held) : null;
    if (p) first.current(p);
  }, [mine, held]);

  return (
    <Asks title="Join your household’s list?" text="One list on both phones, from now on." note={DEMO ? 'Sharing works on the real site, not in this demo.' : undefined}>
      {elsewhere ? (
        <Card style={{ gap: 10, backgroundColor: C.butter }}>
          <T weight="medium">{invite ? 'Tap Share, then Add to Home Screen. The icon opens with this invite in it.' : 'Add Purrventory to your Home Screen, open it there, then paste the invite.'}</T>
          <T size={14}>The Home Screen app keeps a list of its own, so join there and not here.{invite ? ' If it asks for the invite, paste it.' : ''}</T>
          {invite ? (
            <Button
              small
              variant="ghost"
              label="Copy the invite"
              sfx="none"
              onPress={async () => {
                if (!(await copyText(inviteLink(invite)))) return (fx.error(), toast('That didn’t copy. Copy it from the message instead.', { mood: 'sad' }));
                fx.saved();
                toast('Invite copied. Paste it in the Home Screen app.');
              }}
            />
          ) : null}
        </Card>
      ) : null}
      <Card style={{ gap: 10 }}>
        {held && !invite && !pasted ? <T weight="medium">That invite is cut short. Copy the whole message and paste it here.</T> : null}
        {held && invite && !pasted ? (
          <T weight="medium">Your invite is ready.</T>
        ) : (
          <Field
            label="Paste the invite here"
            placeholder="The link, or the whole message"
            value={pasted}
            onChangeText={(t) => (setPasted(t), setProblem(null))}
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
        {pasted.trim() && !decodePairing(pasted) ? (
          <T size={14} color={C.danger} weight="medium">
            That isn’t a whole invite. Copy the whole message and paste it again.
          </T>
        ) : null}
        {food.length ? <T>{food.length === 1 ? 'Your 1 thing here joins the shared list.' : `Your ${food.length} things here join the shared list.`}</T> : null}
        {problem ? (
          <T size={14} color={C.danger} weight="medium">
            {problem}
          </T>
        ) : null}
        <Button label={busy ? 'Joining…' : elsewhere ? 'Join in this tab instead' : 'Join'} icon="paw" variant={elsewhere ? 'ghost' : 'primary'} sfx="none" disabled={!invite || busy || DEMO || (!!pasted.trim() && !decodePairing(pasted))} onPress={() => invite && join(invite)} />
        <T size={13} color={C.inkSoft}>
          The list is scrambled on the phone before it is sent. Only your phones can read it.
        </T>
      </Card>
    </Asks>
  );
}

/** Joined, but not with a cat of its own: the other phone's must not become this one's by a stray tap. */
function WhichCat() {
  return (
    <Asks title="Whose phone is this?" text="You’re in. The shared list is on this phone now.">
      <WhoIsThis />
    </Asks>
  );
}
