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
  spices: 'spice-bowl',
  sauces: 'jar-with-red-content',
  snacks: 'cookie',
  bakery: 'bread',
  meat: 'cut-of-meat',
  frozen: 'ice',
  drinks: 'beverage-box',
  prep: 'curry-bowl',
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
    `<path d="M19 24h34M24 66v2M48 66v2" ${S}/><path d="M25 11v7M25 30v13" fill="none" stroke="#3B2A2C" stroke-width="2" stroke-linecap="round"/>`,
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

/** Foods OpenMoji has no picture of, drawn in its style (72×72); build-food-icons.ts puts them in with the rest. */
export const DRAWN_FOODS: Record<string, string> = {
  "paneer": "<path d=\"M12 31l23-11 25 8v17L36 57 12 48z\" fill=\"#fff6dc\"/><path d=\"M36 40l24-12v17L36 57z\" fill=\"#f0d9a4\"/><path d=\"M12 31l23-11 25 8-24 12z\" fill=\"#fff\"/><path d=\"M12 31l23-11 25 8v17L36 57 12 48zM12 31l24 9 24-12M36 40v17M23.5 25.5l24 8.500M47.500 33.500v17.500M24 35.500v17\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "dal": "<path d=\"M9 33h54c0 12-8 23-18 25H27C17 56 9 45 9 33z\" fill=\"#d0cfce\"/><path d=\"M52 33h11c0 12-8 23-18 25h-6c8-4 13-14 13-25z\" fill=\"#9b9b9a\"/><ellipse cx=\"36\" cy=\"33\" rx=\"27\" ry=\"10\" fill=\"#f1b31c\"/><path d=\"M15 33c3-4 11-7 21-7 6 0 12 1 16 3-5 5-18 8-37 4z\" fill=\"#fcea2b\"/><path d=\"M28 33q3-4 6-1M42 35q3-3 6-1\" fill=\"none\" stroke=\"#5c9e31\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"37\" cy=\"29.500\" r=\"1.800\" fill=\"#d22f27\"/><ellipse cx=\"36\" cy=\"33\" rx=\"27\" ry=\"10\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M9 33c0 12 8 23 18 25h18c10-2 18-13 18-25\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "curry-bowl": "<path d=\"M9 36h54c0 11-8 20-18 22H27C17 56 9 47 9 36z\" fill=\"#d0cfce\"/><path d=\"M52 36h11c0 11-8 20-18 22h-6c8-4 13-12 13-22z\" fill=\"#9b9b9a\"/><ellipse cx=\"36\" cy=\"36\" rx=\"27\" ry=\"10\" fill=\"#e27022\"/><path d=\"M15 36c3-4 11-7 21-7 6 0 12 1 16 3-5 5-18 8-37 4z\" fill=\"#f4aa41\"/><path d=\"M27 36q3-4 6-1M42 38q3-3 6-1\" fill=\"none\" stroke=\"#5c9e31\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"36\" cy=\"36\" rx=\"27\" ry=\"10\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M9 36c0 11 8 20 18 22h18c10-2 18-11 18-22M29 21q-4-4 0-7t0-7M43 21q-4-4 0-7t0-7\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "oil-bottle": "<path d=\"M29 18h14v5c0 4 8 6 8 14v24a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V37c0-8 8-10 8-14z\" fill=\"#fcea2b\"/><path d=\"M43 18v5c0 4 8 6 8 14v24a4 4 0 0 1-4 4h-6c3 0 4-2 4-4V37c0-8-6-10-6-14v-5z\" fill=\"#f1b31c\"/><rect x=\"28\" y=\"8\" width=\"16\" height=\"10\" rx=\"2\" fill=\"#5c9e31\"/><rect x=\"21\" y=\"39\" width=\"30\" height=\"17\" fill=\"#fff\"/><path d=\"M36 41.500c3 4 4.500 6 4.500 8a4.500 4.500 0 0 1-9 0c0-2 1.500-4 4.500-8z\" fill=\"#f4aa41\"/><rect x=\"28\" y=\"8\" width=\"16\" height=\"10\" rx=\"2\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M29 18v5c0 4-8 6-8 14v24a4 4 0 0 0 4 4h22a4 4 0 0 0 4-4V37c0-8-8-10-8-14v-5M21 39h30M21 56h30\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "jaggery": "<path d=\"M22 21c8-4 18-4 26 0l9 27c-9 8-33 8-42 0z\" fill=\"#c9772b\"/><path d=\"M48 21l9 27c-4 4-11 6-17 6 5-9 5-22 2-35 2 0 4 1 6 2z\" fill=\"#8f4d1b\"/><ellipse cx=\"35\" cy=\"21\" rx=\"13\" ry=\"4\" fill=\"#f4aa41\"/><path d=\"M22 21c8-4 18-4 26 0l9 27c-9 8-33 8-42 0zM22 21c7 4 19 4 26 0M28 32l4 3M25 42l3-2M36 44l4 2\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M45 52l9-4 8 5-2 9H48z\" fill=\"#f4aa41\"/><path d=\"M45 52l9-4 8 5-2 9H48z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "sugar-cubes": "<path d=\"M11 39l12-6 12 6v13l-12 6-12-6z\" fill=\"#fff\"/><path d=\"M23 45l12-6v13l-12 6z\" fill=\"#c5dcea\"/><path d=\"M11 39l12-6 12 6v13l-12 6-12-6zM11 39l12 6 12-6M23 45v13\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M37 39l12-6 12 6v13l-12 6-12-6z\" fill=\"#fff\"/><path d=\"M49 45l12-6v13l-12 6z\" fill=\"#c5dcea\"/><path d=\"M37 39l12-6 12 6v13l-12 6-12-6zM37 39l12 6 12-6M49 45v13\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M24 18l12-6 12 6v13l-12 6-12-6z\" fill=\"#fff\"/><path d=\"M36 24l12-6v13l-12 6z\" fill=\"#c5dcea\"/><path d=\"M24 18l12-6 12 6v13l-12 6-12-6zM24 18l12 6 12-6M36 24v13\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "spice-bowl": "<path d=\"M16 38c3-9 12-22 20-22s17 13 20 22z\" fill=\"#e27022\"/><path d=\"M36 16c8 0 17 13 20 22H40c2-8 1-16-4-22z\" fill=\"#d22f27\"/><path d=\"M9 38h54c-1 11-8 18-17 21H26c-9-3-16-10-17-21z\" fill=\"#a57939\"/><path d=\"M52 38h11c-1 11-8 18-17 21h-7c8-4 13-11 13-21z\" fill=\"#6a462f\"/><path d=\"M16 38c3-9 12-22 20-22s17 13 20 22M9 38h54c-1 11-8 18-17 21H26c-9-3-16-10-17-21z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M29 30h.1M36 25h.1M41 32h.1M33 34h.1\" fill=\"none\" stroke=\"#000\" stroke-width=\"2.600\" stroke-linecap=\"round\"/>",
  "chips-packet": "<path d=\"M17 9h38l-3 8c2 12 2 26 0 38l3 8H17l3-8c-2-12-2-26 0-38z\" fill=\"#ea5a47\"/><path d=\"M46 9h9l-3 8c2 12 2 26 0 38l3 8h-9c3-16 3-38 0-54z\" fill=\"#d22f27\"/><ellipse cx=\"35\" cy=\"38\" rx=\"12\" ry=\"9.500\" fill=\"#fcea2b\" transform=\"rotate(-18 35 38)\"/><path d=\"M17 9h38l-3 8c2 12 2 26 0 38l3 8H17l3-8c-2-12-2-26 0-38zM20 17h32M20 55h32\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"35\" cy=\"38\" rx=\"12\" ry=\"9.500\" transform=\"rotate(-18 35 38)\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M31 38l3-1.500M37 41l3-1.500M36 34h.1\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "coriander": "<path d=\"M37 65c0-12-1-24-1-38M36 48c-4-3-9-5-14-6M37 53c4-4 8-6 13-7\" fill=\"none\" stroke=\"#5c9e31\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M37 65c0-12-1-24-1-38M36 48c-4-3-9-5-14-6M37 53c4-4 8-6 13-7\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"translate(36 24) scale(1.45) translate(-36 -24)\"><g transform=\"rotate(0 35 24)\"><path d=\"M35 24c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"#b1cc33\"/><path d=\"M35 24c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g><g transform=\"translate(18 38) scale(1.25) translate(-18 -38)\"><g transform=\"rotate(-50 18 39)\"><path d=\"M18 39c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"#5c9e31\"/><path d=\"M18 39c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g><g transform=\"translate(54 42) scale(1.25) translate(-54 -42)\"><g transform=\"rotate(50 54 43)\"><path d=\"M54 43c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"#5c9e31\"/><path d=\"M54 43c-3 1-6 0-7-3-3-1-3-5 0-6 0-3 3-4 4-3 1-3 5-3 6 0 1-1 4 0 4 3 3 1 3 5 0 6-1 3-4 4-7 3z\" fill=\"none\" stroke=\"#000\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></g>"
};
