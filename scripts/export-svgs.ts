/// <reference types="node" />
// Writes every coat × mood as standalone SVG files plus icon sources.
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

// Icon sources: mascot is the ginger tabby, happy.
const inner = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const mascot = inner(catSvg('ginger', { mood: 'happy', uid: 'icon' }));
const peach = '#FFD8C2';
// Full-bleed square app icon (iOS masks corners itself).
writeFileSync(
  `${out}/icon.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${peach}"/>` +
    `<g transform="translate(12 10) scale(0.76)">${mascot}</g></svg>`,
);
// Android adaptive foreground: content inside the central 66% safe zone.
writeFileSync(
  `${out}/android-foreground.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(22 20) scale(0.56)">${mascot}</g></svg>`,
);
writeFileSync(
  `${out}/android-background.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${peach}"/></svg>`,
);
// Monochrome (themed icons): silhouette of head + ears.
writeFileSync(
  `${out}/android-monochrome.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(22 20) scale(0.56)" fill="#000">` +
    '<path d="M17 47 L21 13 L43 33 Z" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M83 47 L79 13 L57 33 Z" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M50 30 C74 30 88 42 88 60 C88 79 72 90 50 90 C28 90 12 79 12 60 C12 42 26 30 50 30 Z"/></g></svg>',
);
writeFileSync(`${out}/splash.svg`, catSvg('ginger', { mood: 'sleepy', uid: 'splash' }));
console.log('wrote', out);
