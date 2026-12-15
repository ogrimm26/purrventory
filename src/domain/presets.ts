import type { Kind } from './expiry';

/**
 * One-tap starting points for common household items. Every number is a rough
 * household default (typical pack dates, use-within after opening) that fills
 * the form; the person still checks the pack and can change anything.
 */
export interface Preset {
  name: string;
  category: string;
  kind: Kind;
  /** typical days until the printed date, from purchase */
  expiresIn: number | null;
  /** use within N days once opened (or after making, for prep) */
  openLife: number | null;
}

export const PRESETS: Preset[] = [
  { name: 'Milk', category: 'dairy', kind: 'bought', expiresIn: 3, openLife: 2 },
  { name: 'Curd', category: 'dairy', kind: 'bought', expiresIn: 5, openLife: 3 },
  { name: 'Paneer', category: 'dairy', kind: 'bought', expiresIn: 4, openLife: 2 },
  { name: 'Butter', category: 'dairy', kind: 'bought', expiresIn: 90, openLife: 30 },
  { name: 'Eggs', category: 'meat', kind: 'bought', expiresIn: 14, openLife: null },
  { name: 'Bread', category: 'bakery', kind: 'bought', expiresIn: 4, openLife: 4 },
  { name: 'Tomatoes', category: 'produce', kind: 'bought', expiresIn: 6, openLife: null },
  { name: 'Onions', category: 'produce', kind: 'bought', expiresIn: 30, openLife: null },
  { name: 'Coriander', category: 'produce', kind: 'bought', expiresIn: 4, openLife: null },
  { name: 'Rice', category: 'grains', kind: 'bought', expiresIn: 365, openLife: 180 },
  { name: 'Atta', category: 'grains', kind: 'bought', expiresIn: 120, openLife: 60 },
  { name: 'Toor dal', category: 'grains', kind: 'bought', expiresIn: 240, openLife: 180 },
  { name: 'Leftovers', category: 'prep', kind: 'prepped', expiresIn: null, openLife: 2 },
  { name: 'Chopped veg', category: 'prep', kind: 'prepped', expiresIn: null, openLife: 2 },
  { name: 'Dosa batter', category: 'prep', kind: 'prepped', expiresIn: null, openLife: 3 },
  { name: 'Chutney', category: 'prep', kind: 'prepped', expiresIn: null, openLife: 3 },
];

/** "Good for" slider stops in days: dense where it matters, sparse for staples. */
export const LIFE_STOPS = [0, 1, 2, 3, 4, 5, 7, 10, 14, 21, 30, 45, 60, 90, 180, 365] as const;

export function describeLife(days: number | null, kind: Kind): string {
  if (days == null) return kind === 'prepped' ? 'Good for… (slide me)' : 'No limit once opened';
  const span =
    days === 0 ? 'same day only' : days === 1 ? '1 day' : days < 14 ? `${days} days` : days < 60 ? `${Math.round(days / 7)} weeks` : days < 365 ? `${Math.round(days / 30)} months` : '1 year';
  return kind === 'prepped' ? `Good for ${span}` : `Good for ${span} once opened`;
}

/** Nearest slider stop for an arbitrary value. */
export function nearestStop(days: number | null): number {
  if (days == null) return LIFE_STOPS[0];
  return LIFE_STOPS.reduce((best, s) => (Math.abs(s - days) < Math.abs(best - days) ? s : best), LIFE_STOPS[0]);
}
