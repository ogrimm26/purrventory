/// <reference types="node" />
/**
 * A phone for the tests: the app's own database code on Node's SQLite, with '@/…' imports and the few native modules
 * it touches stood in for. Import this before anything from src/db or src/sync, and those with await import().
 */
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { SQLiteDatabase } from 'expo-sqlite';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const STUBS: Record<string, string> = {
  'expo-crypto': `import * as c from 'node:crypto';
    export const randomUUID = c.randomUUID;
    export const getRandomBytes = (n) => new Uint8Array(c.randomBytes(n));
    export const CryptoDigestAlgorithm = { SHA256: 'SHA-256' };
    export const digest = (a, d) => crypto.subtle.digest(a, d);
    export class AESEncryptionKey { static async import(b) { return crypto.subtle.importKey('raw', b, 'AES-GCM', true, ['encrypt', 'decrypt']); } }
    export class AESSealedData {
      constructor(b) { this.b = b; }
      static fromCombined(s) { return new AESSealedData(typeof s === 'string' ? new Uint8Array(Buffer.from(s, 'base64')) : s); }
      async combined(e) { return e === 'base64' ? Buffer.from(this.b).toString('base64') : this.b; }
    }
    export async function aesEncryptAsync(p, k, o) {
      const iv = getRandomBytes(12);
      const x = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: o.additionalData }, k, p));
      return new AESSealedData(new Uint8Array([...iv, ...x]));
    }
    export async function aesDecryptAsync(d, k, o) {
      return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.b.slice(0, 12), additionalData: o.additionalData }, k, d.b.slice(12)));
    }`,
  react: 'export const useEffect = () => {}, useState = () => {}, useSyncExternalStore = () => {};',
  'react-native': `export const AppState = { addEventListener: () => ({ remove() {} }) }; export const Platform = { OS: 'web' };`,
  'expo-sqlite': 'export const useSQLiteContext = () => {};',
  'expo-router': 'export const useRouter = () => {};',
};
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in STUBS) return { url: `stub:${spec}`, shortCircuit: true, format: 'module' };
    const inSrc = ctx.parentURL?.startsWith(pathToFileURL(SRC).href);
    if (spec.startsWith('@/') || (inSrc && spec.startsWith('.'))) {
      const base = spec.startsWith('@/') ? SRC + spec.slice(2) : fileURLToPath(new URL(spec, ctx.parentURL));
      const file = [base, `${base}.ts`].find((f) => /\.tsx?$/.test(f) && existsSync(f));
      if (file) return { url: pathToFileURL(file).href, shortCircuit: true, format: 'module-typescript' };
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    return url.startsWith('stub:') ? { source: STUBS[url.slice(5)], format: 'module', shortCircuit: true } : next(url, ctx);
  },
});

/** expo-sqlite's async calls over Node's SQLite. */
export function openDb(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  const flat = (a: unknown[]) => (a.length === 1 && Array.isArray(a[0]) ? a[0] : a) as never[];
  const plain = <T>(r: T): T => (r == null ? r : ({ ...r } as T));
  return {
    execAsync: async (s: string) => db.exec(s),
    runAsync: async (s: string, ...a: unknown[]) => db.prepare(s).run(...flat(a)),
    getAllAsync: async (s: string, ...a: unknown[]) => db.prepare(s).all(...flat(a)).map(plain),
    getFirstAsync: async (s: string, ...a: unknown[]) => plain(db.prepare(s).get(...flat(a))) ?? null,
    withTransactionAsync: async (fn: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  } as unknown as SQLiteDatabase;
}
