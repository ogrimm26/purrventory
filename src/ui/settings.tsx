import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { getSetting, setSetting } from '@/db/repo';
import { applyScheme, FIRST_THEME, rememberTheme, type Scheme } from './theme';
import { setFeedbackPrefs } from './feedback';

export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemePref;
  sound: boolean;
  haptics: boolean;
  /** Days before eat-by at which an item counts as "use soon". */
  soonDays: number;
  /** Local expiry reminders on/off, and the hour of the daily digest. */
  remind: boolean;
  remindHour: number;
  /** Little cats peeking over fields and batting at things. */
  companions: boolean;
}

const DEFAULTS: Settings = { theme: 'system', sound: true, haptics: true, soonDays: 3, remind: false, remindHour: 19, companions: true };

interface Ctx {
  settings: Settings;
  scheme: Scheme;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
}

const SettingsContext = createContext<Ctx>({ settings: DEFAULTS, scheme: 'light', update: () => {} });

const parse = (raw: Record<string, string | null>): Settings => ({
  theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : 'system',
  sound: raw.sound !== '0',
  haptics: raw.haptics !== '0',
  soonDays: Math.min(7, Math.max(1, Number(raw.soonDays) || DEFAULTS.soonDays)),
  remind: raw.remind === '1',
  companions: raw.companions !== '0',
  remindHour: raw.remindHour != null && raw.remindHour !== '' && Number.isInteger(Number(raw.remindHour)) ? Math.min(22, Math.max(7, Number(raw.remindHour))) : DEFAULTS.remindHour,
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  const [settings, setSettings] = useState<Settings>({ ...DEFAULTS, theme: FIRST_THEME });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all((['theme', 'sound', 'haptics', 'soonDays', 'remind', 'remindHour', 'companions'] as const).map(async (k) => [k, await getSetting(db, k)] as const)).then(
      (pairs) => alive && (setSettings(parse(Object.fromEntries(pairs))), setLoaded(true)),
    );
    return () => {
      alive = false;
    };
  }, [db]);

  const update = useCallback<Ctx['update']>(
    (key, value) => {
      setSettings((s) => ({ ...s, [key]: value }));
      const stored = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
      setSetting(db, key, stored).catch(() => {});
    },
    [db],
  );

  const scheme: Scheme = settings.theme === 'system' ? (system === 'dark' ? 'dark' : 'light') : settings.theme;
  // Copy the palette into the live colour object before children render.
  applyScheme(scheme);
  // no sound and no buzz before it is known that they are on
  setFeedbackPrefs({ sound: loaded && settings.sound, haptics: loaded && settings.haptics });
  useEffect(() => {
    if (loaded) rememberTheme(settings.theme);
  }, [loaded, settings.theme]);

  const value = useMemo(() => ({ settings, scheme, update }), [settings, scheme, update]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);

/** Subscribe a component to theme changes; returns the scheme. */
export function useTheme(): Scheme {
  return useContext(SettingsContext).scheme;
}
