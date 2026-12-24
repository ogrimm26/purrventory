/**
 * Pure date / freshness logic. No React or Expo imports, so it is unit-tested
 * with `node --test` (see tests/expiry.test.ts).
 *
 * All dates are calendar dates as 'YYYY-MM-DD' strings in the household's
 * local time. Arithmetic is done on UTC midnights so DST never shifts a day.
 */

export type IsoDate = string;
export type Kind = 'bought' | 'prepped';
export type Freshness = 'unknown' | 'fresh' | 'soon' | 'today' | 'expired';
export type Mood = 'neutral' | 'happy' | 'smug' | 'shocked' | 'sad' | 'sleepy';

/** Days before effective expiry at which an item counts as "use soon". */
export const SOON_DAYS = 3;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(s: string | null | undefined): s is IsoDate {
  if (!s) return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

function toUtcMs(d: IsoDate): number {
  const m = DATE_RE.exec(d);
  if (!m) throw new Error(`Bad date: ${d}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today's local calendar date. */
export function today(now: Date = new Date()): IsoDate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(d: IsoDate, n: number): IsoDate {
  return fromUtcMs(toUtcMs(d) + n * 86_400_000);
}

/** Calendar months, clamped to month end (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: IsoDate, n: number): IsoDate {
  const t = new Date(toUtcMs(d));
  const day = t.getUTCDate();
  t.setUTCDate(1);
  t.setUTCMonth(t.getUTCMonth() + n);
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(day, last));
  return fromUtcMs(t.getTime());
}

/** b − a in whole days. */
export function diffDays(a: IsoDate, b: IsoDate): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / 86_400_000);
}

export interface ExpiryInput {
  kind: Kind;
  boughtOn: IsoDate; // for prepped food: the day it was made
  expiresOn?: IsoDate | null; // printed best-before / use-by
  openedOn?: IsoDate | null;
  openLifeDays?: number | null; // shelf life once opened (or once made, for prepped)
}

/**
 * Effective expiry = earliest of
 *   - printed expiry, and
 *   - (opened date, or made date for prepped food) + openLifeDays.
 * Returns null when nothing is known.
 */
export function effectiveExpiry(x: ExpiryInput): IsoDate | null {
  const candidates: IsoDate[] = [];
  if (isIsoDate(x.expiresOn)) candidates.push(x.expiresOn);
  const start = x.kind === 'prepped' ? x.boughtOn : x.openedOn;
  if (isIsoDate(start) && x.openLifeDays != null && x.openLifeDays >= 0) {
    candidates.push(addDays(start, x.openLifeDays));
  }
  if (candidates.length === 0) return null;
  return candidates.reduce((a, b) => (a <= b ? a : b)); // ISO strings sort chronologically
}

export function daysLeft(x: ExpiryInput, on: IsoDate): number | null {
  const e = effectiveExpiry(x);
  return e == null ? null : diffDays(on, e);
}

export function freshnessOf(days: number | null, soonDays: number = SOON_DAYS): Freshness {
  if (days == null) return 'unknown';
  if (days < 0) return 'expired';
  if (days === 0) return 'today';
  if (days <= soonDays) return 'soon';
  return 'fresh';
}

const SEVERITY: Record<Freshness, number> = { unknown: 0, fresh: 1, soon: 2, today: 3, expired: 4 };

export function worst(fs: Freshness[]): Freshness {
  return fs.reduce<Freshness>((w, f) => (SEVERITY[f] > SEVERITY[w] ? f : w), 'fresh');
}

export function moodFor(f: Freshness): Mood {
  switch (f) {
    case 'fresh':
      return 'happy';
    case 'soon':
      return 'smug';
    case 'today':
      return 'shocked';
    case 'expired':
      return 'sad';
    default:
      return 'neutral';
  }
}

/** Whole months, then years once that says enough. */
const span = (days: number) => {
  const months = Math.round(days / 30.4);
  return months < 24 ? `${months} months` : `${Math.round(days / 365)} years`;
};

/**
 * The words on a badge. A day that is only our guess is never "expired": it is "about 4 days", and once it has come,
 * "check it".
 */
export function describeDaysLeft(days: number | null, guess = false): string {
  if (days == null) return 'no date';
  if (guess && days <= 0) return 'check it';
  if (guess && days < 60) return `about ${days} day${days === 1 ? '' : 's'}`;
  if (days <= -60) return `expired ${span(-days)} ago`;
  if (days < -1) return `expired ${-days} days ago`;
  if (days === -1) return 'expired yesterday';
  if (days === 0) return 'expires today!';
  if (days === 1) return '1 day left';
  if (days < 60) return `${days} days left`;
  return `~${span(days)} left`;
}

/** Whether the day it counts down to rests on our own guess: with no date from the pack, how long it keeps once opened is one too. */
export const isGuessed = (x: { kind: Kind; expires_guess: number; expires_on: IsoDate | null; days_left: number | null }): boolean =>
  x.kind === 'bought' && x.days_left != null && (!!x.expires_guess || x.expires_on == null);

/** "Eggs need", "Milk needs": a name that reads as more than one. */
export const manyOf = (name: string): boolean => /[^su]s$/i.test(name.trim());

/** A word on how soon, for "Uses paneer (today)"; nothing when it isn't pressing. */
export function howSoon(days: number | null): string | null {
  if (days == null || days > 1) return null;
  return days < 0 ? 'check it first' : days === 0 ? 'today' : 'tomorrow';
}

/** Human-friendly "x days ago" for last-used / bought dates. */
export function describeAgo(d: IsoDate | null | undefined, on: IsoDate): string {
  if (!isIsoDate(d)) return 'never';
  const n = diffDays(d, on);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 60) return `${n} days ago`;
  return `${span(n)} ago`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-12-15' → '15 Dec', where the year goes without saying */
export const formatDay = (d: IsoDate): string => formatDate(d).replace(/ \d{4}$/, '');

/** '2026-12-15' → '15 Dec 2026' */
export function formatDate(d: IsoDate | null | undefined): string {
  if (!isIsoDate(d)) return '—';
  const [y, m, day] = d.split('-').map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
}

/**
 * Parse what a person types. Accepts ISO 'YYYY-MM-DD' and day-first
 * 'DD/MM/YYYY', 'DD-MM-YY', 'DD.MM.YYYY' (Indian/British order, never US).
 * Two-digit years are 20xx. Returns null if invalid.
 */
export function parseUserDate(s: string): IsoDate | null {
  const t = s.trim();
  if (isIsoDate(t)) return t;
  const m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})$/.exec(t);
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const iso = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isIsoDate(iso) ? iso : null;
}
