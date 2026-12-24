import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { COATS } from '@/cats/catSvg';
import { useDbQuery } from '@/db/bus';
import { DEMO } from '@/db/demo';
import { listActive, setSetting, upsertMember, type Member, type StockView } from '@/db/repo';
import { joinSharing, stopSharing, SyncError, useSync } from '@/sync/engine';
import { dropInvite, inviteLink, useHeldInvite } from '@/sync/invite';
import { decodePairing, type Pairing } from '@/sync/pair';
import { BringBack } from '@/ui/BackupCard';
import { CoatPicker } from '@/ui/CoatPicker';
import { Appear, Button, Card, Field, Screen, T } from '@/ui/components';
import { fx } from '@/ui/feedback';
import { isStandalone } from '@/ui/Install';
import { notSaved, toast } from '@/ui/overlay';
import { copyText } from '@/ui/passOn';
import { Mascot } from '@/ui/SpriteCat';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';
import { useMe, useMembers } from '@/ui/useMe';

/** The second phone: an invite opened or pasted, then "which cat is you?". With ?copy=1, a saved copy instead. */
export default function Join() {
  useTheme();
  const { copy } = useLocalSearchParams<{ copy?: string }>();
  const { on } = useSync();
  const [joined, setJoined] = useState(false);
  useEffect(() => dropInvite, []); // left without joining: the invite isn't kept
  if (copy)
    return (
      <Screen>
        <Heading title="Bring back your list" text="Use the copy you saved from the Cats tab, on this phone or another one." />
        <Card>
          <BringBack alone />
        </Card>
      </Screen>
    );
  if (joined) return <WhichCat />;
  return on ? <AlreadyShares /> : <Accept onJoined={() => setJoined(true)} />;
}

function Heading({ title, text }: { title: string; text?: string }) {
  useTheme();
  return (
    <Appear style={{ alignItems: 'center', gap: 6 }}>
      <Mascot mood="happy" height={92} noPet />
      <T weight="bold" size={22} style={{ textAlign: 'center' }}>
        {title}
      </T>
      {text ? <T style={{ textAlign: 'center' }}>{text}</T> : null}
    </Appear>
  );
}

function AlreadyShares() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const busy = useRef(false);
  return (
    <Screen>
      <Heading title="This phone already shares a list" text="To join another one, stop sharing here first. Both phones keep their lists." />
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
    </Screen>
  );
}

const onIPhoneTab = () => Platform.OS === 'web' && !isStandalone() && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

function Accept({ onJoined }: { onJoined: () => void }) {
  useTheme();
  const db = useSQLiteContext();
  const held = useHeldInvite();
  const { data: food } = useDbQuery(listActive, [], [] as StockView[]);
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const elsewhere = onIPhoneTab();
  const invite = decodePairing(pasted) ?? (held ? decodePairing(held) : null);

  const join = async (p: Pairing) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await joinSharing(db, p);
      fx.hello();
      onJoined();
    } catch (e) {
      if (e instanceof SyncError) {
        fx.error();
        setProblem(e.message);
      } else notSaved(e);
      setBusy(false);
    }
    working.current = false;
  };

  return (
    <Screen>
      <Heading title="Join your household’s list?" text="One list on both phones, from now on." />
      {DEMO ? (
        <T weight="medium" style={{ textAlign: 'center' }}>
          Sharing works on the real site, not in this demo.
        </T>
      ) : null}
      {elsewhere ? (
        <Card style={{ gap: 10, backgroundColor: C.butter }}>
          <T weight="medium">Add Purrventory to your Home Screen first, open it there, then paste this invite.</T>
          <T size={14}>The Home Screen app keeps its own list. To add it, tap Share, then Add to Home Screen.</T>
          {invite ? (
            <Button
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
    </Screen>
  );
}

function WhichCat() {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: members } = useMembers();
  const { data: me } = useMe();
  const [adding, setAdding] = useState<Member | null>(null);
  const working = useRef(false);

  const choose = async (m: Member, isNew: boolean) => {
    if (working.current) return;
    working.current = true;
    try {
      if (isNew) await upsertMember(db, m); // its id was made with the form: a second try can't add them twice
      await setSetting(db, 'me', m.id);
      fx.saved();
      toast(`Hi ${m.name.trim()}!`);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      notSaved(e);
    }
    working.current = false;
  };

  return (
    <Screen>
      <Heading title="Which cat is you?" text="You’re in. The shared list is on this phone now." />
      {members.map((m) => (
        <Card key={m.id} sfx="none" onPress={() => choose(m, false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Mascot coat={m.coat} mood="neutral" height={64} noPet />
          <View style={{ flex: 1 }}>
            <T weight="bold" size={18} numberOfLines={2}>
              {m.name}
            </T>
            <T size={13} color={C.inkSoft}>
              {COATS[m.coat]?.label ?? m.coat}
              {m.id === me?.id ? ' · this phone until now' : ''}
            </T>
          </View>
        </Card>
      ))}
      {adding ? (
        <Card style={{ gap: 6 }}>
          <Field label="Your name" maxLength={40} value={adding.name} onChangeText={(name) => setAdding({ ...adding, name })} />
          <CoatPicker value={adding.coat} onChange={(coat) => setAdding({ ...adding, coat })} />
          <Button label="That’s me" icon="paw" sfx="none" disabled={!adding.name.trim()} style={{ marginTop: 10 }} onPress={() => choose(adding, true)} />
          <Button small label="Cancel" variant="ghost" onPress={() => setAdding(null)} />
        </Card>
      ) : (
        <Button label="Someone new" icon="cats" variant="soft" onPress={() => setAdding({ id: randomUUID(), name: '', coat: 'grey' })} />
      )}
    </Screen>
  );
}
