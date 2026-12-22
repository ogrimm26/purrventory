/**
 * Which OpenMoji icon stands for each of our category, storage and action
 * icons. Fridge and shelf have no emoji, so they are drawn here in OpenMoji's
 * style (72×72, flat fills, 2 px black outline); the cat-themed tab icons
 * stay hand-drawn (see icons.ts). Pure data: the build script imports it.
 */
export const OPENMOJI_FOR = {
  dairy: 'glass-of-milk',
  produce: 'leafy-green',
  grains: 'sheaf-of-rice',
  spices: 'salt', // a shaker, not a chilli (jeera isn't a chilli)
  sauces: 'jar-with-red-content',
  snacks: 'cookie',
  bakery: 'bread',
  meat: 'cut-of-meat',
  frozen: 'ice',
  drinks: 'beverage-box',
  prep: 'pot-of-food',
  other: 'package',
  freezer: 'snowflake',
  counter: 'basket',
  paw: 'paw-prints',
  gear: 'gear',
  pin: 'round-pushpin',
  clock: 'alarm-clock',
  sparkle: 'sparkles',
  trash: 'wastebasket',
  move: 'outbox-tray',
  edit: 'pencil',
  open: 'bottle-with-popping-cork',
  cart: 'shopping-cart',
  // one meaning per icon (visual review)
  calendar: 'spiral-calendar',
  hourglass: 'hourglass-not-done',
  bell: 'bell',
  moon: 'crescent-moon',
  sun: 'sun',
  speaker: 'speaker-high-volume',
  storeroom: 'package',
  history: 'spiral-notepad',
  archive: 'file-cabinet',
  // the paw stays the brand's own mark (slider thumb, toggle knob, paw-print trail, loading, "Let's go", Quick paws);
  // these used to borrow it too (round 7 visual review: one meaning per icon)
  amount: 'battery', // how much is left
  haptics: 'vibration-mode',
  info: 'information', // About
  used: 'spoon', // I used some
  more: 'plus', // more details
  done: 'check-mark', // Add it / Save changes
  everywhere: 'house', // the all-places filter
} as const;

const S = 'fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

/** Our own drawings in OpenMoji's style, same 72×72 box. */
export const CUSTOM_BODIES: Record<'fridge' | 'shelf', string> = {
  fridge:
    `<rect x="19" y="5" width="34" height="61" rx="4" fill="#fff"/>` +
    `<path d="M46 5h3a4 4 0 0 1 4 4v53a4 4 0 0 1-4 4h-3z" fill="#d0cfce"/>` +
    `<rect x="19" y="5" width="34" height="19" rx="4" fill="#92d3f5"/>` +
    `<path d="M46 5h3a4 4 0 0 1 4 4v15h-7z" fill="#61b2e4"/>` +
    `<rect x="19" y="5" width="34" height="61" rx="4" ${S}/>` +
    `<path d="M19 24h34M25 11v7M25 30v13M24 66v2M48 66v2" ${S}/>`,
  shelf:
    `<rect x="12" y="20" width="10" height="13" rx="1.5" fill="#ea5a47"/><path d="M12 22.5h10" stroke="#a57939" stroke-width="3"/>` +
    `<rect x="26" y="15" width="12" height="18" fill="#f1b31c"/>` +
    `<path d="M45 33v-9c0-3 2-4 2-7v-3h4v3c0 3 2 4 2 7v9z" fill="#b1cc33"/>` +
    `<rect x="16" y="47" width="16" height="12" rx="2" fill="#fff"/><path d="M16 51h16" stroke="#d0cfce" stroke-width="3"/>` +
    `<rect x="38" y="43" width="11" height="16" rx="5" fill="#f4aa41"/>` +
    `<rect x="12" y="20" width="10" height="13" rx="1.5" ${S}/><rect x="26" y="15" width="12" height="18" ${S}/>` +
    `<path d="M45 33v-9c0-3 2-4 2-7v-3h4v3c0 3 2 4 2 7v9z" ${S}/>` +
    `<rect x="16" y="47" width="16" height="12" rx="2" ${S}/><rect x="38" y="43" width="11" height="16" rx="5" ${S}/>` +
    `<path d="M7 33h58M7 59h58M12 33v5M60 33v5M12 59v5M60 59v5" ${S}/>`,
};
