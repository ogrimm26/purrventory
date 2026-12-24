/// <reference types="node" />
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chooser, voiceOf, type Sfx } from '../src/ui/soundRules.ts';

const ROOT = join(import.meta.dirname, '..');
const COATS = ['ginger', 'grey', 'tuxedo', 'calico', 'siamese', 'midnight', 'cream', 'lilac', 'peach'];
const semitones = (rate: number) => Math.round(12 * Math.log2(rate));

// ---------------------------------------------------------------- which sound, how high

test('things ticked one after another climb a pentatonic scale; a pause or an untick starts it over', () => {
  const ask = chooser();
  const at = (t: number) => semitones(ask('basket', t)!.rate);
  assert.deepEqual([0, 1000, 2000, 4400, 5000, 6000, 7000].map(at), [0, 2, 4, 7, 9, 12, 12]);
  assert.equal(at(9500), 0, '2.5 s later');
  assert.equal(at(10_000), 2);
  assert.deepEqual(ask('undo', 10_500), { name: 'undo', rate: 1 });
  assert.equal(at(11_000), 0);
});

test('the same sound twice within 60 ms is one; another sound is not held back', () => {
  const ask = chooser();
  assert.ok(ask('tick', 0));
  assert.equal(ask('tick', 59), null);
  assert.ok(ask('save', 59));
  assert.ok(ask('tick', 61));
});

test('a cat says one thing at a time, but purrs on while it is stroked', () => {
  const ask = chooser();
  assert.ok(ask('mrrp', 0));
  assert.equal(ask('mrrp', 699), null);
  assert.equal(ask('purr', 699), null);
  assert.ok(ask('purr', 700));
  assert.ok(ask('purr', 900));
  assert.equal(ask('mrrp', 1500), null, 'still purring');
  assert.ok(ask('mrrp', 1600));
});

test('never the same mrrp twice running, and all three are heard', () => {
  const ask = chooser();
  const said = Array.from({ length: 200 }, (_, i) => ask('mrrp', i * 1000)!.name);
  said.forEach((n, i) => assert.notEqual(n, said[i - 1]));
  assert.equal(new Set(said).size, 3);
});

