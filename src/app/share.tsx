import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useDbQuery } from '@/db/bus';
import { DEMO } from '@/db/demo';
import { getPairing, startSharing, SyncError, useSync } from '@/sync/engine';
import { inviteLink } from '@/sync/invite';
import { encodePairing, projectKey, projectUrl, type Pairing } from '@/sync/pair';
import { SETUP_SCRIPT } from '@/sync/setupScript';
import { CatsTop } from '@/ui/CatsTop';
import { Button, Card, Field, T } from '@/ui/components';
import { Enter } from '@/ui/Enter';
import { fx } from '@/ui/feedback';
import { notSaved, toast } from '@/ui/overlay';
import { canSend, copyText, sendText } from '@/ui/passOn';
import { Page, Top } from '@/ui/PageTop';
import { Step as Numbered } from '@/ui/Step';
import { PAGE, tintOf, type Tint } from '@/ui/tints';
import { useTheme } from '@/ui/settings';
import { C } from '@/ui/theme';
import { useMe } from '@/ui/useMe';

const WEB = Platform.OS === 'web';

/** The first phone sets sharing up here, once; afterwards the page holds the invite. */
export default function Share() {
  useTheme();
  const db = useSQLiteContext();
  const { on } = useSync();
  const { data: me, loading } = useMe();
  const [pairing, setPairing] = useState<Pairing | null | undefined>(undefined); // undefined: not read yet
  useEffect(() => {
    let alive = true;
    getPairing(db).then(
      (p) => alive && setPairing(p),
      () => alive && setPairing(null),
    );
    return () => {
      alive = false;
    };
  }, [db, on]);

  // the band is there from the first frame, so nothing but the words comes later
  if (pairing === undefined || loading) return <Page tint={PAGE.share}><Top tint={PAGE.share}>{null}</Top></Page>;
  return pairing ? <Invite pairing={pairing} /> : <SetUp someone={!!me} onDone={setPairing} />;
}

function Step({ n, title, tint, children }: { n: number; title: string; tint: Tint; children: React.ReactNode }) {
  useTheme();
  return (
    <Enter index={n}>
      <Card style={{ gap: 10, borderColor: tintOf(tint)[1] }}>
        <Numbered n={n} tint={tint}>
          <T weight="bold" size={18}>
            {title}
          </T>
        </Numbered>
        {children}
      </Card>
    </Enter>
  );
}

const Problem = ({ children }: { children: string }) => (
  <T size={14} weight="medium" color={C.danger}>
    {children}
  </T>
);

