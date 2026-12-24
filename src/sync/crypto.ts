import { aesDecryptAsync, aesEncryptAsync, AESEncryptionKey, AESSealedData, CryptoDigestAlgorithm, digest, getRandomBytes } from 'expo-crypto';

/**
 * The shared list is scrambled on the phone before it leaves, with a key made from the household's secret, so the
 * database only ever holds noise. AES-256-GCM: a row that was altered, or moved to another row's slot, doesn't open.
 */
export interface Keys {
  /** proves to the database that this phone belongs to the household; the database keeps only its hash */
  token: string;
  key: AESEncryptionKey;
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const utf8 = (s: string) => new TextEncoder().encode(s);
const sha256 = async (s: string) => new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, utf8(s)));

export const newSecret = (): string =>
  btoa(String.fromCharCode(...getRandomBytes(16))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// The secret is 128 random bits, not a password, so one hash per purpose is enough.
export async function keysFrom(secret: string): Promise<Keys> {
  const [token, key] = await Promise.all([sha256(`purrventory/token/${secret}`), sha256(`purrventory/key/${secret}`)]);
  return { token: hex(token), key: await AESEncryptionKey.import(key) };
}

export async function seal(k: Keys, slot: string, text: string): Promise<string> {
  const sealed = await aesEncryptAsync(utf8(text), k.key, { additionalData: utf8(slot) });
  return sealed.combined('base64');
}

export async function open(k: Keys, slot: string, body: string): Promise<string> {
  const bytes = await aesDecryptAsync(AESSealedData.fromCombined(body), k.key, { additionalData: utf8(slot), output: 'bytes' });
  return new TextDecoder().decode(bytes);
}
