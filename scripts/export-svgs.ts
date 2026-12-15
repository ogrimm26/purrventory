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
    `<g transform="translate(9 8) scale(0.82)">${mascot}</g></svg>`,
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
// Monochrome (themed icons): Android only uses the alpha channel, so a plain cat works.
const mono = inner(catSvg({ fur: '#000000', pattern: 'plain', ears: 'pointy', accessory: 'none' }, { mood: 'neutral', uid: 'mono' }));
writeFileSync(
  `${out}/android-monochrome.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(22 20) scale(0.56)">${mono}</g></svg>`,
);
writeFileSync(`${out}/splash.svg`, catSvg('ginger', { mood: 'sleepy', uid: 'splash' }));
console.log('wrote', out);