/** `someone`: this phone has its cat. Without one it is a computer opened for the script: it has no list to share. */
function SetUp({ someone, onDone }: { someone: boolean; onDone: (p: Pairing) => void }) {
  useTheme();
  const db = useSQLiteContext();
  const [address, setAddress] = useState('');
  const [keyText, setKeyText] = useState('');
  const [left, setLeft] = useState({ address: false, key: false }); // complain once they have moved on, not while typing
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [scriptOut, setScriptOut] = useState(false); // the clipboard was refused: show it to copy by hand

  const url = projectUrl(address);
  const k = projectKey(keyText);
  const key = 'key' in k ? k.key : null;
  const secret = 'problem' in k && k.problem === 'secret';

  const copyScript = async () => {
    try {
      if (!WEB) return void (await sendText(SETUP_SCRIPT));
      if (await copyText(SETUP_SCRIPT)) {
        fx.saved();
        toast('Script copied. Paste it in the SQL Editor.');
      } else setScriptOut(true);
    } catch {
      setScriptOut(true);
    }
  };
  const begin = async () => {
    if (working.current || !url || !key) return;
    working.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const p = await startSharing(db, url, key);
      fx.saved();
      onDone(p);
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
    <Page tint={PAGE.share} style={{ paddingBottom: 60 }}>
      <CatsTop tint={PAGE.share}>
        <T>One list on both phones, kept in a free database of your own. You set it up once. The other phone only needs your invite.</T>
        <T size={14}>Your list is scrambled on the phone before it is sent. Supabase stores it but can’t read it.</T>
        {DEMO ? <T weight="medium">Sharing works on the real site, not in this demo.</T> : null}
      </CatsTop>
      <Step n={1} tint="butter" title="Make a free project">
        <T>Go to supabase.com, sign up and make a project. Any name will do. A computer is easiest.</T>
        <Button small label="Open supabase.com" variant="ghost" onPress={() => Linking.openURL('https://supabase.com/dashboard/new').catch(() => {})} />
      </Step>
      <Step n={2} tint="mint" title="Run the setup script">
        <T>In the project, open SQL Editor, paste the script and press Run.</T>
        <Button label={WEB ? 'Copy the script' : 'Send the script'} variant="soft" sfx="none" onPress={copyScript} />
        {scriptOut ? <Field label="Select all of this and copy it" value={SETUP_SCRIPT} multiline selectTextOnFocus style={{ height: 120, fontSize: 16 }} /> : null}
        {WEB ? (
          <T size={13} color={C.inkSoft}>
            On a computer? Open this same page there to copy it.
          </T>
        ) : null}
      </Step>
      <Step n={3} tint="peach" title="Paste two things">
        <T>Press Connect at the top of the project. You need its address and its publishable key.</T>
        <View>
          <Field
            label="Project address"
            placeholder="https://….supabase.co"
            value={address}
            onChangeText={(t) => (setAddress(t), setProblem(null))}
            onBlur={() => setLeft((l) => ({ ...l, address: true }))}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          {address.trim() && !url && left.address ? <Problem>That isn’t a project address. It ends in .supabase.co</Problem> : null}
        </View>
        <View>
          <Field
            label="Publishable key"
            placeholder="sb_publishable_…"
            value={keyText}
            onChangeText={(t) => (setKeyText(t), setProblem(null))}
            onBlur={() => setLeft((l) => ({ ...l, key: true }))}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {secret ? <Problem>That is the secret key. Never share it. Use the publishable one.</Problem> : keyText.trim() && !key && left.key ? <Problem>That isn’t the whole key. It starts with sb_publishable_</Problem> : null}
        </View>
        {problem ? <Problem>{problem}</Problem> : null}
        {!someone ? <T weight="medium">Do this step on the phone that has your list.</T> : null}
        <Button label={busy ? 'Starting…' : 'Start sharing'} icon="paw" sfx="none" disabled={!url || !key || busy || DEMO || !someone} onPress={begin} />
      </Step>
    </Page>
  );
}

function Invite({ pairing }: { pairing: Pairing }) {
  useTheme();
  const router = useRouter();
  const [shown, setShown] = useState(false); // the clipboard was refused: show it to copy by hand
  // how far this phone has read the other's changes: 0 until there is another phone. Its first ones here say hello.
  const s = useSync();
  const matched = s.on && s.last != null;
  const { data: read } = useDbQuery((d) => d.getFirstAsync<{ value: string }>(`SELECT value FROM sync_meta WHERE key = 'cursor'`), [], null);
  const alone = useRef(false);
  useEffect(() => {
    if (matched && read?.value === '0') alone.current = true;
    else if (alone.current && Number(read?.value) > 0) {
      alone.current = false;
      fx.hello();
    }
  }, [matched, read]);
  const link = inviteLink(pairing);
  const text = `Join our kitchen list in Purrventory: ${link}`;

  const send = async () => {
    try {
      // the phone app can't be opened by the link, so the code goes along to be pasted there
      await sendText(WEB ? text : `${text}\n\nIn the phone app, paste this: ${encodePairing(pairing)}`);
    } catch {
      copy();
    }
  };
  const copy = async () => {
    if (WEB && (await copyText(text))) {
      fx.saved();
      toast('Invite copied. Send it to the other phone.');
    } else setShown(true);
  };

  return (
    <Page tint={PAGE.share}>
      <CatsTop tint={PAGE.share} title="Sharing is on" text="Now invite the other phone. The invite shows it the way." />
      <Card style={{ gap: 10 }}>
        {canSend() ? <Button label="Send the invite" onPress={send} /> : null}
        <Button label={WEB ? 'Copy' : 'Show the invite'} variant={canSend() ? 'ghost' : 'primary'} sfx="none" onPress={copy} />
        {shown ? <Field label="Select all of this and copy it" value={text} multiline selectTextOnFocus style={{ minHeight: 110 }} /> : null}
        <T weight="medium">Anyone with this invite can see and change your list. Send it only to the other phone.</T>
        <T size={13} color={C.inkSoft}>
          Your list is scrambled on the phone before it is sent. Supabase stores it but can’t read it.
        </T>
      </Card>
      <Button label="Done" variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Page>
  );
}
