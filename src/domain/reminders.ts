import { addDays, diffDays, manyOf, type IsoDate } from './expiry.ts';

/**
 * Pure planning for local expiry reminders (no Expo imports; unit-tested).
 *
 * Phones can't run our code in the background on a schedule, so instead we
 * pre-compute one digest per evening for the next `horizon` days from the
 * current data, and re-plan whenever the data, settings or app state change.
 * Days with nothing due stay silent. A last "come back" nudge goes out after
 * the horizon in case nobody opens the app for a week.
 */

export interface ReminderItem {
  name: string;
  eatBy: IsoDate | null; // effective expiry
  /** the day is only our guess: ask for a look on the day, don't say it must be eaten */
  guess?: boolean;
}

export interface PlannedReminder {
  day: IsoDate;
  title: string;
  body: string;
}

const list = (names: string[], max = 3) =>
  names.length <= max ? joinAnd(names) : `${names.slice(0, max).join(', ')} and ${names.length - max} more`;

function joinAnd(xs: string[]) {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

const TITLES = ['Meow-ttention!', 'The cat checked the fridge', 'Paws for a moment', 'Purr-ority alert'];

export function planReminders(items: ReminderItem[], from: IsoDate, horizon = 7): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (let k = 0; k < horizon; k++) {
    const day = addDays(from, k);
    const today = items.filter((i) => i.eatBy === day && !i.guess).map((i) => i.name);
    const tomorrow = items.filter((i) => i.eatBy === addDays(day, 1) && !i.guess).map((i) => i.name);
    const check = items.filter((i) => i.eatBy === day && i.guess).map((i) => i.name);
    if (!today.length && !tomorrow.length && !check.length) continue;
    const parts: string[] = [];
    if (today.length) parts.push(`${list(today)} ${today.length === 1 && !manyOf(today[0]) ? 'needs' : 'need'} eating today.`);
    if (tomorrow.length) parts.push(`${today.length ? 'Tomorrow: ' : 'Eat by tomorrow: '}${list(tomorrow)}.`);
    if (check.length) parts.push(`Have a look at: ${list(check)}.`);
    out.push({ day, title: TITLES[diffDays(from, day) % TITLES.length], body: parts.join(' ') });
  }
  return out;
}

/** Sent once after the planning horizon, in case nobody has opened the app. */
export function nudge(from: IsoDate, horizon = 7): PlannedReminder {
  return {
    day: addDays(from, horizon),
    title: 'Hello? Anyone home?',
    body: 'The cat hasn’t seen you all week. Peek in so I can keep an eye on the fridge.',
  };
}

/** "7 pm", "12 pm", "9 am" — for the settings label. */
export function hourLabel(h: number): string {
  const ampm = h < 12 ? 'am' : 'pm';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh} ${ampm}`;
}
