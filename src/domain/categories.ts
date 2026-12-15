/**
 * Food categories with default storage and default "use within N days once
 * opened" (for prepped food: days after it was made).
 *
 * The open-life defaults are rough household rules of thumb for refrigerated
 * storage (e.g. opened milk 2–3 days, cooked leftovers ~3 days), not food-safety
 * advice — always check the pack, and every value is editable per item.
 */

export type Storage = 'fridge' | 'freezer' | 'shelf' | 'counter';

export interface Category {
  id: string;
  label: string;
  emoji: string;
  storage: Storage;
  openLifeDays: number | null;
}

export const CATEGORIES: Category[] = [
  { id: 'dairy', label: 'Dairy', emoji: '🥛', storage: 'fridge', openLifeDays: 3 },
  { id: 'produce', label: 'Fruit & veg', emoji: '🥬', storage: 'fridge', openLifeDays: null },
  { id: 'grains', label: 'Grains & dals', emoji: '🌾', storage: 'shelf', openLifeDays: 180 },
  { id: 'spices', label: 'Spices & masalas', emoji: '🌶️', storage: 'shelf', openLifeDays: 180 },
  { id: 'sauces', label: 'Sauces & pickles', emoji: '🫙', storage: 'fridge', openLifeDays: 30 },
  { id: 'snacks', label: 'Snacks', emoji: '🍪', storage: 'shelf', openLifeDays: 14 },
  { id: 'bakery', label: 'Bread & bakery', emoji: '🍞', storage: 'counter', openLifeDays: 4 },
  { id: 'meat', label: 'Meat, fish & eggs', emoji: '🥚', storage: 'fridge', openLifeDays: 2 },
  { id: 'frozen', label: 'Frozen', emoji: '🧊', storage: 'freezer', openLifeDays: 30 },
  { id: 'drinks', label: 'Drinks', emoji: '🧃', storage: 'shelf', openLifeDays: 5 },
  { id: 'prep', label: 'Leftovers & prep', emoji: '🍲', storage: 'fridge', openLifeDays: 3 },
  { id: 'other', label: 'Other', emoji: '🐾', storage: 'shelf', openLifeDays: null },
];

export const categoryById = (id: string | null | undefined): Category =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

export const STORAGE_INFO: Record<Storage, { label: string; nickname: string; emoji: string }> = {
  fridge: { label: 'Fridge', nickname: 'The Cold Cave', emoji: '🧊' },
  freezer: { label: 'Freezer', nickname: 'The Igloo', emoji: '❄️' },
  shelf: { label: 'Shelf', nickname: 'The High Shelf', emoji: '📦' },
  counter: { label: 'Counter', nickname: 'Countertop Kingdom', emoji: '🍽️' },
};

/** How full the pack is. 'na' = not tracked (loose veg, staples you just keep topped up). */
export type Level = 'full' | 'half' | 'low' | 'out' | 'na';
/** The levels on the slider ('na' is a separate chip). */
export const LEVELS: { id: Exclude<Level, 'na'>; label: string; emoji: string }[] = [
  { id: 'full', label: 'Full', emoji: '🟢' },
  { id: 'half', label: 'Half', emoji: '🟡' },
  { id: 'low', label: 'Low', emoji: '🟠' },
  { id: 'out', label: 'Almost gone', emoji: '🔴' },
];

export const levelLabel = (l: Level): string => (l === 'na' ? 'Not tracked' : (LEVELS.find((x) => x.id === l)?.label ?? l));
/** Fraction full, for bars; null when not tracked. */
export const levelFill = (l: Level): number | null => ({ full: 1, half: 0.5, low: 0.22, out: 0.06, na: null })[l];
/** Counts towards "running low". */
export const isLow = (l: Level) => l === 'low' || l === 'out';
