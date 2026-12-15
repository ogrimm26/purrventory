/**
 * Pack sizes ("500 g", "1 L"). Stored in base units: grams or millilitres.
 */
export type SizeUnit = 'g' | 'ml';

export interface Size {
  qty: number;
  unit: SizeUnit;
}

export const WEIGHT_CHIPS: Size[] = [100, 250, 500, 1000, 2000, 5000].map((qty) => ({ qty, unit: 'g' as const }));
export const VOLUME_CHIPS: Size[] = [200, 500, 1000, 2000].map((qty) => ({ qty, unit: 'ml' as const }));

/** Categories where litres make more sense than kilos. */
const LIQUID = new Set(['dairy', 'drinks', 'sauces']);
export const sizeChipsFor = (category: string): Size[] => (LIQUID.has(category) ? [...VOLUME_CHIPS, ...WEIGHT_CHIPS.slice(0, 4)] : WEIGHT_CHIPS);

const trim = (x: number) => String(Math.round(x * 100) / 100);

/** 250 g, 1 kg, 1.5 kg, 500 ml, 2 L. Null → ''. */
export function formatSize(qty: number | null | undefined, unit: SizeUnit | null | undefined): string {
  if (qty == null || !unit || !(qty > 0)) return '';
  if (unit === 'g') return qty >= 1000 ? `${trim(qty / 1000)} kg` : `${trim(qty)} g`;
  return qty >= 1000 ? `${trim(qty / 1000)} L` : `${trim(qty)} ml`;
}

/** Parse "750g", "1.5 kg", "2l", "500 ML". Null if it doesn't look like a size. */
export function parseSize(text: string): Size | null {
  const m = text.trim().toLowerCase().replace(',', '.').match(/^(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?|kg|kgs|kilos?|ml|l|ltr|litres?|liters?)$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!(n > 0)) return null;
  const u = m[2];
  if (u.startsWith('k')) return { qty: n * 1000, unit: 'g' };
  if (u.startsWith('g')) return { qty: n, unit: 'g' };
  if (u === 'ml') return { qty: n, unit: 'ml' };
  return { qty: n * 1000, unit: 'ml' };
}
