import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const coats = ['ginger', 'grey', 'midnight', 'tuxedo', 'calico', 'siamese', 'cream', 'lilac', 'peach'];
const source = readFileSync(path.join(root, 'src/cats/sprites.ts'), 'utf8');

type Sprite = { name: string; frames: number; width: number; height: number; sheetFrames: number };

/** Keep the declared sprite geometry and every generated coat sheet in lockstep. */
const sprites: Sprite[] = [...source.matchAll(/^  (\w+): \{ frames: (\d+), w: (\d+), h: (\d+).*?(?:, of: (\d+))? \},\r?$/gm)].map((match) => ({
  name: match[1],
  frames: Number(match[2]),
  width: Number(match[3]),
  height: Number(match[4]),
  sheetFrames: Number(match[5] ?? match[2]),
}));

function pngSize(file: string) {
  const png = readFileSync(file);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${file} is a PNG`);
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

test('every cat sprite sheet has every declared frame for every coat', () => {
  assert.equal(sprites.length, 45, 'sprite metadata was parsed');
  for (const coat of coats) {
    for (const sprite of sprites) {
      const filename = sprite.name.startsWith('face_') ? 'faces.png' : `${sprite.name}.png`;
      const file = path.join(root, 'assets', 'cats', coat, filename);
      assert.ok(statSync(file).size > 1024, `${coat}/${filename} is not empty`);
      const actual = pngSize(file);
      assert.deepEqual(actual, { width: sprite.width * sprite.sheetFrames, height: sprite.height }, `${coat}/${filename} matches ${sprite.name}'s declared frame grid`);
    }
  }
});
