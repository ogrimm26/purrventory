import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { listActive } from '@/db/repo';
import { useDbVersion } from '@/db/bus';
import { addDays, isGuessed, today } from '@/domain/expiry';
import { nudge, planReminders } from '@/domain/reminders';
import { useSettings } from './settings';

/** Local notifications only; nothing leaves the phone. Not available on web. */
export const remindersSupported = Platform.OS !== 'web';
const CHANNEL = 'expiry';

let configured = false;
async function configure() {
  if (configured || !remindersSupported) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Expiry reminders',
      description: 'A nudge in the evening when food needs eating soon',
      // Re-exported via `export *` from NotificationChannelManager.types; eslint-plugin-import can't follow it.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Ask (once) for permission. Returns whether reminders can be shown. */
export async function askReminderPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  await configure();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

const at = (day: string, hour: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0);
};

/** Replace every scheduled reminder with a fresh plan from the current data. */
export async function rescheduleReminders(db: SQLiteDatabase, hour: number) {
  if (!remindersSupported) return 0;
  await configure();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const t = today();
  const items = (await listActive(db)).map((i) => ({ name: i.name, eatBy: i.days_left == null ? null : addDays(t, i.days_left), guess: isGuessed(i, t) }));
  const now = Date.now();
  const plan = [...planReminders(items, t, 7), nudge(t, 7)];
  let n = 0;
  for (const p of plan) {
    const date = at(p.day, hour);
    if (date.getTime() <= now + 60_000) continue; // tonight's time already passed
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
    n++;
  }
  return n;
}

export async function cancelReminders() {
  if (!remindersSupported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function sendTestReminder() {
  if (!(await askReminderPermission())) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Meow-ttention!', body: 'This is what a reminder looks like. The cat approves.', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
  return true;
}

/**
 * Keeps the scheduled reminders in step with the data: re-plans (debounced)
 * after any change, when settings change, and whenever the app comes back to
 * the foreground (so "today" rolls over correctly).
 */
export function useReminderSync() {
  const db = useSQLiteContext();
  const v = useDbVersion();
  const { settings } = useSettings();
  const [wake, setWake] = useState(0);

  useEffect(() => {
    if (!remindersSupported) return;
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setWake((w) => w + 1));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!remindersSupported) return;
    const timer = setTimeout(() => {
      (settings.remind ? rescheduleReminders(db, settings.remindHour) : cancelReminders()).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [db, v, wake, settings.remind, settings.remindHour, settings.soonDays]);
}
