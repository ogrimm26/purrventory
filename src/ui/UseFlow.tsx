import { useState } from 'react';
import { View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { act, type Location, type StockView } from '@/db/repo';
import { pctFromLevel, STORAGE_INFO, type Level, type Storage } from '@/domain/categories';
import { AmountPicker } from './AmountPicker';
import { Appear, Button, Card, Chip, ChipRow, Icon, T } from './components';
import { fx } from './feedback';
import { celebrate, toast } from './overlay';
import { useTheme } from './settings';
import { C } from './theme';


/**
 * "I used some" → (1) how much is left → (2) where did you put it back?
 * Nothing is saved until step 2, so every use also records where the item now lives.
 */
export function UseFlow({ item, locs, who }: { item: StockView; locs: Location[]; who: string | null }) {
  useTheme();
  const db = useSQLiteContext();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [level, setLevel] = useState<Level>(item.level);
  const [pct, setPct] = useState<number | null>(item.pct ?? pctFromLevel(item.level));

  if (step === 0) {
    return (
      <Button
        label="I used some"
        icon="paw"
        sfx="open"
        onPress={() => {
          setLevel(item.level);
          setPct(item.pct ?? pctFromLevel(item.level));
          setStep(1);
        }}
      />
    );
  }

  if (step === 1) {
    return (
      <Appear>
        <Card style={{ gap: 12, borderColor: C.ink, backgroundColor: C.mint }}>
          <T weight="bold" size={17}>
            How much is left now?
          </T>
          <AmountPicker
            level={level}
            pct={pct}
            onChange={(l, p) => {
              setLevel(l);
              setPct(p);
            }}
          />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button small label="Next: where did it go?" icon="pin" sfx="select" onPress={() => setStep(2)} />
            <Button
              small
              label="All gone"
              icon="sparkle"
              color={C.butter}
              textColor={C.ink}
              sfx="none"
              onPress={async () => {
                await act(db, item.id, { type: 'finished' }, who);
                fx.finished();
                celebrate();
                toast('All gone! Time for the shopping list.');
                setStep(0);
              }}
            />
            <Button small label="Cancel" variant="ghost" onPress={() => setStep(0)} />
          </View>
        </Card>
      </Appear>
    );
  }

  const current = locs.find((l) => l.id === item.location_id);
  const commit = async (locationId: string) => {
    await act(db, item.id, { type: 'used', level, pct, locationId }, who);
    const where = locs.find((l) => l.id === locationId)?.path ?? 'its spot';
    fx.saved();
    toast(`Noted! Back in ${where}.`, { mood: 'happy' });
    setStep(0);
  };

  return (
    <Appear>
      <Card style={{ gap: 10, borderColor: C.ink, backgroundColor: C.lavender }}>
        <T weight="bold" size={17}>
          Where did you put it back?
        </T>
        {current ? <Button label={`Same spot · ${current.path}`} icon="pin" variant="ghost" sfx="select" onPress={() => commit(current.id)} /> : null}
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
                  <Chip key={l.id} label={l.parent_id ? l.path.split(' › ').slice(1).join(' › ') : l.name} onPress={() => commit(l.id)} />
                ))}
              </ChipRow>
            </View>
          );
        })}
        <View style={{ flexDirection: 'row' }}>
          <Button small label="Back" variant="ghost" onPress={() => setStep(1)} />
        </View>
      </Card>
    </Appear>
  );
}
