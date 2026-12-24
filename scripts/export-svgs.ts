/// <reference types="node" />
// Writes every coat × mood as standalone SVG files plus the splash picture.
// Run: node scripts/export-svgs.ts  (Node ≥ 22.18 strips TS types natively)
import { mkdirSync, writeFileSync } from 'node:fs';
import { catSvg, COATS, MOODS } from '../src/cats/catSvg.ts';

const out = process.argv[2] ?? 'art/svg';
mkdirSync(out, { recursive: true });

for (const coat of Object.keys(COATS)) {
  for (const mood of [...MOODS, 'love' as const]) {
    writeFileSync(`${out}/${coat}-${mood}.svg`, catSvg(coat, { mood }));
  }
  writeFileSync(`${out}/${coat}-blink.svg`, catSvg(coat, { mood: 'neutral', blink: true }));
  writeFileSync(`${out}/${coat}-twitch.svg`, catSvg(coat, { mood: 'neutral', twitch: 'l' }));
}

// The app's icon is drawn by scripts/draw_icon.py.
writeFileSync(`${out}/splash.svg`, catSvg('ginger', { mood: 'sleepy', uid: 'splash' }));
console.log('wrote', out);
