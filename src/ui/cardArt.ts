/** Two little pictures for the cards on the Cats tab, in the style of placeArt.ts. Pure strings; viewBox 0 0 96 72. */
const INK = '#3B2A2C';
const PINK = '#FF8FA3';
const line = `stroke="${INK}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"`;
const face = (x: number, y: number, dark?: boolean) => {
  const c = dark ? '#FFF1DC' : INK;
  return (
    `<circle cx="${x - 5}" cy="${y}" r="2" fill="${c}"/><circle cx="${x + 5}" cy="${y}" r="2" fill="${c}"/><path d="M${x - 2.6} ${y + 3.500}q1.300 1.700 2.600 0q1.300 1.700 2.600 0" fill="none" stroke="${c}" stroke-width="1.500" stroke-linecap="round"/>` +
    `<ellipse cx="${x - 8.5}" cy="${y + 4}" rx="2.200" ry="1.400" fill="${PINK}" opacity="0.8"/><ellipse cx="${x + 8.5}" cy="${y + 4}" rx="2.200" ry="1.400" fill="${PINK}" opacity="0.8"/>`
  );
};
const phone = (x: number, turn: number, fur: string, dark?: boolean) =>
  `<g transform="translate(${x} 40) rotate(${turn})"><path d="M-13-19l-1-9 9 6zM13-19l1-9-9 6z" fill="${fur}" ${line}/><rect x="-15" y="-22" width="30" height="50" rx="6" fill="${fur}" ${line}/><rect x="-11" y="-17" width="22" height="36" rx="2" fill="${dark ? '#4A4368' : '#FFF7E8'}"/><path d="M-3 23.500h6" ${line}/>${face(0, -4, dark)}<path d="M-6 8h12M-6 13h7" stroke="${dark ? '#8E83BF' : '#F0C693'}" stroke-width="2.600" stroke-linecap="round"/></g>`;

/** Two phones, one list. */
export const SHARE_ART =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72"><ellipse cx="48" cy="68" rx="40" ry="3" fill="${INK}" opacity="0.14"/>` +
  phone(20, -8, '#FFA64D') +
  phone(76, 8, '#5A5378', true) +
  `<path d="M36 26q12-13 24 0" fill="none" stroke="${INK}" stroke-width="2.400" stroke-linecap="round" stroke-dasharray="0.100 5"/><path d="M48 48c-13-9-10-19-4-19 2.500 0 4 2 4 3.500 0-1.500 1.500-3.500 4-3.500 6 0 9 10-4 19z" fill="#F4566E" ${line}/></svg>`;

/** Everything, safe in a jar. */
export const COPY_ART =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72"><ellipse cx="50" cy="68" rx="28" ry="3" fill="${INK}" opacity="0.14"/>` +
  `<path d="M30 21c-5 3-7 7-7 12v24a10 10 0 0 0 10 10h34a10 10 0 0 0 10-10V33c0-5-2-9-7-12z" fill="#E5F6FF" ${line}/>` +
  `<path d="M25 38h50v19a8.500 8.500 0 0 1-8.500 8.500h-33A8.500 8.500 0 0 1 25 57z" fill="#FFC45E"/><circle cx="36" cy="38" r="8" fill="#F4566E" ${line}/><path d="M52 41l9-17 7 4-7 15z" fill="#FF9F45" ${line}/><path d="M61 24q0-6 4-7 1 4-1 7 5-2 7 1-3 3-8 2" fill="#63C184" ${line}/><path d="M25 42q25 7 50 0v15a8.500 8.500 0 0 1-8.500 8.500h-33A8.500 8.500 0 0 1 25 57z" fill="#FFD98A"/>` +
  face(50, 53) +
  `<path d="M28 30c-1 2-1 4-1 7v16" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M30 21c-5 3-7 7-7 12v24a10 10 0 0 0 10 10h34a10 10 0 0 0 10-10V33c0-5-2-9-7-12" fill="none" ${line}/>` +
  `<path d="M29 10h42a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H29a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3z" fill="#B79CF5" ${line}/><path d="M31 14h12" stroke="#E4D9FF" stroke-width="2.600" stroke-linecap="round"/></svg>`;
