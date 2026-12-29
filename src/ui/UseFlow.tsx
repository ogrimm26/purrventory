import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { act, type Location, type StockView } from '@/db/repo';
import { STORAGE_INFO, type Storage } from '@/domain/categories';
import { Button, Chip, ChipRow, Icon, LEFT, LeftButtons, shieldTaps, T } from './components';
import { fx } from './feedback';
import { Stepper } from './controls';
import { D } from './motion';
import { notSaved, toast, usedSome, usedText } from './overlay';
import { Sheet, Swap } from './Sheet';
import { useTheme } from './settings';
import { C } from './theme';

/**
 * "I used some" opens a small sheet at the bottom of the screen (always in
 * view): tap how much is left and it's saved, back in the same spot. "Moved
 * it?" asks for the new spot first. Every use still records where the item
 * lives. A double tap can't log it twice.
 */
export function UseFlow({ item, locs, who, quiet, moving }: {
  item: StockView;
  locs: Location[];
  who: string | null;
  /** a secondary button (when something else leads) */
  quiet?: boolean;
  /** open at "Where is it now?" as soon as the page is in (chosen from the long-press sheet) */
  moving?: boolean;
}) {
  useTheme();
  const db = useSQLiteContext();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(moving ? 2 : 1);
  const [pct, setPct] = useState<number | null>(null);
  const counted = item.count != null;
  const [count, setCount] = useState(item.count ?? 1);
  const busy = useRef(false);
  const tracked = item.level !== 'na' && !counted;
  useEffect(() => {
    if (!moving) return;
    const t = setTimeout(() => {
      setOpen(true);
      router.setParams({ use: undefined }); // once: not again after Undo, a reload or Back
    }, D.screen + 60);
    return () => clearTimeout(t);
  }, [moving, router]);

  const current = locs.find((l) => l.id === item.location_id);
  /** Saves the use; with no new spot it goes back where it was (the usual case). */
  const commit = async (p: number | null, locationId: string | null, left: number | null = null) => {
    const to = locationId ?? item.location_id;
    if (!to) {
      setPct(p);
      return setStep(2); // nowhere recorded yet: ask
    }
    if (busy.current) return;
    busy.current = true;
    fx.using();
    shieldTaps(400); // the sheet closes: the second tap of a double tap must not land on the page behind
    setOpen(false); // while it saves, not after
    try {
      const use = usedSome(item, { pct: p, count: left }, to);
      // only moved (no amount picked): log a move, not a use
      if (p == null && left == null && locationId && (tracked || counted)) await act(db, item.id, { type: 'moved', locationId: to }, who);
      else await act(db, item.id, use, who);
      const where = locs.find((x) => x.id === to)?.path ?? 'its spot';
      fx.saved();
      toast(usedText(use, `${locationId && locationId !== item.location_id ? 'now in' : 'back in'} ${where}`), { mood: 'happy' });
    } catch (e) {
      notSaved(e);
    } finally {
      busy.current = false;
    }
  };

  return (
    <>
      <Button
        label="I used some"
        icon="used"
        variant={quiet ? 'soft' : undefined}
        sfx="open"
        onPress={() => {
          setPct(null);
          setCount(Math.max(1, (item.count ?? 1) - 1));
          setStep(1);
          setOpen(true);
        }}
      />
      <Sheet open={open} onClose={() => setOpen(false)}>
        <Swap id={step}>
          {step === 1 ? (
            <>
              <T weight="bold" size={18}>
                {counted ? `How many are left? (${item.name})` : tracked ? `How much is left? (${item.name})` : `Used some ${item.name}`}
              </T>
              <T size={13} color={C.inkSoft}>
                {counted ? 'Set the number and save' : tracked ? 'Tap one and you’re done' : 'Put it back and you’re done'}
                {current ? `: it goes back in ${current.path}.` : '.'}
                {counted ? ' None left? Close this and tap Finished it.' : ''}
              </T>
              {counted ? (
                <>
                  <Stepper label="Left now" value={count} min={1} max={99} onChange={(n) => setCount(n ?? 1)} />
                  <Button label="Save" icon="done" sfx="none" onPress={() => commit(null, null, count)} />
                </>
              ) : tracked ? (
                <LeftButtons onPick={(p) => commit(p, null)} />
              ) : (
                <Button label={current ? `Back in ${current.path}` : 'Put it back'} icon="pin" sfx="none" onPress={() => commit(null, null)} />
              )}
              <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
                <Button small label="Moved it?" icon="move" variant="ghost" sfx="select" onPress={() => setStep(2)} />
                <Button small label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
              </View>
            </>
          ) : (
            <>
              <T weight="bold" size={18}>
                Where is it now?
              </T>
              {tracked ? (
                <T size={13} color={C.inkSoft}>
                  How much is left? (optional)
                </T>
              ) : null}
              {tracked ? (
                <ChipRow>
                  {LEFT.map((l) => (
                    <Chip key={l.pct} label={l.label} selected={pct === l.pct} onPress={() => setPct(pct === l.pct ? null : l.pct)} />
                  ))}
                </ChipRow>
              ) : counted ? (
                <Stepper label="Left now" value={count} min={1} max={99} onChange={(n) => setCount(n ?? 1)} />
              ) : null}
              {(Object.keys(STORAGE_INFO) as Storage[]).map((s) => {
                const options = locs.filter((l) => l.storage === s && l.id !== item.location_id);
                if (options.length === 0) return null;
                return (
                  <View key={s} style={{ gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Icon name={s} size={20} />
                      <T size={13} color={C.inkSoft}>
                        {STORAGE_INFO[s].label}
                      </T>
                    </View>
                    <ChipRow>
                      {options.map((l) => (
                        <Chip key={l.id} label={l.parent_id ? l.path.split(' › ').slice(1).join(' › ') : l.name} sfx="none" onPress={() => commit(pct, l.id, counted && count !== item.count ? count : null)} />
                      ))}
                    </ChipRow>
                  </View>
                );
              })}
              <View style={{ flexDirection: 'row' }}>
                <Button small label="Back" variant="ghost" onPress={() => setStep(1)} />
              </View>
            </>
          )}
        </Swap>
      </Sheet>
    </>
  );
}
