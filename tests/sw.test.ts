import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';

// The offline copy (scripts/sw.js), run in a stand-in for the browser's service worker over a small made-up build.

const SITE = 'https://ogrimm26.github.io';
const BASE = '/purrventory/';
const builder = join(import.meta.dirname, '../scripts/build-sw.mjs');
const H = (c: string) => c.repeat(32);

function build(changes: Record<string, string> = {}) {
  const dist = mkdtempSync(join(tmpdir(), 'purr-sw-'));
  const files: Record<string, string> = {
    'index.html': `<script src="${BASE}_expo/static/js/web/entry-${H('a')}.js">`,
    'manifest.webmanifest': '{}',
    'icons/icon-192.png': 'icon',
    'canvaskit.wasm': 'canvaskit 1',
    [`_expo/static/js/web/entry-${H('a')}.js`]: 'entry',
    [`_expo/static/js/web/[id]-${H('b')}.js`]: 'item page',
    [`_expo/static/js/web/worker-${H('c')}.js`]: 'sqlite worker',
    [`assets/m/wa-sqlite.${H('d')}.wasm`]: 'sqlite',
    [`assets/f/Fredoka_400Regular.${H('1')}.ttf`]: 'r',
    [`assets/f/Fredoka_500Medium.${H('2')}.ttf`]: 'm',
    [`assets/f/Fredoka_600SemiBold.${H('3')}.ttf`]: 's',
    [`assets/cats/idle.${H('e')}.png`]: 'cat',
    [`assets/sfx/pop.${H('f')}.wav`]: '0123456789',
    ...changes,
  };
  for (const [n, data] of Object.entries(files)) {
    if (!data) continue;
    mkdirSync(dirname(join(dist, n)), { recursive: true });
    writeFileSync(join(dist, n), data);
  }
  execFileSync(process.execPath, [builder, dist], { env: { ...process.env, PURR_ROOT: '' } });
  return dist;
}

type Req = { url: string; method?: string; mode?: string; headers?: Record<string, string> };

/** An answer from the page's own site, and so are its copies. */
const basic = (r: Response): Response => {
  const copy = r.clone.bind(r);
  return Object.defineProperties(r, { type: { value: 'basic' }, clone: { value: () => basic(copy()) } });
};

/** One browser: its caches, its network (a folder, or none) and whichever worker is active. */
function browser(dist: string) {
  const net = { dist, down: false, asked: [] as string[], spoil: new Map<string, Response>() };
  const stores = new Map<string, Map<string, Response>>();
  const abs = (k: string | { url: string }) => new URL(typeof k === 'string' ? k : k.url, SITE).href;
  const cache = (m: Map<string, Response>) => ({
    match: async (k: string) => m.get(abs(k))?.clone(),
    put: async (k: string, r: Response) => {
      assert.equal(r.status, 200, `never keep a ${r.status}`);
      m.set(abs(k), new Response(await r.arrayBuffer(), { headers: r.headers }));
    },
    keys: async () => [...m.keys()].map((url) => ({ url })),
    delete: async (k: { url: string }) => m.delete(abs(k)),
  });
  const caches = {
    open: async (n: string) => cache(stores.get(n) ?? stores.set(n, new Map()).get(n)!),
    match: async (k: string) => [...stores.values()].map((m) => m.get(abs(k))).find(Boolean)?.clone(),
    keys: async () => [...stores.keys()],
    delete: async (n: string) => stores.delete(n),
  };
  const fetch = async (r: string | Req) => {
    const url = new URL(typeof r === 'string' ? r : r.url, SITE);
    net.asked.push(url.pathname);
    if (net.down) throw new TypeError('Failed to fetch');
    const file = join(net.dist, decodeURIComponent(url.pathname).slice(BASE.length));
    const res = net.spoil.get(url.pathname) ?? (existsSync(file) ? new Response(readFileSync(file)) : new Response('Not found', { status: 404 }));
    return basic(res);
  };
  type On = Record<string, (e: unknown) => void>;
  let active: On | null = null;
  const pending: Promise<unknown>[] = [];
  /** A new visit finds this sw.js on the server. */
  const update = async () => {
    const on: On = {};
    const self = { location: new URL(SITE + BASE + 'sw.js'), addEventListener: (k: string, f: On[string]) => (on[k] = f), skipWaiting: async () => {}, clients: { claim: async () => {} } };
    runInNewContext(readFileSync(join(net.dist, 'sw.js'), 'utf8'), { self, caches, fetch, crypto, URL, Response, Uint8Array });
    const run = (k: string) => new Promise((ok, no) => on[k]({ waitUntil: (p: Promise<unknown>) => p.then(ok, no) }));
    await run('install');
    active = on;
    await run('activate');
  };
  /** null: the worker leaves it to the browser. */
  const get = async (r: Req): Promise<Response | null> => {
    let answer: Promise<Response> | null = null;
    active!.fetch({
      request: { method: 'GET', mode: 'cors', ...r, url: new URL(r.url, SITE).href, headers: new Headers(r.headers) },
      respondWith: (p: Promise<Response>) => (answer = p),
      waitUntil: (p: Promise<unknown>) => pending.push(p),
    });
    const res = answer && (await answer);
    while (pending.length) await pending.pop();
    return res;
  };
  return { net, stores, update, get, open: (url: string) => get({ url, mode: 'navigate' }) };
}
const text = (r: Response | null) => r!.text();
const appCaches = (b: ReturnType<typeof browser>) => [...b.stores.keys()].filter((k) => k.startsWith('purrventory-app-'));