test('every coat has a voice of its own, and stays nearer to it than to any other', () => {
  const all = [...readFileSync(join(ROOT, 'src/cats/catSvg.ts'), 'utf8').matchAll(/^ {2}(\w+): \{ label:/gm)].map((m) => m[1]);
  assert.deepEqual(all.sort(), [...COATS].sort());
  const voices = COATS.map(voiceOf);
  assert.equal(new Set(voices).size, COATS.length);
  assert.ok(Math.min(...voices) >= 0.86 && Math.max(...voices) <= 1.14);
  for (const dice of [0, 0.5, 0.999999]) {
    for (const c of COATS) {
      const { rate } = chooser(() => dice)('purr', 0, c)!;
      const nearest = COATS.reduce((a, b) => (Math.abs(voiceOf(a) - rate) < Math.abs(voiceOf(b) - rate) ? a : b));
      assert.equal(nearest, c);
    }
  }
  assert.equal(voiceOf('a coat from a later version'), 1);
  // the two the welcome page starts with
  assert.ok(voiceOf('calico') - voiceOf('ginger') > 0.15);
});

test('every sound is in the bundle and on the disk', () => {
  const src = readFileSync(join(ROOT, 'src/ui/feedback.ts'), 'utf8');
  const named = [...src.matchAll(/^ {2}(\w+): require\('..\/..\/assets\/sfx\/(\w+)\.wav'\)/gm)].map((m) => (assert.equal(m[1], m[2]), m[1]));
  assert.equal(named.length, 17);
  const there = readdirSync(join(ROOT, 'assets/sfx')).map((f) => f.replace('.wav', ''));
  assert.deepEqual(named.filter((n) => !there.includes(n)), []);
});

// ---------------------------------------------------------------- the browser's player

/** A stand-in for the browser: its audio (which only a touch may start), its network and its clock. */
const page = {
  ctx: [] as FakeContext[], asked: [] as string[], played: [] as FakeSource[],
  down: false, mayStart: true, netMs: 0, on: {} as Record<string, ((e: { type: string }) => void)[]>,
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const param = () => {
  const p = { value: 1, steps: [] as [string, number, number][], cancelScheduledValues() {}, setValueAtTime: (v: number, t: number) => p.steps.push(['set', v, t]), linearRampToValueAtTime: (v: number, t: number) => p.steps.push(['ramp', v, t]), setTargetAtTime: (v: number, t: number) => p.steps.push(['to', v, t]) };
  return p;
};
class FakeSource {
  buffer: any = null; playbackRate = param(); from = -1; end = Infinity; onended = null;
  connect() {}
  start(t: number) { this.from = t; page.played.push(this); }
  stop(t: number) { this.end = t; }
}
class FakeContext {
  state = 'suspended'; currentTime = 0; destination = {}; resumes = 0;
  constructor() { page.ctx.push(this); }
  resume() {
    this.resumes++;
    if (!page.mayStart) return new Promise<void>(() => {}); // Chrome: waits for a touch, for ever if need be
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
  createDynamicsCompressor() { return { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect() {} }; }
  createBufferSource() { return new FakeSource(); }
  decodeAudioData(d: { name: string }) { return Promise.resolve({ name: d.name, duration: d.name === 'purr' ? 2 : 0.5 }); }
}
const listen = (k: string, f: any) => (page.on[k] ??= []).push(f);
const doc = { visibilityState: 'visible', addEventListener: listen };
const session = { type: 'auto' };
const G = globalThis as any;
G.window = { addEventListener: listen };
G.document = doc;
G.AudioContext = FakeContext;
Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true });
G.fetch = async (url: string) => {
  page.asked.push(url);
  await wait(page.netMs);
  if (page.down) throw new TypeError('Failed to fetch');
  return { ok: true, arrayBuffer: async () => ({ name: url.split('/').pop()!.split('.')[0] }) };
};
const fire = (type: string) => page.on[type]?.forEach((f) => f({ type }));

const NAMES: Sfx[] = ['tap', 'tick', 'save', 'purr', 'meow', 'mrrp1'];
const FILES = Object.fromEntries(NAMES.map((n) => [n, `/purrventory/assets/assets/sfx/${n}.0f.wav`])) as Record<Sfx, unknown>;
let count = 0;
type Player = typeof import('../src/ui/player.web.ts');
let p: Player;
const heard = () => page.played.map((s) => s.buffer.name);
beforeEach(async () => {
  Object.assign(page, { ctx: [], asked: [], played: [], down: false, mayStart: true, netMs: 0, on: {} });
  doc.visibilityState = 'visible';
  session.type = 'auto';
  p = await import(`../src/ui/player.web.ts?${++count}`);
  p.setUp(FILES);
  p.allow(true);
});
/** The first tap: finger down, up, click. */
const tap = async () => {
  for (const t of ['pointerdown', 'touchend', 'click']) fire(t);
  await wait(5);
};

test('web: nothing is made or fetched before the first touch, then each file once', async () => {
  assert.deepEqual([page.ctx.length, page.asked.length], [0, 0]);
  fire('pointerdown');
  assert.deepEqual([page.ctx.length, page.asked.length], [0, NAMES.length], 'files on their way; too early for sound');
  fire('touchend');
  fire('click');
  await wait(5);
  await tap();
  p.play('tap');
  assert.deepEqual([page.ctx.length, page.asked.length], [1, NAMES.length]);
  assert.equal(session.type, 'ambient', 'other music plays on');
  assert.deepEqual(heard(), ['tap']);
});

test('web: with Sounds off nothing is fetched or made, and switching off stops what plays', async () => {
  p.allow(false);
  await tap();
  p.play('tap');
  assert.deepEqual([page.ctx.length, page.asked.length], [0, 0]);
  p.allow(true);
  await tap();
  p.play('purr');
  assert.equal(page.played[0].end, Infinity);
  p.allow(false);
  assert.ok(page.played[0].end <= 0.05);
  p.play('tap');
  assert.equal(page.played.length, 1);
});

test('web: the first sound is heard if it is ready in time, dropped if not', async () => {
  page.netMs = 40;
  fire('touchend');
  p.play('tap');
  await wait(100);
  assert.deepEqual(heard(), ['tap']);

  p = await import(`../src/ui/player.web.ts?${++count}`);
  p.setUp(FILES);
  p.allow(true);
  page.netMs = 200;
  p.play('tap');
  p.play('meow', 1, 1500); // switched on just now: worth the wait
  await wait(260);
  assert.deepEqual(heard(), ['tap', 'meow']);
  p.play('tap');
  assert.deepEqual(heard(), ['tap', 'meow', 'tap'], 'ready from now on');
});

test('web: no signal is silence, and it is tried again half a minute later', async () => {
  page.down = true;
  await tap();
  p.play('tap');
  await wait(5);
  page.down = false;
  await tap();
  p.play('tap');
  await wait(5);
  assert.deepEqual(heard(), [], 'not at every tap');
  const now = performance.now;
  performance.now = () => now.call(performance) + 31000;
  try {
    await tap();
    p.play('tap');
    assert.deepEqual(heard(), ['tap']);
  } finally {
    performance.now = now;
  }
});

test('web: nothing starts while another app is in front', async () => {
  await tap();
  doc.visibilityState = 'hidden';
  fire('visibilitychange');
  p.play('save');
  await wait(5);
  assert.deepEqual(heard(), []);
  assert.equal(page.ctx[0].state, 'suspended');
  doc.visibilityState = 'visible';
});

test('web: a trill ends the purr, and the next purr starts at once', async () => {
  await tap();
  p.play('purr');
  p.play('mrrp1');
  p.play('purr');
  assert.deepEqual(heard(), ['purr', 'mrrp1', 'purr']);
  assert.ok(page.played[0].end <= 0.05);
});

test('web: a browser that keeps the sound waiting plays nothing late', async () => {
  page.mayStart = false;
  await tap();
  p.play('tap');
  await wait(5);
  assert.deepEqual(heard(), []);
});

test('web: a browser without sound never throws', async () => {
  G.AudioContext = undefined;
  try {
    await tap();
    p.play('tap');
    p.allow(false);
  } finally {
    G.AudioContext = FakeContext;
  }
});

test('web: hidden it stops and rests; back again it plays, also after a phone call', async () => {
  await tap();
  const c = page.ctx[0];
  p.play('purr');
  doc.visibilityState = 'hidden';
  fire('visibilitychange');
  assert.equal(c.state, 'suspended');
  assert.ok(page.played[0].end <= 0.05);
  doc.visibilityState = 'visible';
  fire('visibilitychange');
  p.play('tap');
  c.state = 'interrupted'; // iPhone
  fire('touchend');
  p.play('save');
  assert.deepEqual(heard(), ['purr', 'tap', 'save']);
});

test('web: at most four at once, the oldest makes room', async () => {
  await tap();
  for (const n of ['purr', 'save', 'meow', 'tap', 'tick'] as Sfx[]) p.play(n);
  assert.deepEqual(page.played.map((s) => s.end < Infinity), [true, false, false, false, false]);
});

test('web: stroked again and again, one purr runs into the next', async () => {
  await tap();
  const c = page.ctx[0];
  p.play('purr', 0.9);
  c.currentTime = 0.5;
  p.play('purr', 0.9);
  c.currentTime = 1;
  p.play('purr', 0.9);
  const [first, next] = page.played;
  assert.equal(page.played.length, 2, 'one playing, one waiting');
  assert.equal(first.end, Infinity, 'never cut');
  const over = 2 / 0.9;
  assert.ok(next.from > 1 && next.from < over, 'it comes in before the first has faded');
  c.currentTime = over + 0.1;
  p.play('purr', 0.9);
  assert.equal(page.played.length, 3);
  c.currentTime = 20;
  p.play('purr', 0.9);
  assert.equal(page.played[3].from, 20, 'after a rest, at once');
});

test('web: pitch is the playback rate, and the address works from the site and from the demo', async () => {
  p.setUp({ ...FILES, tap: 'assets/assets/sfx/tap.1f.wav', tick: { uri: '/assets/tick.wav' } });
  await tap();
  p.play('save', 1.5);
  assert.equal(page.played[0].playbackRate.value, 1.5);
  assert.ok(page.asked.includes('assets/assets/sfx/tap.1f.wav') && page.asked.includes('/assets/tick.wav'));
});
