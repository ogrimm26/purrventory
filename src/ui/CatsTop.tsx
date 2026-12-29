import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from './components';
import { useHouseholdCoats } from './companions';
import { Top } from './PageTop';
import { Mascot, type Cue } from './SpriteCat';
import type { Tint } from './tints';
import { useMe } from './useMe';

/** Cats on the crest of the hill, side by side and hard to tell from real ones: they sit on the ground, not over it. */
export function OnTheHill({ coats, height, moods = ['happy', 'neutral'], cues = [] }: { coats: string[]; height: number; moods?: ('happy' | 'neutral')[]; cues?: (Cue | undefined)[] }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: height * 0.12, minHeight: height, marginTop: 4, marginBottom: -26 }}>
      {coats.map((coat, i) => (
        <Mascot key={i} coat={coat} mood={moods[i]} height={height} noPet cue={cues[i]} />
      ))}
    </View>
  );
}

/** The top of a page that asks or tells something: the words in the sky, the household's cats on the hill under them. `clear`: there is no header above it. */
export function CatsTop({ tint, title, text, clear, cats, height = 96, pair, children }: { tint: Tint; title?: string; text?: string; clear?: boolean; cats?: ReactNode; height?: number; pair?: boolean; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { loading } = useMe();
  const mine = useHouseholdCoats();
  const coats = mine.length ? mine.slice(0, 2).map((c) => c ?? 'grey') : ['ginger', 'calico']; // nobody lives here yet: the two of the Welcome page
  return (
    <Top tint={tint} pair={pair} beams={0.5} style={{ gap: 6, paddingTop: clear ? insets.top + 28 : 0 }}>
      {title ? (
        <T weight="bold" size={26} style={{ textAlign: 'center' }}>
          {title}
        </T>
      ) : null}
      {text ? <T style={{ textAlign: 'center' }}>{text}</T> : null}
      {children}
      {cats ?? (loading ? <View style={{ height: height - 22 }} /> : <OnTheHill coats={coats} height={height} />)}
    </Top>
  );
}