test('the offline copy', async (t) => {
  const one = build();
  t.after(() => rmSync(one, { recursive: true, force: true }));

  await t.test('opens any screen without signal, with its code and database', async () => {
    const b = browser(one);
    await b.update();
    b.net.down = true;
    const html = readFileSync(join(one, 'index.html'), 'utf8');
    for (const url of ['', 'item/3f2a', 'join', 'search?q=dal', 'index.html']) assert.equal(await text(await b.open(BASE + url)), html);
    assert.equal(await text(await b.get({ url: `${BASE}_expo/static/js/web/%5Bid%5D-${H('b')}.js` })), 'item page');
    assert.equal(await text(await b.get({ url: `${BASE}_expo/static/js/web/[id]-${H('b')}.js` })), 'item page');
    assert.equal(await text(await b.get({ url: `${BASE}assets/m/wa-sqlite.${H('d')}.wasm` })), 'sqlite');
  });

  await t.test('keeps pictures and the big drawing engine once used, in pieces too', async () => {
    const b = browser(one);
    await b.update();
    const cat = `${BASE}assets/cats/idle.${H('e')}.png`;
    assert.ok(!b.net.asked.includes(cat), 'not fetched before it is wanted');
    for (const url of [cat, `${BASE}canvaskit.wasm`]) await b.get({ url });
    const pop = { url: `${BASE}assets/sfx/pop.${H('f')}.wav`, headers: { range: 'bytes=0-' } };
    await b.get(pop);
    b.net.down = true;
    assert.equal(await text(await b.get({ url: cat })), 'cat');
    assert.equal(await text(await b.get({ url: `${BASE}canvaskit.wasm` })), 'canvaskit 1');
    const part = await b.get({ ...pop, headers: { range: 'bytes=2-4' } });
    assert.deepEqual([part!.status, part!.headers.get('content-range'), await text(part)], [206, 'bytes 2-4/10', '234']);
    assert.equal((await b.get(pop))!.headers.get('content-range'), 'bytes 0-9/10');
  });

  await t.test('leaves everything else alone', async () => {
    const b = browser(one);
    await b.update();
    assert.equal(await b.get({ url: 'https://abc.supabase.co/rest/v1/rpc/pull' }), null);
    assert.equal(await b.get({ url: '/scoundrel-card-game/', mode: 'navigate' }), null);
    assert.equal(await b.get({ url: '/scoundrel-card-game/assets/x.png' }), null);
    assert.equal(await b.get({ url: BASE, method: 'POST' }), null);
    assert.equal(await b.get({ url: `${BASE}sw.js` }), null);
    assert.equal(await b.get({ url: `${BASE}icons/icon-192.png`, mode: 'navigate' }), null);
  });

  await t.test('never keeps a page-not-found', async () => {
    const b = browser(one);
    await b.update();
    assert.equal((await b.get({ url: `${BASE}assets/cats/gone.${H('0')}.png` }))!.status, 404);
    assert.equal(b.stores.get('purrventory-files')?.size ?? 0, 0);
  });

  await t.test('a redrawn icon replaces the saved one', async () => {
    const two = build({ 'icons/icon-192.png': 'icon 2' });
    t.after(() => rmSync(two, { recursive: true, force: true }));
    const b = browser(one);
    await b.update();
    assert.equal(await text(await b.get({ url: `${BASE}icons/icon-192.png` })), 'icon');
    b.net.dist = two;
    await b.update();
    b.net.down = true;
    for (const v of ['', '?v=2']) assert.equal(await text(await b.get({ url: `${BASE}icons/icon-192.png${v}` })), 'icon 2');
  });

  await t.test('a new version: next page is the new one, open pages keep their files for one more version', async () => {
    const js = (c: string) => `_expo/static/js/web/entry-${H(c)}.js`;
    const next = (c: string, extra = {}) => build({ 'index.html': `<script src="${BASE}${js(c)}">`, [js('a')]: '', [js(c)]: `entry ${c}`, ...extra });
    const two = next('5', { 'canvaskit.wasm': 'canvaskit 2', [`assets/cats/idle.${H('e')}.png`]: '', [`assets/cats/idle.${H('6')}.png`]: 'cat 2' });
    const three = next('7');
    t.after(() => [two, three].forEach((d) => rmSync(d, { recursive: true, force: true })));
    const b = browser(one);
    b.stores.set('scoundrel-v1', new Map([['x', new Response('game')]]));
    await b.update();
    await b.get({ url: `${BASE}assets/cats/idle.${H('e')}.png` });
    await b.get({ url: `${BASE}canvaskit.wasm` });

    b.net.dist = two;
    b.net.asked = [];
    await b.update();
    assert.ok(!b.net.asked.some((p) => p.includes('wa-sqlite')), 'what is unchanged is not downloaded again');
    assert.match(await text(await b.open(BASE)), new RegExp(js('5')));
    assert.equal(await text(await b.get({ url: BASE + js('a') })), 'entry', 'a page still open');
    assert.equal(b.stores.get('purrventory-files')!.size, 0, 'pictures it no longer has are cleared');
    assert.equal(await text(await b.get({ url: `${BASE}canvaskit.wasm` })), 'canvaskit 2');

    b.net.dist = three;
    await b.update();
    assert.equal(appCaches(b).length, 2);
    assert.equal((await b.get({ url: BASE + js('a') }))!.status, 404);
    assert.equal(await text(await b.get({ url: BASE + js('5') })), 'entry 5');
    assert.ok(b.stores.has('scoundrel-v1'), 'the game next door keeps its own');

    // half a deploy: the new sw.js is up but the server still has the old page
    b.net.dist = one;
    b.net.spoil.set(`${BASE}index.html`, new Response('old page'));
    await assert.rejects(b.update(), /from another version/);
    assert.equal(appCaches(b).length, 2);
    assert.match(await text(await b.open(BASE)), new RegExp(js('7')), 'the version we have stays');
  });
});

test('no offline copy for a build served from a root', () => {
  const dist = build({ 'index.html': '<script src="/_expo/static/js/web/x.js">' });
  assert.ok(!existsSync(join(dist, 'sw.js')));
  rmSync(dist, { recursive: true, force: true });
});
