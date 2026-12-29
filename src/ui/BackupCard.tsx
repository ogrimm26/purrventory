import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { bringBack, readCopy, saveCopy, thingsIn, type Copy } from '@/db/backup';
import { DEMO } from '@/db/demo';
import { useDbQuery } from '@/db/bus';
import { getSetting, listActive, setSetting, type StockView } from '@/db/repo';
import { diffDays, formatDate, today } from '@/domain/expiry';
import { useSync } from '@/sync/engine';
import { COPY_ART } from './cardArt';
import { Button, Card, Field, T } from './components';
import { fx } from './feedback';
import { notSaved, toast } from './overlay';
import { sendText } from './passOn';
import { useTheme } from './settings';
import { C } from './theme';
import { useMe } from './useMe';

const things = (n: number) => `${n} thing${n === 1 ? '' : 's'}`;

/** Hands a file to the browser. False if the person closed the share sheet, so nothing was kept. */
async function keepFile(text: string): Promise<boolean> {
  const file = new File([text], `purrventory-${today()}.json`, { type: 'application/json' });
  // a phone's share sheet can put it in Files, Drive or a chat; a computer just downloads it
  if (/Android|iPhone|iPad|Mobile/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false; // anything else: download it instead
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000); // the download still reads it for a moment
  return true;
}

let picker: HTMLInputElement | null = null;
/** The browser's own file chooser. Nothing happens if it is closed again. */
function pickFile(onText: (text: string) => void) {
  picker?.remove();
  picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json,.txt,text/plain';
  picker.style.display = 'none';
  const input = picker;
  input.onchange = () => {
    // a file that can't be read is not a copy either
    input.files?.[0]?.text().then(onText, () => onText(''));
    input.remove();
  };
  document.body.appendChild(input); // Safari ignores one that isn't on the page
  input.click();
}

/** Choose a copy, see what is in it, bring it back. `alone`: a page of its own, for a phone that isn't set up yet. */
export function BringBack({ alone }: { alone?: boolean }) {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const { data: me } = useMe();
  const [pasting, setPasting] = useState(!!alone && Platform.OS !== 'web'); // the phone app has no file chooser
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [copy, setCopy] = useState<Copy | null>(null);
  const [busy, setBusy] = useState(false);

  const look = (text: string) => {
    const r = readCopy(text);
    if ('problem' in r) fx.error();
    else fx.tap();
    setCopy('copy' in r ? r.copy : null);
    setProblem('problem' in r ? r.problem : null);
  };
  const bring = async () => {
    if (busy || !copy) return;
    setBusy(true);
    try {
      const r = await bringBack(db, copy);
      fx.saved();
      toast(r.things ? `${things(r.things)} ${r.things === 1 ? 'is' : 'are'} back.` : r.changed ? 'Your list is caught up with that copy.' : 'Everything in that copy is already here.');
      setCopy(null);
      setPasted('');
      setPasting(false);
      if (!me) router.replace('/'); // Home asks who this phone belongs to
    } catch (e) {
      notSaved(e);
    }
    setBusy(false);
  };

  if (copy) {
    const n = thingsIn(copy);
    const day = new Date(copy.saved_at);
    return (
      <View style={{ gap: 10 }}>
        <T>
          {isNaN(+day) ? 'This copy has' : `This copy is from ${formatDate(today(day))}, with`} {things(n)}. They join what is here. Nothing is removed.
        </T>
        <Button label="Bring them back" sfx="none" disabled={busy} onPress={bring} />
        <Button small label="Cancel" variant="ghost" onPress={() => setCopy(null)} />
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      {pasting ? (
        <>
          <Field label="Paste the whole copy here" value={pasted} onChangeText={(t) => (setPasted(t), setProblem(null))} multiline numberOfLines={4} autoCapitalize="none" autoCorrect={false} style={{ maxHeight: 140, minHeight: 88, textAlignVertical: 'top' }} />
          <Button label="Look at this copy" sfx="none" disabled={!pasted.trim()} onPress={() => look(pasted)} />
        </>
      ) : (
        <Button
          small={!alone}
          label={alone ? 'Choose the copy' : 'Bring back a copy'}
          variant={alone ? 'primary' : 'ghost'}
          onPress={() => (setProblem(null), Platform.OS === 'web' ? pickFile(look) : setPasting(true))}
        />
      )}
      {problem ? (
        <T size={14} color={C.danger} weight="medium">
          {problem}
        </T>
      ) : null}
    </View>
  );
}

/** A copy of the list in the person's own hands: the browser or the phone can lose this one. */
export function BackupCard() {
  useTheme();
  const db = useSQLiteContext();
  const { on: shared } = useSync();
  const { data: last } = useDbQuery((d) => getSetting(d, 'lastCopy'), [], null as string | null);
  const { data: food } = useDbQuery(listActive, [], [] as StockView[]);
  const busy = useRef(false);

  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const text = await saveCopy(db);
      if (await (Platform.OS === 'web' ? keepFile(text) : sendText(text))) {
        await setSetting(db, 'lastCopy', new Date().toISOString());
        fx.saved();
        toast('Your copy is saved.');
      }
    } catch (e) {
      notSaved(e);
    }
    busy.current = false;
  };

  const day = last ? today(new Date(last)) : null;
  const age = day ? diffDays(day, today()) : Infinity;
  return (
    <Card style={{ gap: 10, backgroundColor: C.butter, borderColor: C.edgeButter }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <T weight="bold" size={18}>
            Keep a copy
          </T>
          <T>Everything in Purrventory, in one file. Handy for a new phone, or a bad day.</T>
        </View>
        <SvgXml xml={COPY_ART} width={96} height={72} />
      </View>
      {DEMO ? <T weight="medium">Saving a file works on the real site, not in this demo.</T> : null}
      <Button label="Save a copy" icon="archive" variant="soft" sfx="none" onPress={save} />
      <BringBack />
      <T size={13} color={C.inkSoft}>
        Last saved: {day ? formatDate(day) : 'never'}
      </T>
      {!shared && food.length >= 20 && age > 30 ? (
        <T size={13} color={C.inkSoft}>
          {day ? 'That is a while ago.' : 'This phone has the only one.'} A fresh copy takes a second.
        </T>
      ) : null}
    </Card>
  );
}
