/**
 * The invite: where the shared list lives and the household's secret, in one line that can be sent in a chat.
 * Whoever has it can read and change the list, so it is shown only on request and never put in a web address's
 * path or query (the part after # is not sent to any server). Pure; unit-tested.
 */
export interface Pairing {
  /** https://abcdefghijklmnopqrst.supabase.co */
  url: string;
  /** the project's publishable key: it only opens the door to the two functions in docs/sharing.sql */
  key: string;
  /** 16 random bytes, base64url: what actually protects the list */
  secret: string;
}

const PREFIX = 'purr1';
const SUPABASE = /^https:\/\/([a-z0-9]{16,24})\.supabase\.co$/;

/** The project's address however it was copied: dashboard link, API link, with or without https. Null if it isn't one. */
export function projectUrl(text: string): string | null {
  const t = text.trim();
  const dash = /supabase\.com\/dashboard\/project\/([a-z0-9]{16,24})/.exec(t);
  if (dash) return `https://${dash[1]}.supabase.co`;
  const m = /^(?:https:\/\/)?([a-z0-9]{16,24})\.supabase\.co(?:\/.*)?$/.exec(t);
  return m ? `https://${m[1]}.supabase.co` : null;
}

/** A publishable key, or the older "anon" one. Never a secret key: that would open the whole database to anyone with the invite. */
export function projectKey(text: string): { key: string } | { problem: 'secret' | 'unknown' } {
  const t = text.trim();
  if (/^sb_secret_/.test(t)) return { problem: 'secret' };
  if (/^sb_publishable_[\w-]{10,}$/.test(t)) return { key: t };
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(t)) {
    try {
      const role = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role;
      return role === 'anon' ? { key: t } : { problem: 'secret' };
    } catch {
      return { problem: 'unknown' };
    }
  }
  return { problem: 'unknown' };
}

export function encodePairing(p: Pairing): string {
  const ref = SUPABASE.exec(p.url)?.[1];
  if (!ref) throw new Error('Not a Supabase project address');
  return [PREFIX, ref, p.key, p.secret].join('~');
}

/** Finds the invite in whatever was pasted: the code, the link, or the whole message around it. */
export function decodePairing(text: string): Pairing | null {
  const plain = text.replace(/%7E/gi, '~');
  const m = /purr1~([a-z0-9]{16,24})~([\w.-]{20,})~([\w-]{22})(?![\w-])/.exec(plain);
  if (!m || !('key' in projectKey(m[2]))) return null;
  return { url: `https://${m[1]}.supabase.co`, key: m[2], secret: m[3] };
}
