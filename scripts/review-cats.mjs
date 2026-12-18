/** Build a zero-dependency, frame-by-frame visual QA page for the cat strips. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const output = path.resolve(root, process.argv[2] ?? 'art/cat-motion-review.html');
const source = readFileSync(path.join(root, 'src/cats/sprites.ts'), 'utf8');
const coats = ['ginger', 'grey', 'midnight', 'tuxedo', 'calico', 'siamese', 'cream', 'lilac', 'peach'];
const sprites = [...source.matchAll(/^  (\w+): \{ frames: (\d+), w: (\d+), h: (\d+), pad: \d+, ms: \[([^\]]*)\], loop: (true|false)(?:, at: (\d+), of: (\d+))? \},\r?$/gm)].map((match) => ({ name: match[1], frames: Number(match[2]), width: Number(match[3]), height: Number(match[4]), ms: match[5], loop: match[6] === 'true', at: Number(match[7] ?? 0), sheetFrames: Number(match[8] ?? match[2]) }));

function frame(coat, sprite, index) {
  const scale = Math.min(0.42, 112 / sprite.height);
  const width = Math.round(sprite.width * scale);
  const height = Math.round(sprite.height * scale);
  const filename = sprite.name.startsWith('face_') ? 'faces.png' : `${sprite.name}.png`;
  const image = path.relative(path.dirname(output), path.join(root, 'assets', 'cats', coat, filename)).replaceAll('\\', '/');
  return `<figure><div class="frame" style="width:${width}px;height:${height}px;background-image:url('${image}');background-size:${Math.round(sprite.width * sprite.sheetFrames * scale)}px ${height}px;background-position:-${Math.round((sprite.at + index) * sprite.width * scale)}px 0"></div><figcaption>${index + 1}</figcaption></figure>`;
}
const rows = sprites.filter((sprite) => !sprite.name.startsWith('face_')).map((sprite) => `<section><header><strong>${sprite.name}</strong><span>${sprite.frames} frame${sprite.frames === 1 ? '' : 's'} · ${sprite.loop ? 'loop' : 'one shot'} · ${sprite.ms} ms</span></header>${coats.map((coat) => `<div class="coat"><b>${coat}</b><div class="frames">${Array.from({ length: sprite.frames }, (_, index) => frame(coat, sprite, index)).join('')}</div></div>`).join('')}</section>`).join('\n');

mkdirSync(path.dirname(output), { recursive: true });
writeFileSync(output, `<!doctype html><html lang="en"><meta charset="utf-8"><title>Purrventory cat motion review</title><style>body{margin:0;padding:28px;background:#fff8ee;color:#3d2c2e;font:14px/1.35 system-ui,sans-serif}.intro{max-width:850px;margin-bottom:28px}h1{margin:0 0 6px}section{margin:24px 0;padding:16px;border:2px solid #e2cdb6;border-radius:16px;background:#fff}header{display:flex;gap:12px;align-items:baseline;margin-bottom:12px}header strong{font-size:19px}header span,figure{color:#6b5759}.coat{display:flex;gap:12px;align-items:center;border-top:1px solid #f0e2d2;padding:8px 0}.coat b{width:72px;text-transform:capitalize}.frames{display:flex;align-items:flex-end;gap:4px;overflow-x:auto;padding-bottom:2px}figure{margin:0;text-align:center;font-size:11px}.frame{background-repeat:no-repeat;filter:drop-shadow(0 1px 0 #fff)}figcaption{margin-top:2px}@media (prefers-color-scheme:dark){body{background:#1d1820;color:#f6eadb}section{background:#29222e;border-color:#3c3344}header span,figure{color:#bbaab2}.coat{border-color:#3c3344}}</style><main><div class="intro"><h1>Purrventory cat motion review</h1><p>Every generated strip is expanded into individual frames at a common scale. Scan for silhouette pops, frame order, grounded feet and coat consistency.</p></div>${rows}</main></html>`);
console.log(`Wrote ${path.relative(root, output)}`);
