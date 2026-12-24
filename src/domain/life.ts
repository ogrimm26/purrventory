import { foodId, foodParts, matchCategory, sameFood } from './foodMatch.ts';
import { categoryById } from './categories.ts';
import { PRESETS } from './presets.ts';

/**
 * How long food usually lasts, unopened, from the day it was bought: rough household numbers for an Indian kitchen that
 * fill in a date nobody has read off a pack. They are guesses, shown as "check it", not food-safety advice.
 */
const DAYS: [days: number | null, foods: string[]][] = [
  // vegetables
  [4, ['spinach', 'coriander', 'fenugreek', 'mint', 'dill', 'amaranth', 'lettuce', 'greens', 'sarson', 'saag', 'basil', 'tulsi', 'spring onion', 'mushroom']],
  [7, ['okra', 'cauliflower', 'broccoli', 'cabbage', 'peas', 'carrot', 'radish', 'beetroot', 'brinjal', 'cucumber', 'zucchini', 'lauki', 'karela', 'turai', 'tendli', 'tinda', 'gourd', 'pumpkin', 'drumstick', 'french beans', 'gavar', 'corn', 'baby corn', 'capsicum', 'chilli', 'green chilli', 'raw banana', 'raw mango', 'raw papaya', 'curry leaves']],
  [3, ['sprouts', 'dosa batter', 'batter']],
  [30, ['onion', 'garlic', 'shallot']],
  [21, ['potato']],
  [14, ['ginger', 'sweet potato', 'arbi']],
  // fruit
  [4, ['banana', 'papaya', 'guava', 'strawberry', 'berries', 'blueberries', 'jamun', 'custard apple', 'chikoo', 'avocado', 'jackfruit']],
  [5, ['mango', 'grapes', 'watermelon', 'muskmelon', 'melon', 'pineapple', 'peach', 'plum', 'apricot', 'cherry']],
  [14, ['apple', 'orange', 'mosambi', 'lemon', 'kinnow', 'mandarin', 'tangerine', 'pomegranate', 'coconut']],
  [null, ['dates', 'fig', 'raisins', 'dry coconut', 'coconut water', 'coconut milk']],
  // dairy
  [3, ['milk', 'buttermilk', 'lassi']],
  [5, ['curd', 'cream', 'sour cream']],
  [4, ['paneer', 'tofu', 'khoya']],
  [90, ['butter', 'margarine']],
  [30, ['cheese', 'cheddar', 'mozzarella', 'cream cheese']],
  [null, ['ghee', 'milk powder', 'condensed milk']],
  // bread, meat & eggs
  [2, ['roti']],
  [14, ['egg']],
  [7, ['bacon', 'ham', 'salami']],
  [null, ['tuna']], // it comes in tins
];
const LIFE = new Map(DAYS.flatMap(([days, foods]) => foods.map((f) => [foodId(f), days] as const)));

/** For fresh food we don't know by name. Anything else keeps for months: no date. */
const CATEGORY_LIFE: Record<string, number> = { dairy: 5, produce: 6, bakery: 4, meat: 2, frozen: 90 };
/** In a name, these mean it keeps: ginger powder, dried figs, tinned corn, tetra pack milk. */
const KEEPS = new Set(['powder', 'powdered', 'dried', 'dry', 'tinned', 'canned', 'tin', 'can', 'evaporated', 'smoked', 'seeds', 'masala', 'mix', 'tetra pack', 'cat', 'dog'].map(foodId));

/**
 * Days from buying until it probably goes off, unopened; null for food that needs no date (staples, spices, tins,
 * pickles) and for leftovers, which count from the day they were made.
 */
export function guessLife(name: string, category: string): number | null {
  const named = matchCategory(name);
  if (category === 'frozen' || named === 'frozen' || /\bfrozen\b/i.test(name)) return CATEGORY_LIFE.frozen;
  const parts = foodParts(name);
  const food = parts[parts.length - 1];
  if (parts.some((p) => KEEPS.has(p)) || /\b(uht|tetra)\b/i.test(name)) return null;
  if (category === 'prep' && !['dosa batter', 'batter', 'sprouts'].some((x) => foodId(x) === food)) return null;
  const preset = PRESETS.find((p) => p.kind === 'bought' && sameFood(p.name, name));
  if (preset) return preset.category === 'grains' ? null : preset.expiresIn;
  // oat milk, peanut butter: named after the fresh one, but they come in a carton or a jar
  if (parts.length > 1 && (food === foodId('milk') || food === foodId('butter'))) return null;
  const days = LIFE.get(food);
  if (days !== undefined) return days;
  return CATEGORY_LIFE[named && named !== 'prep' ? named : category] ?? null;
}

/** Once opened: food whose category says too little (eggs aren't fish, butter isn't milk). Null: opening it changes nothing. */
const OPEN_DAYS = new Map(
  ([
    [null, ['egg', 'ghee', 'milk powder', 'tea', 'green tea', 'coffee', 'honey', 'dates', 'fig', 'raisins', 'dry coconut', 'water']],
    [30, ['butter', 'margarine', 'peanut butter']],
    [14, ['cheese', 'cheddar', 'mozzarella', 'cream cheese']],
    [180, ['pickle', 'vinegar']],
  ] as [number | null, string[]][]).flatMap(([days, foods]) => foods.map((f) => [foodId(f), days] as const)),
);
export function guessOpenLife(name: string, category: string): number | null {
  const parts = foodParts(name);
  const food = foodId('peanut butter') === parts.join(' ') ? foodId('peanut butter') : parts[parts.length - 1];
  if (parts.length === 1 && OPEN_DAYS.has(food)) return OPEN_DAYS.get(food)!;
  const preset = PRESETS.find((p) => p.kind === 'bought' && sameFood(p.name, name));
  return preset ? preset.openLife : categoryById(category).openLifeDays;
}
