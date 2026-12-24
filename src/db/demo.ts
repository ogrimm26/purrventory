import type { SQLiteDatabase } from 'expo-sqlite';
import { addDays, today, type IsoDate } from '@/domain/expiry';
import type { Level } from '@/domain/categories';
import { addStock, listLocations, type StockInput } from './repo';
import { addToList } from './shopping';

/**
 * Demo builds only (EXPO_PUBLIC_DEMO=1 at build time, e.g. the private preview pages): an empty Home offers
 * to fill the kitchen with sample food, so every cat mood, swipe-to-toss and "Throw out all"
 * can be tried at once. Real builds never show it.
 */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

type Sample = {
  name: string;
  category: string;
  place: string; // a location path, "Fridge › Door"
  kind?: 'bought' | 'prepped';
  /** printed best-before, days from today */
  expires?: number;
  /** that date is only our guess */
  guess?: boolean;
  /** opened (or made) this many days ago, with this many days of life once open */
  opened?: number;
  openLife?: number;
  level?: Level;
  pct?: number;
};

// Every freshness state: two gone off, one due today, one past our guess ("check it"), a few soon, the rest fresh; two
// running low. Paneer and coriander due soon make an idea to cook.
const SAMPLES: Sample[] = [
  { name: 'Leftover dal', category: 'prep', place: 'Fridge › Top shelf', kind: 'prepped', opened: 4, openLife: 3 },
  { name: 'Curd', category: 'dairy', place: 'Fridge › Middle shelf', expires: -2, opened: 3, openLife: 3, level: 'half', pct: 50 },
  { name: 'Paneer', category: 'dairy', place: 'Fridge › Middle shelf', expires: 0 },
  { name: 'Milk', category: 'dairy', place: 'Fridge › Door', expires: 4, opened: 2, openLife: 3, level: 'half', pct: 60 },
  { name: 'Coriander', category: 'produce', place: 'Fridge › Veg drawer', expires: 2 },
  { name: 'Fresh cream', category: 'dairy', place: 'Fridge › Middle shelf', expires: -1, guess: true },
  { name: 'Bananas', category: 'produce', place: 'Counter › Fruit basket', expires: 3 },
  { name: 'Bread', category: 'bakery', place: 'Counter › Counter rack', expires: 5, opened: 1, openLife: 4 },
  { name: 'Carrots', category: 'produce', place: 'Fridge › Veg drawer', expires: 6, guess: true },
  { name: 'Tomato ketchup', category: 'sauces', place: 'Fridge › Door', expires: 120, opened: 10, openLife: 30, level: 'low', pct: 25 },
  { name: 'Basmati rice', category: 'grains', place: 'Kitchen shelves › Dal & grains', expires: 240, level: 'low', pct: 20 },
  { name: 'Toor dal', category: 'grains', place: 'Kitchen shelves › Dal & grains', expires: 150 },
  { name: 'Jeera', category: 'spices', place: 'Kitchen shelves › Spice rack', expires: 300 },
  { name: 'Frozen peas', category: 'frozen', place: 'Freezer', expires: 90 },
];

export async function addSampleFood(db: SQLiteDatabase, memberId: string | null): Promise<number> {
  const t = today();
  const locs = await listLocations(db);
  const at = (path: string) => locs.find((l) => l.path === path)?.id ?? locs.find((l) => l.path === path.split(' › ')[0])?.id ?? null;
  for (const s of SAMPLES) {
    const opened: IsoDate | null = s.opened != null ? addDays(t, -s.opened) : null;
    const x: StockInput = {
      name: s.name,
      category: s.category,
      kind: s.kind ?? 'bought',
      level: s.level ?? 'full',
      pct: s.pct ?? (s.level === 'na' ? null : 100),
      count: null,
      size_qty: null,
      size_unit: null,
      bought_on: opened ?? addDays(t, -1),
      expires_on: s.expires != null ? addDays(t, s.expires) : null,
      expires_guess: s.guess ? 1 : 0,
      opened_on: s.kind === 'prepped' ? null : opened, // prepped food counts from the day it was made (bought_on)
      open_life_days: s.openLife ?? null,
      location_id: at(s.place),
      note: null,
      added_by: memberId,
    };
    await addStock(db, x, memberId);
  }
  await addToList(db, [{ name: 'Eggs' }, { name: 'Onions' }], memberId);
  return SAMPLES.length;
}
