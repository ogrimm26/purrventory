import { useState } from 'react';
import { View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { act, type Location, type StockView } from '@/db/repo';
import { LEVELS, STORAGE_INFO, type Level, type Storage } from '@/domain/categories';
import { Button, Card, Chip, ChipRow, T } from './components';
import { C } from './theme';

/**
 * "I used some" → (1) how much is left → (2) where did you put it back?
 * Nothing is saved until step 2, so every use also records where the item now lives.
 */
export function UseFlow({ item, locs, who, onDone }: { item: StockView; locs: Location[]; who: string | null; onDone: (msg: string) => void }) {
  const db = useSQLiteContext();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [level, setLevel] = useState<Level>(item.level);

  if (step === 0) {
    return <Button label="🐾 I used some" onPress={() => setStep(1)} />;
  }

  if (step === 1) {
    return (
      <Card style={{ gap: 10, borderColor: C.ink, backgroundColor: C.mint }}>
        <T weight="bold" size={17}>
          How much is left now?
        </T>
        <ChipRow>
          {LEVELS.map((l) => (
            <Chip
              key={l.id}
              label={`${l.emoji} ${l.label}`}
              selected={level === l.id}
              color="#fff"
              onPress={() => {
                setLevel(l.id);
                setStep(2);
              }}
            />
          ))}
        </ChipRow>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            small
            label="All gone 🎉"
            color={C.butter}
            textColor={C.ink}
            onPress={async () => {
              await act(db, item.id, { type: 'finished' }, who);
              onDone('Finished! Time for the shopping list.');
            }}
          />
          <Button small label="Cancel" color="#fff" textColor={C.ink} onPress={() => setStep(0)} />
        </View>
      </Card>
    );
  }

  // Step 2: where did it go back?
  const current = locs.find((l) => l.id === item.location_id);
  const byStorage = (s: Storage) => locs.filter((l) => l.storage === s && l.id !== item.location_id);
  const commit = async (locationId: string) => {
    await act(db, item.id, { type: 'used', level, locationId }, who);
    const where = locs.find((l) => l.id === locationId)?.path ?? 'its spot';
    onDone(`Noted! Back in ${where}. 🐾`);
    setStep(0);
  };

  return (
    <Card style={{ gap: 10, borderColor: C.ink, backgroundColor: C.lavender }}>
      <T weight="bold" size={17}>
        Where did you put it back?
      </T>
      {current ? (
        <Button label={`✅ Same spot · ${current.path}`} color="#fff" textColor={C.ink} onPress={() => commit(current.id)} />
      ) : null}
      {(Object.keys(STORAGE_INFO) as Storage[]).map((s) => {
        const options = byStorage(s);
        if (options.length === 0) return null;
        return (
          <View key={s} style={{ gap: 6 }}>
            <T size={13} color={C.inkSoft}>
              {STORAGE_INFO[s].emoji} {STORAGE_INFO[s].label}
            </T>
            <ChipRow>
              {options.map((l) => (
                <Chip key={l.id} label={l.parent_id ? l.path.split(' › ').slice(1).join(' › ') : l.name} color="#fff" onPress={() => commit(l.id)} />
              ))}
            </ChipRow>
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small label="← Back" color="#fff" textColor={C.ink} onPress={() => setStep(1)} />
      </View>
    </Card>
  );
}
