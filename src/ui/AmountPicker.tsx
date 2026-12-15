import { useState } from 'react';
import { View } from 'react-native';
import { LEVELS, type Level } from '@/domain/categories';
import { formatSize, parseSize, sizeChipsFor, type SizeUnit } from '@/domain/amounts';
import { Chip, ChipRow, Field, T } from './components';
import { PawSlider } from './controls';
import { useTheme } from './settings';
import { C } from './theme';

const LEVEL_IDS = LEVELS.map((l) => l.id).reverse(); // slider left→right: almost gone … full

/** How full: paw slider plus an "N/A" chip for things you don't track. */
export function LevelPicker({ value, onChange }: { value: Level; onChange: (l: Level) => void }) {
  useTheme();
  const na = value === 'na';
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T weight="medium" size={14} color={C.inkSoft}>
          How full?
        </T>
        <Chip label="N/A" selected={na} color={C.lavender} onPress={() => onChange(na ? 'full' : 'na')} />
      </View>
      {na ? (
        <T size={13} color={C.inkSoft}>
          Not tracking this one. It won’t show up as running low.
        </T>
      ) : (
        <PawSlider stops={LEVEL_IDS} value={value} onChange={onChange} label={(v) => LEVELS.find((l) => l.id === v)?.label ?? v} color={C.ok} ends={['Almost gone', 'Full']} />
      )}
    </View>
  );
}

/** Pack size chips (250 g, 500 g, 1 kg…), N/A, and a box for anything else. */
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
        <Chip label="N/A" selected={qty == null && !open} color={C.lavender} onPress={() => (setOpen(false), onChange(null, null))} />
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
