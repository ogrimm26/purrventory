import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createCat, stepCat, type CatEvent, type CatEventKind, type Temper } from '../src/cats/behaviour.ts';
import { boneMatrices, type RigData } from '../src/cats/rig.ts';
import { SINK, SPARE, TALL, TOP, WIDE, WIN } from '../src/ui/peek.ts';

/**
 * The sitting cat is drawn inside edges that would cut it off: its canvas (the texture's size) everywhere, and the
 * peek window on Shopping and an item's page. This runs the real cat and follows its painted outline.
 */
const root = new URL('../', import.meta.url);
const COATS = ['ginger', 'grey', 'midnight', 'tuxedo', 'calico', 'siamese', 'cream', 'lilac', 'peach'];
// rigs.ts can't be imported here: it requires pictures
const rig: RigData = JSON.parse(/RIGS: Record<RigName, RigData> = (\{.*\});?$/m.exec(readFileSync(new URL('src/cats/rigs.ts', root), 'utf8'))![1]).sit;
const k = TALL / (rig.h - 2 * rig.pad);

/** The painted pixels farthest out in every direction, for the whole cat and for its head (an 8-bit palette PNG). */
function outline(coat: string): [number, number][] {
  const png = readFileSync(new URL(`assets/cats/${coat}/rig_sit.png`, root));
  const data: Buffer[] = [];
  let clear = Buffer.alloc(0); // how opaque each palette colour is
  let w = 0;
  let h = 0;
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    const body = png.subarray(at + 8, at + 8 + png.readUInt32BE(at));
    const type = png.toString('latin1', at + 4, at + 8);
    if (type === 'IHDR') {
      [w, h] = [body.readUInt32BE(0), body.readUInt32BE(4)];
      assert.deepEqual([...body.subarray(8, 13)], [8, 3, 0, 0, 0], `${coat}: 8-bit palette picture`);
    }
    if (type === 'tRNS') clear = Buffer.from(body);
    if (type === 'IDAT') data.push(body);
  }
  const rows = inflateSync(Buffer.concat(data));
  const px = new Uint8Array(w * h);
  const painted: [number, number][] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = x ? px[y * w + x - 1] : 0;
      const b = y ? px[(y - 1) * w + x] : 0;
      const c = x && y ? px[(y - 1) * w + x - 1] : 0;
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      const guess = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][rows[y * (w + 1)]];
      const v = (px[y * w + x] = rows[y * (w + 1) + 1 + x] + guess);
      if ((clear[v] ?? 255) >= 40) painted.push([x + 0.5, y + 0.5]);
    }
  assert.deepEqual([w, h], [rig.w, rig.h]);
  const far = new Set<[number, number]>();
  for (const some of [painted, painted.filter(([, y]) => y < 215)])
    for (let d = 0; d < 48; d++) {
      const [cx, cy] = [Math.cos((d * Math.PI) / 24), Math.sin((d * Math.PI) / 24)];
      far.add(some.reduce((m, p) => (p[0] * cx + p[1] * cy > m[0] * cx + m[1] * cy ? p : m)));
    }
  return [...far];
}

/** How far the outline goes past each side of the canvas, and of the peek window (what is above its bottom edge), pt. */
function reach(coat: string, seed: number, temper: Temper, kinds: CatEventKind[], seconds: number) {
  const points = outline(coat).map(([x, y]) => {
    let near = 0;
    let best = Infinity;
    for (let v = 0; v < rig.pos.length / 2; v++) {
      const d = (rig.pos[v * 2] - x) ** 2 + (rig.pos[v * 2 + 1] - y) ** 2;
      if (d < best) [best, near] = [d, v];
    }
    return { x, y, bones: [0, 1, 2].map((j) => ({ q: rig.bi[near * 3 + j] * 6, w: rig.bw[near * 3 + j] })) };
  });
  const out = { canvas: -Infinity, left: -Infinity, right: -Infinity, top: -Infinity };
  const cat = createCat(rig, seed);
  const half = 0.5; // a pixel's
  let event: CatEvent | null = null;
  for (let f = 0; f < seconds * 30; f++) {
    if (f % 75 === 74) event = { id: f, kind: kinds[Math.floor(f / 75) % kinds.length] };
    stepCat(cat, 1 / 30, temper, event);
    const m = boneMatrices(rig.bones, cat.pose);
    for (const p of points) {
      let x = 0;
      let y = 0;
      for (const { q, w } of p.bones) {
        x += w * (m[q] * p.x + m[q + 2] * p.y + m[q + 4]);
        y += w * (m[q + 1] * p.x + m[q + 3] * p.y + m[q + 5]);
      }
      out.canvas = Math.max(out.canvas, k * Math.max(half - x, half - y, x + half - rig.w, y + half - rig.h));
      const top = (y - half - rig.pad) * k + TOP;
      if (top >= WIN) continue; // behind the edge
      out.left = Math.max(out.left, -(x - half - rig.pad) * k - SPARE);
      out.right = Math.max(out.right, (x + half - rig.pad) * k - (WIDE + SPARE));
      out.top = Math.max(out.top, -top - SPARE);
    }
  }
  return out;
}

test('the peeking cat never touches the sides or the top of its window, in any coat', () => {
  for (const coat of COATS) {
    const r = reach(coat, coat.length * 3 + 11, 'alert', ['blink', 'duck', 'blink'], 300); // the seed and events it really has
    for (const side of ['left', 'right', 'top'] as const) assert.ok(r[side] < -4, `${coat}: ${r[side].toFixed(1)} pt past the ${side}`);
  }
});

test('when it is down, nothing of it shows', () => {
  const r = reach('ginger', 29, 'alert', ['duck'], 60);
  assert.ok(-(r.top + SPARE) + SINK > WIN + 2, 'its highest pixel is below the edge');
});

test('no mood tilts the sitting cat out of its canvas', () => {
  for (const temper of ['calm', 'content', 'alert', 'annoyed'] as Temper[])
    for (const seed of [31, 59, 977]) {
      const r = reach('ginger', seed, temper, ['pet', 'perk', 'blink', 'duck'], 200);
      assert.ok(r.canvas < 0, `${temper}: ${r.canvas.toFixed(1)} pt past the canvas`);
    }
});
