import { useState } from 'react';
import { View } from 'react-native';
import { levelFromPct, pctFromLevel, type Level } from '@/domain/categories';
import { formatSize, parseSize, sizeChipsFor, type SizeUnit } from '@/domain/amounts';
import { Chip, ChipRow, Field, T } from './components';
import { PawSlider } from './controls';
import { useTheme } from './settings';
import { C } from './theme';

const PCTS = Array.from({ length: 20 }, (_, i) => (i + 1) * 5); // 5 … 100
const QUICK: [string, number][] = [
  ['Full', 100],
  ['¾', 75],
  ['½', 50],
  ['¼', 25],
  ['Nearly out', 10],
];
const MARKS = QUICK.map(([, p]) => p);

/**
 * How much is left, roughly: a paw slider in 5 % steps with quick picks
 * (full, ¾, ½, ¼, nearly out), plus "Don’t track" for things you don't track.
 * Reports the percentage and the coarse level it falls in.
 */
export function AmountPicker({
  level,
  pct,
  onChange,
  onQuick,
  label = 'How much is left?',
}: {
  level: Level;
  pct: number | null;
  onChange: (level: Level, pct: number | null) => void;
  /** a quick pick was tapped (e.g. to save at once) */
  onQuick?: (level: Level, pct: number) => void;
  /** heading beside "Don’t track"; null hides it (when the card already asks) */
  label?: string | null;
}) {
  useTheme();
  const na = level === 'na';
  const value = pct ?? pctFromLevel(level) ?? 100;
  const set = (p: number) => onChange(levelFromPct(p), p);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T weight="medium" size={14} color={C.inkSoft}>
          {label ?? ''}
        </T>
        <Chip label="Don’t track" selected={na} color={C.lavender} onPress={() => (na ? set(100) : onChange('na', null))} />
      </View>
      {na ? (
        <T size={13} color={C.inkSoft}>
          Not tracking this one. It won’t show up as running low.
        </T>
      ) : (
        <>
          <PawSlider name="How much is left" stops={PCTS} value={value} onChange={set} label={(v) => (v >= 100 ? 'Full' : `about ${v}%`)} juice marks={MARKS} ends={['Nearly out', 'Full']} />
          <ChipRow>
            {QUICK.map(([name, p]) => (
              <Chip
                key={name}
                label={name}
                selected={value === p}
                onPress={() => {
                  set(p);
                  onQuick?.(levelFromPct(p), p);
                }}
              />
            ))}
          </ChipRow>
        </>
      )}
    </View>
  );
}

/** Pack size chips (250 g, 500 g, 1 kg…), Skip, and a box for anything else. */
export function SizePicker({ category, qty, unit, onChange }: { category: string; qty: number | null; unit: SizeUnit | null; onChange: (qty: number | null, unit: SizeUnit | null) => void }) {
  useTheme();
  const chips = sizeChipsFor(category);
  const onChip = chips.some((c) => c.qty === qty && c.unit === unit);
  const [custom, setCustom] = useState(qty != null && !onChip ? formatSize(qty, unit) : '');
  const [open, setOpen] = useState(qty != null && !onChip);
  const parsed = custom.trim() ? parseSize(custom) : null;
  return (
    <View style={{ gap: 8 }}>
      <T weight="medium" size={14} color={C.inkSoft}>
        Pack size
      </T>
      <ChipRow scroll>
        <Chip label="Skip" selected={qty == null && !open} color={C.lavender} onPress={() => (setOpen(false), onChange(null, null))} />
        {chips.map((c) => (
          <Chip key={`${c.qty}${c.unit}`} label={formatSize(c.qty, c.unit)} selected={qty === c.qty && unit === c.unit} onPress={() => (setOpen(false), onChange(c.qty, c.unit))} />
        ))}
        <Chip label="Other…" selected={open} onPress={() => setOpen(true)} />
      </ChipRow>
      {open ? (
        <Field
          label=""
          accessibilityLabel="Pack size"
          placeholder="e.g. 750 g, 1.5 kg, 2 L"
          value={custom}
          onChangeText={(text) => {
            setCustom(text);
            const s = parseSize(text);
            onChange(s?.qty ?? null, s?.unit ?? null);
          }}
          hint={custom.trim() ? (parsed ? formatSize(parsed.qty, parsed.unit) : 'Try 750 g, 1.5 kg or 2 L') : 'Grams, kilos, ml or litres'}
        />
      ) : null}
    </View>
  );
}
