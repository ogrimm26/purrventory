import type { Storage } from '@/domain/categories';
import type { Freshness } from '@/domain/expiry';
import { C, freshStyle } from './theme';

/**
 * Which of the theme's tints goes with what, so the same thing has the same colour on every page: a kind of food, a
 * place, a length of time, a coat. Names of theme keys only, so another palette recolours all of it.
 */
const PAIRS = {
  peach: ['peach', 'edgeToday'],
  butter: ['butter', 'edgeButter'],
  mint: ['mint', 'edgeMint'],
  lavender: ['lavender', 'edgeLavender'],
  rose: ['rose', 'edgeRose'],
  sky: ['sky', 'edgeSky'],
} as const;
export type Tint = keyof typeof PAIRS;

/** The face and its deeper edge, in the palette of the moment (so the caller needs useTheme). */
export const tintOf = (t: Tint): [face: string, edge: string] => [C[PAIRS[t][0]], C[PAIRS[t][1]]];

// neighbours in a row of chips differ
const CATEGORY: Record<string, Tint> = {
  dairy: 'sky',
  produce: 'mint',
  grains: 'butter',
  spices: 'rose',
  sauces: 'peach',
  snacks: 'lavender',
  bakery: 'peach',
  meat: 'rose',
  frozen: 'sky',
  drinks: 'mint',
  prep: 'peach',
  other: 'butter',
};
export const categoryTint = (id: string): Tint => CATEGORY[id] ?? 'butter';

/** As PlaceDisc has them. */
export const placeTint = (loc: { name: string; storage: Storage }): Tint =>
  /store/i.test(loc.name) ? 'peach' : ({ fridge: 'sky', freezer: 'lavender', shelf: 'butter', counter: 'mint' } as const)[loc.storage];

/** How soon, as a colour: a few days is warm, months are green. */
export const daysTint = (days: number): Tint => (days <= 3 ? 'peach' : days <= 10 ? 'butter' : 'mint');

export const freshTint = (f: Freshness): Tint => ({ fresh: 'mint', soon: 'butter', today: 'peach', expired: 'rose', unknown: 'lavender' } as const)[f];
/** What is left of the ring round the food. */
export const ringColor = (f: Freshness): string => freshStyle(f).ring;

/** Behind each coat: a colour it stands out from. */
const COAT: Record<string, Tint> = {
  ginger: 'sky',
  grey: 'butter',
  tuxedo: 'peach',
  calico: 'mint',
  siamese: 'lavender',
  midnight: 'butter',
  cream: 'sky',
  lilac: 'mint',
  peach: 'lavender',
};
export const coatTint = (coat: string): Tint => COAT[coat] ?? 'mint';

/** The pages whose colour never changes; a food's and a place's page take theirs from what is on them. */
export const PAGE = { add: 'peach', putaway: 'mint', share: 'lavender', join: 'lavender', icon: 'butter', who: 'peach', welcome: 'peach' } satisfies Record<string, Tint>;
