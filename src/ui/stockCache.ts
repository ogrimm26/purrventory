import type { StockView } from '@/db/repo';

/**
 * What the last screen already knew about an item, so its page opens with the item on it rather than blank. The
 * page's own query still runs and takes over at once; this is only ever the first frame.
 */
const known = new Map<string, StockView>();

export function keepStock(item: StockView) {
  known.delete(item.id);
  known.set(item.id, item);
  if (known.size > 20) known.delete(known.keys().next().value!); // the oldest
}

export const knownStock = (id: string): StockView | null => known.get(id) ?? null;

/** The item that was added a moment ago: its page greets it once. */
let added: string | null = null;
export const markAdded = (id: string) => {
  added = id;
};
export const wasJustAdded = (id: string) => added === id;
export const clearAdded = () => {
  added = null;
};
