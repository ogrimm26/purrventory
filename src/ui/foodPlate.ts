/**
 * Food on its plate, as one picture: the plate with a shine and a shade, a shadow under the food, and round it a ring
 * that says how long is left without a word: full and green for weeks, a sliver of orange for today. Gone-off food has
 * lost its colour, leans over, and the ring is broken. Pure strings; viewBox 0 0 104 104.
 */

/** How much of the ring is left. Short times get more of it (a day should show), and a month is as good as any longer. */
export const ringShare = (days: number | null): number => (days === null || days < 0 ? 0 : days === 0 ? 0.07 : Math.min(1, Math.sqrt(days / 30)));

const DUST = [148, 138, 158];
/** The food's own colours, gone dull. */
export const faded = (body: string) =>
  body.replace(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi, (hex, h: string) => {
    if (/^0+$/.test(h)) return hex; // the ink
    const full = h.length === 3 ? h.replace(/./g, '$&$&') : h;
    const mixed = [0, 2, 4].map((i, k) => Math.round(parseInt(full.slice(i, i + 2), 16) * 0.5 + DUST[k] * 0.5));
    return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  });

const AROUND = 2 * Math.PI * 47;
const f1 = (n: number) => Math.round(n * 10) / 10;

export interface Plate {
  plate: string;
  ring: string;
  /** the ring where nothing is left of it */
  track: string;
  /** null: no date, so no ring to read */
  days: number | null;
  /** gone off (past a date that was only our guess, it just wants a look: a broken ring, but good food) */
  off?: boolean;
}

/** `food`: the drawing, already in ink, in the box (`x`, `y`, `size`). */
export function plateSvg(food: { body: string; x: number; y: number; size: number }, { plate, ring, track, days, off }: Plate): string {
  const broken = days !== null && days < 0;
  const share = ringShare(days);
  const k = 64 / food.size;
  const place = `translate(${off ? 21 : 20} ${off ? 20 : 17}) scale(${f1(k * 100) / 100}) translate(${-food.x} ${-food.y})`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104"><circle cx="52" cy="52" r="42" fill="${plate}"/>` +
    `<path d="M52 94a42 42 0 0 0 40-29c-9 14-22 20-40 20s-31-6-40-20a42 42 0 0 0 40 29z" fill="#3B2A2C" opacity="0.07"/>` +
    `<path d="M20 44c3-13 12-22 25-25" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>` +
    `<ellipse cx="52" cy="80" rx="24" ry="5" fill="#3B2A2C" opacity="0.16"/>` +
    `<circle cx="52" cy="52" r="47" fill="none" stroke="${broken ? ring : track}" stroke-width="6"${broken ? ' stroke-dasharray="13 11.600" stroke-linecap="round"' : ''}/>` +
    (share ? `<circle cx="52" cy="52" r="47" fill="none" stroke="${ring}" stroke-width="7"${share < 1 ? ` stroke-dasharray="${f1(share * AROUND)} ${f1(AROUND)}" stroke-linecap="round"` : ''} transform="rotate(-90 52 52)"/>` : '') +
    `<g transform="${off ? 'rotate(-9 52 60) ' : ''}${place}">${food.body}</g></svg>`
  );
}
