import { lookOf } from './catSvg';

/** The ink of each coat's drawings (assets/cats, measured), and the stripes on the legs of those that have them. */
const INK: Record<string, string> = { ginger: '#9B400D', grey: '#3A3E52', midnight: '#09090E', tuxedo: '#09090E', calico: '#6F4B35', siamese: '#4B3427', cream: '#8D6237', lilac: '#554280', peach: '#A24D35' };
const STRIPES: Record<string, string> = { ginger: '#EC6F14', grey: '#8D94B0', calico: '#E8903A', siamese: '#6E5A4E' };
const RIM = '#FFF8EE';

/** The picture's size, pt; the paw's middle and the wrist it bends at. */
export const PAW = { w: 112, h: 52, wristX: 44, wristY: 26 };

/**
 * A cat's foreleg reaching in from the right, in the cats' own style: flat fur, the coat's ink, a thin cream rim outside
 * it. In two pictures of the same size, the leg and over it the paw, so that the paw can bend at the wrist.
 */
export function pawSvg(coat: string): { leg: string; paw: string } {
  const known = coat in INK ? coat : 'ginger';
  const fur = lookOf(known).fur;
  const ink = INK[known];
  const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAW.w} ${PAW.h}" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const over = 'M116 11C92 10 64 12.5 33 15.5'; // on into the paw, so no gap opens as it bends
  const under = 'M116 41C92 42 64 40 33 37';
  // three round toes on the leading edge
  const mitt = 'M47 13.6C38 9.4 28 8.6 20.6 11C13.4 9.4 7.8 13 7.6 18C3.4 20 2.8 24.6 5 27.4C3.2 31.4 5 36.2 9.6 37.2C11.2 42 17 43.6 22 41.6C30 44 39.6 42.6 47 38.6';
  const stripes = STRIPES[known] ? `<path d="M62 14.2C65.4 19 65.6 24 64 28M78 13.2C81.6 18.4 81.8 24 80 28.6M94 12.6C97.4 18 97.6 24 96 28.6" stroke="${STRIPES[known]}" stroke-width="4.6"/>` : '';
  return {
    leg: svg(
      `<path d="${over}${under}" stroke="${RIM}" stroke-width="6.6"/>` +
        `<path d="${over}L33 37C64 40 92 42 116 41Z" fill="${fur}"/>${stripes}` +
        `<path d="${over}${under}" stroke="${ink}" stroke-width="3.2"/>`,
    ),
    paw: svg(
      `<path d="${mitt}" stroke="${RIM}" stroke-width="6.6" stroke-linecap="butt"/>` +
        `<path d="${mitt}C52 32 52 20 47 13.6Z" fill="${fur}"/>` +
        `<path d="${mitt}" stroke="${ink}" stroke-width="3.2"/>` +
        `<path d="M7.6 18.8C11 18.6 14.6 19.4 17 21.2M6 28.6C10 29.2 14 29.2 17.2 28.2" stroke="${ink}" stroke-width="2.4"/>`,
    ),
  };
}
