/* global __SITE__ */
/**
 * Purrventory's offline copy (a service worker). scripts/build-sw.mjs puts the build's list of files in place of
 * __SITE__ and writes it to dist/sw.js. It answers only for our own folder, and only touches caches named purrventory-*:
 * another app lives on the same site.
 *
 *  - The app itself is saved whole when a version installs, in a cache of its own. Its page opens from there at once;
 *    the browser looks for a newer sw.js behind it.
 *  - A new version takes over as soon as it is saved. Pages already open carry on with the old one's files, which are
 *    kept until the version after, and the next page to open is the new one. Nothing reloads under anyone's hands.
 *  - Cat pictures, sounds and the like are saved when first used.
 */
const { version, base, app, files, checked } = __SITE__;
// base: '/purrventory/'. app: saved at install. files: all the others in the build. checked: { file: sha-256 } for those without a hash in their name.

const MINE = 'purrventory-';
const APP = `${MINE}app-${version}`;
const FILES = `${MINE}files`;
const PAGE = `${base}index.html`;

/** Some of Expo's file names hold brackets, which arrive written either way. */
const pathOf = (url) => {
  try {
    return decodeURIComponent(new URL(url).pathname);
  } catch {
    return new URL(url).pathname;
  }
};
const find = (key, where = caches) => where.match(key, { ignoreVary: true });
const good = (r) => r.status === 200 && r.type === 'basic' && !r.redirected;
/** A file whose name doesn't change with its contents is saved under its contents' hash. */
const keyOf = (path) => (path !== PAGE && checked[path] ? `${path}?${checked[path].slice(0, 16)}` : path);

async function sameAsBuilt(path, res) {
  if (!checked[path]) return true;
  const hash = await crypto.subtle.digest('SHA-256', await res.arrayBuffer());
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('') === checked[path];
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(APP);
      try {
        // the page itself goes in last: a cache that has it is complete
        for (const path of [...app.filter((p) => p !== PAGE), PAGE]) {
          const saved = path !== PAGE && (await find(keyOf(path))); // unchanged since the last version
          const res = saved || (await fetch(path, { cache: checked[path] ? 'reload' : 'default' }));
          if (!good(res) && !saved) throw new Error(`${path}: ${res.status}`);
          if (!saved && !(await sameAsBuilt(path, res.clone()))) throw new Error(`${path} is from another version`);
          await cache.put(keyOf(path), res);
        }
      } catch (err) {
        await caches.delete(APP);
        throw err; // the version we have stays; the browser tries again another time
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const older = [];
      for (const name of (await caches.keys()).filter((n) => n.startsWith(`${MINE}app-`) && n !== APP)) {
        if (await find(PAGE, await caches.open(name))) older.push(name);
        else await caches.delete(name); // broken off half-way
      }
      for (const name of older.slice(0, -1)) await caches.delete(name); // the last one stays, for pages still open
      // pictures and so on that this version no longer has
      const ours = new Set([...files, ...app].map(keyOf));
      const cache = await caches.open(FILES);
      for (const req of await cache.keys()) {
        if (!ours.has(pathOf(req.url) + new URL(req.url).search)) await cache.delete(req);
      }
      await self.clients.claim();
    })(),
  );
});

/** Sounds are asked for in pieces, and Safari won't play one that comes back whole. */
async function piece(res, range) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!m) return res;
  const all = await res.arrayBuffer();
  const from = Number(m[1]);
  const to = Math.min(m[2] ? Number(m[2]) : Infinity, all.byteLength - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.byteLength}` } });
  const headers = { 'Content-Type': res.headers.get('Content-Type') ?? '', 'Content-Range': `bytes ${from}-${to}/${all.byteLength}`, 'Accept-Ranges': 'bytes' };
  return new Response(all.slice(from, to + 1), { status: 206, headers });
}

const listed = new Set([...app, ...files]);

async function fileFor(e, path) {
  const range = e.request.headers.get('range');
  const saved = await find(keyOf(path));
  if (saved) return range ? piece(saved, range) : saved;
  if (range) {
    e.waitUntil(save(path, null)); // whole, for the next time
    return fetch(e.request);
  }
  const res = await fetch(e.request);
  if (good(res)) e.waitUntil(save(path, res.clone()));
  return res;
}
async function save(path, res) {
  try {
    const it = res ?? (await fetch(path));
    if (listed.has(path) && good(it) && (await sameAsBuilt(path, it.clone()))) await (await caches.open(FILES)).put(keyOf(path), it);
  } catch {
    // no room, or no signal: it is fetched again next time
  }
}

async function page(request) {
  const saved = (await find(PAGE, await caches.open(APP))) ?? (await find(PAGE));
  return saved ?? fetch(request);
}

self.addEventListener('fetch', (e) => {
  const path = pathOf(e.request.url);
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin || !path.startsWith(base)) return;
  if (e.request.mode === 'navigate') {
    if (!/\.\w+$/.test(path) || path === PAGE) e.respondWith(page(e.request)); // every screen's address opens the same page
  } else if (path.startsWith(`${base}assets/`) || path.startsWith(`${base}_expo/`) || listed.has(path)) {
    e.respondWith(fileFor(e, path));
  }
});
