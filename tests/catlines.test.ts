import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Beside the cat on Home there are 156 points on the smallest phone (320 wide). Fredoka at size 13 takes up to 6.2 a
// letter, so 24 letters stay on one line there. Longer ones used to end in "…".
const MOST = 24;

const home = readFileSync(new URL('../src/app/(tabs)/index.tsx', import.meta.url), 'utf8');
const block = home.match(/const PET_LINES = \[\n([\s\S]*?)\n\];/)?.[1] ?? '';
const rows = block.split('\n');
// a line with an apostrophe is in double quotes
const lines = rows.map((r) => r.match(/^\s*(['"])(.+)\1,$/)?.[2]);

test('every reply to a pet is short enough for the space beside the cat', () => {
  assert.ok(rows.length > 1, 'PET_LINES not found in Home');
  lines.forEach((l, i) => {
    assert.ok(l, `can't read this line: ${rows[i]}`);
    assert.ok([...l].length <= MOST, `"${l}" is ${[...l].length} letters; the most is ${MOST}`);
  });
});
