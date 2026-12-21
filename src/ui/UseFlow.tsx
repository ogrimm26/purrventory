import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { act, type Location, type StockView } from '@/db/repo';
import { amountLabel, levelFromPct, STORAGE_INFO, type Storage } from '@/domain/categories';
import { Button, Chip, ChipRow, Icon, shieldTaps, T } from './components';
import { fx } from './feedback';
import { toast } from './overlay';
import { sheetOpen } from './companions';
import { useTheme } from './settings';
import { C, R } from './theme';

/** What's left after using some: one tap each. */
const LEFT: [string, number][] = [
  ['¾ left', 75],
  ['½ left', 50],
  ['¼ left', 25],
  ['Nearly out', 10],
];

/**
 * "I used some" opens a small sheet at the bottom of the screen (always in
 * view): tap how much is left and it's saved, back in the same spot. "Moved
 * it?" asks for the new spot first. Every use still records where the item
 * lives. A double tap can't log it twice.
 */
export function UseFlow({ item, locs, who, quiet }: { item: StockView; locs: Location[]; who: string | null; /** a secondary button (when something else leads) */ quiet?: boolean }) {
  useTheme();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [pct, setPct] = useState<number | null>(null);
  const busy = useRef(false);
  const open = step !== 0;
  useEffect(() => {
    if (!open) return;
    sheetOpen(true);
    return () => sheetOpen(false);
  }, [open]);
  const tracked = item.level !== 'na';

  const current = locs.find((l) => l.id === item.location_id);
  /** Saves the use; with no new spot it goes back where it was (the usual case). */
  const commit = async (p: number | null, locationId: string | null) => {
    const to = locationId ?? item.location_id;
    if (!to) {
      setPct(p);
      return setStep(2); // nowhere recorded yet: ask
    }
    if (busy.current) return;
    busy.current = true;
    try {
      const level = p == null ? item.level : levelFromPct(p);
      // only moved (no amount picked): log a move, not a use
      if (p == null && tracked && locationId) await act(db, item.id, { type: 'moved', locationId: to }, who);
      else await act(db, item.id, { type: 'used', level, pct: p ?? item.pct, locationId: to }, who);
      const where = locs.find((x) => x.id === to)?.path ?? 'its spot';
      fx.saved();
      const moved = locationId && locationId !== item.location_id;
      shieldTaps(800); // the sheet closes: the second tap of a double tap must not land on the page behind
      toast(`Noted${p != null ? `: ${amountLabel(level, p).toLowerCase()}` : ''}, ${moved ? 'now in' : 'back in'} ${where}.`, { mood: 'happy' });
      setStep(0);
    } finally {
      busy.current = false;
    }
  };

  const sheet = (body: React.ReactNode) => (
    <Modal transparent visible animationType="slide" onRequestClose={() => setStep(0)}>
      <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' }} onPress={() => setStep(0)} />
      <View
        style={{
          backgroundColor: C.bg,
          borderTopLeftRadius: R.lg,
          borderTopRightRadius: R.lg,
          borderWidth: 2,
          borderColor: C.ink,
          padding: 16,
          paddingBottom: 16 + insets.bottom,
          gap: 12,
        }}
      >
        {body}
      </View>
    </Modal>
  );

  return (
    <>
      <Button
        label="I used some"
        icon="used"
        variant={quiet ? 'soft' : undefined}
        sfx="open"
        onPress={() => {
          setPct(null);
          setStep(1);
        }}
      />
      {step === 1
        ? sheet(
            <>
              <T weight="bold" size={18}>
                {tracked ? `How much is left? (${item.name})` : `Used some ${item.name}`}
              </T>
              <T size={13} color={C.inkSoft}>
                {tracked ? 'Tap one and you’re done' : 'Put it back and you’re done'}
                {current ? `: it goes back in ${current.path}.` : '.'}
              </T>
              {tracked ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {LEFT.map(([label, p]) => (
                    <Button key={label} small label={label} sfx="none" color={C.mint} textColor={C.ink} onPress={() => commit(p, null)} style={{ flexGrow: 1 }} />
                  ))}
                </View>
              ) : (
                <Button label={current ? `Back in ${current.path}` : 'Put it back'} icon="pin" sfx="none" onPress={() => commit(null, null)} />
              )}
              <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
                <Button small label="Moved it?" icon="move" variant="ghost" sfx="select" onPress={() => setStep(2)} />
                <Button small label="Cancel" variant="ghost" onPress={() => setStep(0)} />
              </View>
            </>,
          )
        : null}
      {step === 2
        ? sheet(
            <>
              <T weight="bold" size={18}>
                Where is it now?
              </T>
              {tracked ? (
                <ChipRow>
                  {LEFT.map(([label, p]) => (
                    <Chip key={label} label={label} selected={pct === p} onPress={() => setPct(pct === p ? null : p)} />
                  ))}
                </ChipRow>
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
                        <Chip key={l.id} label={l.parent_id ? l.path.split(' › ').slice(1).join(' › ') : l.name} onPress={() => commit(pct, l.id)} />
                      ))}
                    </ChipRow>
                  </View>
                );
              })}
              <View style={{ flexDirection: 'row' }}>
                <Button small label="Back" variant="ghost" onPress={() => setStep(1)} />
              </View>
            </>,
          )
        : null}
    </>
  );
}
