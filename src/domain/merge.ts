/**
 * How two copies of a row become one. Pure, no Expo imports; unit-tested.
 *
 * A row's state is its fields plus a clock for each. Merging takes, field by field, the later change; two changes in
 * the same millisecond go to the phone whose id sorts last, on both phones alike. So merging is commutative,
 * associative and idempotent: phones that have seen the same states hold the same row, whatever the order, and
 * seeing a state twice changes nothing.
 */
export type Value = string | number | null;
export type Clock = [ms: number, dev: string];
export interface RowState {
  /** table */
  t: string;
  id: string;
  /** field values */
  v: Record<string, Value>;
  /** field clocks; '*' stands for every field that has none of its own */
  c: Record<string, Clock>;
}

const NEVER: Clock = [-1, ''];

const clockOf = (s: RowState, field: string): Clock => s.c[field] ?? s.c['*'] ?? NEVER;
export const later = (a: Clock, b: Clock): boolean => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

/** The merged row, and whether it differs from `mine` (nothing to write if not). */
export function mergeRow(mine: RowState | undefined, theirs: RowState): { row: RowState; changed: boolean } {
  if (!mine) return { row: theirs, changed: true };
  const v: Record<string, Value> = {};
  const c: Record<string, Clock> = {};
  let changed = false;
  for (const f of new Set([...Object.keys(mine.v), ...Object.keys(theirs.v)])) {
    // a field only one side knows (an older app version on the other phone) is that side's
    const take = !(f in mine.v) || (f in theirs.v && later(clockOf(theirs, f), clockOf(mine, f)));
    const from = take ? theirs : mine;
    v[f] = from.v[f];
    c[f] = clockOf(from, f);
    changed ||= take;
  }
  return { row: { t: mine.t, id: mine.id, v, c: compact(c) }, changed };
}

/** Say the commonest clock once, as '*'. */
export function compact(c: Record<string, Clock>): Record<string, Clock> {
  const n = new Map<string, number>();
  for (const k of Object.values(c)) n.set(k.join(), (n.get(k.join()) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
  const out: Record<string, Clock> = {};
  for (const [f, k] of Object.entries(c)) {
    if (k.join() === top) out['*'] = k;
    else out[f] = k;
  }
  return out;
}

// ---------- joining: two kitchens that were set up apart ----------

export interface PlaceRow {
  id: string;
  name: string;
  parent_id: string | null;
  storage: string;
}

/** "fridge|fridge›door": the same shelf in two kitchens, whatever its id. */
function pathKeys(rows: PlaceRow[]): Map<string, string> {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out = new Map<string, string>();
  for (const r of rows) {
    const parts = [r.name.trim().toLowerCase()];
    let p = r.parent_id ? byId.get(r.parent_id) : undefined;
    for (let guard = 0; p && guard < 10; guard++) {
      parts.unshift(p.name.trim().toLowerCase());
      p = p.parent_id ? byId.get(p.parent_id) : undefined;
    }
    out.set(r.id, `${r.storage}|${parts.join('›')}`);
  }
  return out;
}

/** Which of my places are already there under another id: mine → theirs. */
export function samePlaces(mine: PlaceRow[], theirs: PlaceRow[]): Record<string, string> {
  const known = new Set(theirs.map((r) => r.id));
  const theirKeys = new Map([...pathKeys(theirs)].map(([id, k]) => [k, id]));
  const out: Record<string, string> = {};
  for (const [id, k] of pathKeys(mine)) {
    const hit = theirKeys.get(k);
    if (hit && !known.has(id)) out[id] = hit;
  }
  return out;
}

/** The same for the household's cats, by name. */
export function sameMembers(mine: { id: string; name: string }[], theirs: { id: string; name: string }[]): Record<string, string> {
  const known = new Set(theirs.map((r) => r.id));
  const byName = new Map(theirs.map((r) => [r.name.trim().toLowerCase(), r.id]));
  const out: Record<string, string> = {};
  for (const m of mine) {
    const hit = byName.get(m.name.trim().toLowerCase());
    if (hit && !known.has(m.id)) out[m.id] = hit;
  }
  return out;
}
