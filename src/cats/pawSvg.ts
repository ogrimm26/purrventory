import { lookOf } from './catSvg';

const PINK = '#FFB8B4';
const shadeOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.8).toString(16).padStart(2, '0')).join('')}`;
};

/**
 * A cat's foreleg reaching in from the right edge, paw (with toe beans) at the
 * left end, in the same off-register riso style as the cats.
 * viewBox 0 0 100 40: the paw pad centre is at (16, 20).
 */
export function pawSvg(coat: string, line: string): string {
  const look = lookOf(coat);
  // white mittens on tuxedos, darker points on siamese
  const pawFur = look.pattern === 'tuxedo' ? '#FFFFFF' : look.pattern === 'siamese' ? (look.accent ?? look.fur) : look.fur;
  const legFur = look.pattern === 'siamese' ? (look.accent ?? look.fur) : look.fur;
  // chunky foreleg, slightly thicker towards the shoulder; round mitten paw
  const leg = 'M104 9C80 8 52 11 30 13.6C21 14.6 21 35.4 30 36.4C52 39 80 42 104 41';
  const paw = 'M3.4 25C3.4 14 11 8 20.4 8.6C30.4 9.2 36 16 35.6 25.4C35.2 34.4 28.6 41.4 19 40.8C9.8 40.2 3.4 34.6 3.4 25Z';
  // clean flat style: hairline edge in a deeper shade of the fur
  const edge = shadeOf(legFur);
  const ink = `fill="none" stroke="${edge}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"`;
  void line;
  const stripes = look.pattern === 'tabby' && look.accent ? `<path d="M50 11.4L52.6 18.4M64 10.2L66.6 17.2M78 9.4L80.6 16.4" stroke="${look.accent}" stroke-width="3" stroke-linecap="round"/>` : '';
  const patch = look.pattern === 'calico' && look.accent ? `<path d="M58 10.6C66 9.6 76 9.4 84 9.2C82 16 72 19 62 17.4Z" fill="${look.accent}"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50">` +
    `<path d="${leg}Z" fill="${legFur}"/>${stripes}${patch}<path d="${leg}" ${ink}/>` +
    `<path d="${paw}" fill="${pawFur}"/><path d="${paw}" ${ink}/>` +
    // toes split on the leading edge, beans peeking underneath
    `<path d="M5.2 18.4Q9.4 19.6 11 17.2M4.6 25.6Q9 26.6 10.6 24.6M5.6 32.4Q9.6 33 11.2 31" ${ink}/>` +
    `<ellipse cx="17.6" cy="34.6" rx="4.2" ry="2.6" fill="${PINK}"/>` +
    `</svg>`
  );
}
