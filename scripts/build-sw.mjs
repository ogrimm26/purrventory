// Writes dist/sw.js, the live site's offline copy (scripts/sw.js), after `expo export --platform web`.
// Builds served from a root (PURR_ROOT=1: the preview, local copies) get none.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = process.argv[2] ?? join(root, 'dist');
const { baseUrl } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo.experiments;
const base = `${baseUrl}/`;
if (process.env.PURR_ROOT === '1' || !readFileSync(join(dist, 'index.html'), 'utf8').includes(`src="${base}`)) {
  console.log('Not built for the live site: no service worker.');
  process.exit(0);
}

const names = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(dist, join(d.parentPath, d.name)).split(sep).join('/'))
  .filter((n) => !['sw.js', '404.html', 'metadata.json'].includes(n))
  .sort();
const sha = (data) => createHash('sha256').update(data).digest('hex');

/** What the app can't open without: the page, all its code, the database engine, the three weights of its font. */
const needed = (n) =>
  n === 'index.html' || n === 'manifest.webmanifest' || n === 'favicon.ico' || n.startsWith('icons/') ||
  /\.js$/.test(n) || /\/wa-sqlite\.[^/]*wasm$/.test(n) || /\/Fredoka_(400Regular|500Medium|600SemiBold)\.[^/]*ttf$/.test(n);
/** Expo puts a hash of the contents in a name it makes; the rest (public/) are checked by content. */
const hashed = (n) => /[.-][0-9a-f]{32}\.\w+$/.test(n);

const app = names.filter(needed);
const checked = Object.fromEntries(names.filter((n) => !hashed(n)).map((n) => [base + n, sha(readFileSync(join(dist, n)))]));
for (const [what, test] of Object.entries({ page: /^index\.html$/, code: /\.js$/, 'database engine': /wa-sqlite/, 'SQLite worker': /worker-/ }))
  if (!app.some((n) => test.test(n))) throw new Error(`Expo's build changed shape: no ${what} among its files`);
if (!names.includes('canvaskit.wasm')) throw new Error('canvaskit.wasm is missing, so the cats would stand still: run npm install (its postinstall puts it in public/)');
if (app.filter((n) => n.includes('Fredoka')).length !== 3) throw new Error("Expo's build changed shape: the fonts aren't where they were");

const worker = readFileSync(join(import.meta.dirname, 'sw.js'), 'utf8');
const site = { base, app: app.map((n) => base + n), files: names.filter((n) => !app.includes(n)).map((n) => base + n), checked };
const version = sha(JSON.stringify(site) + worker).slice(0, 12);
writeFileSync(join(dist, 'sw.js'), worker.replace('__SITE__;', () => `${JSON.stringify({ version, ...site })};`));

const kb = app.reduce((sum, n) => sum + readFileSync(join(dist, n)).length, 0) / 1024;
console.log(`sw.js ${version}: ${app.length} files kept from the start (${Math.round(kb)} KB), ${site.files.length} more when used.`);
